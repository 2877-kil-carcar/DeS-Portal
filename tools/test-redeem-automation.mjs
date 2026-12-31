// No real Discord, Firebase or gift-code requests. Use real SQLite and WebCrypto.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {RedeemQueue,normalizeCode} from '../cloudflare-worker/batch-queue.mjs';
import worker from '../cloudflare-worker/automation-worker.mjs';
import {extractCodes,trustedMessage,notificationText,notifyDiscord} from '../cloudflare-worker/discord.mjs';
import {verifyFirebaseToken,secretMatches,loadTargets,loadPlayer,writeHistory} from '../cloudflare-worker/services.mjs';

function fixture(overrides={}) {
  const db=new DatabaseSync(':memory:');let alarm=null;
  const ctx={storage:{sql:{exec(query,...args){return db.prepare(query).all(...args);}},
    getAlarm:async()=>alarm,setAlarm:async value=>{alarm=value;},deleteAlarm:async()=>{alarm=null;}}};
  const exchanges=[],history=[],notifications=[];
  const players=[{fid:'123',kid:'2856',name:'A',status:'pending',attempts:0},{fid:'456',kid:'2856',name:'B',status:'pending',attempts:0}];
  const queue=new RedeemQueue(ctx,{}, {
    loadTargets:async()=>structuredClone(players),
    loadPlayer:async(_env,fid)=>structuredClone(players.find(player=>player.fid===String(fid))||null),
    redeemPlayer:async(_env,code,p)=>{exchanges.push([code,p.fid]);return {done:true,msg:'交換成功',retry:false};},
    writeHistory:async(_env,code,p,result)=>history.push([code,p.fid,result]),
    notifyDiscord:async(_env,job)=>notifications.push(notificationText(job)),...overrides
  });
  async function tick(){const row=queue.rows("SELECT code FROM gift_codes WHERE status IN ('pending','processing') LIMIT 1")[0];if(row){const job=queue.get(row.code);job.next_at=0;queue.save(job);}await queue.alarm();}
  async function drain(){for(let i=0;i<500;i++){if(!queue.rows("SELECT code FROM gift_codes WHERE status IN ('pending','processing') LIMIT 1").length)return;await tick();}throw Error('queue did not finish');}
  return {queue,ctx,db,exchanges,history,notifications,players,tick,drain,alarm:()=>alarm};
}

assert.equal(normalizeCode(' AbC_123 '),'AbC_123');
assert.throws(()=>normalizeCode('https://bad.example'));
const post={id:'11',channel_id:'channel',author:{id:'official'},content:'🎮 New Whiteout Survival Gift Code!\n**Code:** `ABC123`'};
assert.deepEqual(extractCodes(post),['ABC123']);
assert.deepEqual(extractCodes({...post,content:'Code: ABC123'}),[]);
assert.deepEqual(extractCodes({...post,content:'New Whiteout Survival Gift Code!\nCode: https://bad.example'}),[]);
assert.deepEqual(extractCodes({...post,content:'',embeds:[{title:'New Whiteout Survival Gift Code!',fields:[{name:'Gift Code',value:'`ABC123`'}]}]}),['ABC123']);
assert.equal(trustedMessage(post,{DISCORD_CHANNEL_ID:'channel',DISCORD_AUTHOR_IDS:'official'}),true);
assert.equal(trustedMessage({...post,author:{id:'imposter'}},{DISCORD_CHANNEL_ID:'channel',DISCORD_AUTHOR_IDS:'official'}),false);
assert.equal(trustedMessage({...post,webhook_id:'foreign'},{DISCORD_CHANNEL_ID:'channel',DISCORD_AUTHOR_IDS:'official'}),false);
assert.equal(globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:40007}).code_state,'expired');
assert.equal(globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:40014}).code_state,'invalid');
assert.equal(globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:40008}).done,true);
assert.equal(globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:40004}).failure_kind,'busy');
assert.equal(globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:40017}).failure_kind,'condition');
for(const code of [40006,40012,40017,40018])assert.equal(globalThis.WOS_REDEEM_PROTOCOL.isConditionResult(globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:code})),true);
for(const code of [40004,40005,40007,40014,40019,40020])assert.equal(globalThis.WOS_REDEEM_PROTOCOL.isConditionResult(globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:code})),false);
{
  let sends=0;const previousFetch=globalThis.fetch;globalThis.fetch=async()=>{sends++;throw Error('Conditions must not send a Discord notification');};
  await notifyDiscord({}, {status:'failed',targets:[{status:'failed',msg:'交換条件を満たしていません',result:{err_code:40017}}]});
  assert.equal(sends,0);globalThis.fetch=previousFetch;
}

{
  const f=fixture();
  const receipts=await Promise.all(Array.from({length:20},(_,i)=>f.queue.submit('ABC123',{type:i%2?'discord':'manual'})));
  assert.equal(receipts.filter(r=>!r.duplicate).length,1);
  assert.equal(f.queue.rows('SELECT code FROM gift_codes').length,1);
  await f.drain();assert.equal(f.exchanges.length,2);assert.equal(f.history.length,2);
  assert.equal(f.queue.get('ABC123').status,'completed');
  await f.queue.submit('ABC123',{type:'discord'});await f.drain();assert.equal(f.exchanges.length,2);
  await f.queue.submit('OTHER123',{type:'manual'});await f.drain();assert.equal(f.exchanges.length,4);
}
{
  const f=fixture();
  await f.queue.submit('LATEUSER123',{type:'discord'});await f.drain();
  assert.equal(f.exchanges.length,2);assert.deepEqual(f.queue.get('LATEUSER123').summary,{total:2,success:2,failed:0,unknown:0,expired:0,invalid:0,unprocessed:0,condition:0,removed:0});
  f.players.push({fid:'789',kid:'2856',name:'C',status:'pending',attempts:0});
  const receipt=await f.queue.submit('LATEUSER123',{type:'manual'});
  assert.equal(receipt.duplicate,true);assert.equal(receipt.added,1);assert.equal(receipt.job.status,'pending');
  await f.drain();assert.deepEqual(f.exchanges,[['LATEUSER123','123'],['LATEUSER123','456'],['LATEUSER123','789']]);
  assert.deepEqual(f.queue.get('LATEUSER123').summary,{total:3,success:3,failed:0,unknown:0,expired:0,invalid:0,unprocessed:0,condition:0,removed:0});
  const unchanged=await f.queue.submit('LATEUSER123',{type:'manual'});assert.equal(unchanged.added,0);await f.drain();assert.equal(f.exchanges.length,3);
}
{
  const f=fixture();f.players[0].status='skipped';await f.queue.submit('CODE123',{type:'manual'});await f.drain();
  assert.deepEqual(f.exchanges,[['CODE123','456']]);
  f.players.push({fid:'789',kid:'2856',name:'C',status:'pending',attempts:0});
  await assert.rejects(f.queue.submit('CODE123',{type:'manual'},true),/再実行できません/);assert.deepEqual(f.exchanges,[['CODE123','456']]);
}
{
  const f=fixture();
  f.players.splice(0,f.players.length,...Array.from({length:130},(_,i)=>({fid:String(i+1),kid:'2856',name:`P${i+1}`,status:'pending',attempts:0})));
  await f.queue.submit('MANUALLATE134',{type:'manual'});await f.drain();assert.equal(f.exchanges.length,130);
  f.players.push(...Array.from({length:4},(_,i)=>({fid:String(i+131),kid:'2856',name:`New${i}`,status:'pending',attempts:0})));
  // Concurrent repeat clicks must not overwrite targets or create repeated exchanges.
  const receipts=await Promise.all(Array.from({length:20},()=>f.queue.submit('MANUALLATE134',{type:'manual'})));
  assert.equal(receipts.reduce((sum,r)=>sum+r.added,0),4);
  assert.equal((await (await f.queue.fetch(new Request('https://test/jobs'))).json()).unresolved,0);
  await f.drain();
  assert.equal(f.exchanges.length,134);assert.deepEqual(f.exchanges.slice(130).map(p=>p[1]),['131','132','133','134']);
  assert.equal(new Set(f.exchanges.map(p=>p[1])).size,134);
  assert.equal(f.queue.get('MANUALLATE134').summary.success,134);assert.equal(f.notifications.length,0);
}
{
  const f=fixture({redeemPlayer:async(_env,code,p)=>{
    f.exchanges.push([code,p.fid]);if(p.fid==='456')throw Error('uncertain');
    return {done:true,msg:'交換成功'};
  }});
  await f.queue.submit('FAILEDADD',{type:'manual'});await f.drain();assert.equal(f.queue.get('FAILEDADD').status,'failed');
  f.players.push({fid:'789',kid:'2856',name:'C',status:'pending',attempts:0});
  assert.equal((await f.queue.submit('FAILEDADD',{type:'discord'})).added,0);
  const receipt=await f.queue.submit('FAILEDADD',{type:'manual'});assert.equal(receipt.added,1);await f.drain();
  assert.deepEqual(f.exchanges,[['FAILEDADD','123'],['FAILEDADD','456'],['FAILEDADD','789']]);
  const job=f.queue.get('FAILEDADD');assert.equal(job.summary.success,2);assert.equal(job.summary.unknown,1);
  assert.equal(job.targets.find(p=>p.fid==='456').status,'unknown');await f.tick();assert.equal(f.notifications.length,0);
}
for(const type of ['manual','discord','integration']){
  const f=fixture({redeemPlayer:async(_env,code,p)=>{
    f.exchanges.push([code,p.fid]);return globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:[40006,40012,40017,40018][Number(p.fid)-1]});
  }});
  f.players.splice(0,2,...[1,2,3,4].map(i=>({fid:String(i),kid:'2856',name:`P${i}`,status:'pending',attempts:0})));
  await f.queue.submit('CONDITION'+type,{type});await f.drain();await f.tick();
  const job=f.queue.get('CONDITION'+type);assert.equal(job.status,'completed');assert.equal(job.summary.condition,4);assert.equal(job.summary.failed,0);
  assert.equal(job.summary.success,0);assert.equal(job.summary.unknown,0);assert.equal(f.history.length,0);assert.equal(f.notifications.length,0);assert.equal(job.notification,null);
  assert.equal((await (await f.queue.fetch(new Request('https://test/jobs'))).json()).unresolved,0);
  f.players.push({fid:'5',kid:'2856',name:'New',status:'pending',attempts:0});
  f.queue.services.redeemPlayer=async(_env,code,p)=>{f.exchanges.push([code,p.fid]);return {done:true,msg:'成功'};};
  assert.equal((await f.queue.submit('CONDITION'+type,{type:'manual'})).added,1);await f.drain();
  assert.equal(f.exchanges.length,5);assert.equal(f.queue.get('CONDITION'+type).summary.condition,4);
}
{
  let entered,release;
  const started=new Promise(resolve=>entered=resolve);
  const f=fixture({redeemPlayer:async(_env,code,p)=>{f.exchanges.push([code,p.fid]);return {done:p.fid!=='456',msg:p.fid==='456'?'サーバービジー':'成功'};},
    notifyDiscord:async()=>{entered();await new Promise(resolve=>release=resolve);}});
  await f.queue.submit('NOTIFYADD',{type:'discord'});await f.drain();
  const notifying=f.tick();await started;
  f.players.push({fid:'789',kid:'2856',name:'New',status:'pending',attempts:0});
  assert.equal((await f.queue.submit('NOTIFYADD',{type:'manual'})).added,1);
  release();await notifying;
  assert.equal(f.queue.get('NOTIFYADD').status,'pending');assert.equal(f.queue.get('NOTIFYADD').targets.length,3);
  assert.equal(f.queue.get('NOTIFYADD').source.type,'manual');assert.equal(f.queue.get('NOTIFYADD').notification,null);
  await f.drain();assert.deepEqual(f.exchanges,[['NOTIFYADD','123'],['NOTIFYADD','456'],['NOTIFYADD','789']]);
}
{
  let busy=true;
  const f=fixture({redeemPlayer:async(_env,code,p)=>{
    f.exchanges.push([code,p.fid]);return globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:p.fid==='123'?40017:busy?40004:20000});
  }});
  await f.queue.submit('MIXEDCONDITION',{type:'discord'});await f.drain();await f.tick();
  assert.equal(f.queue.get('MIXEDCONDITION').summary.failed,1);assert.equal(f.queue.get('MIXEDCONDITION').summary.condition,1);
  assert.equal(f.notifications[0],'⚠️ MIXEDCONDITION：2人中0人成功、1人失敗、1人条件未達\nサーバービジー：1人');
  assert.equal((await (await f.queue.fetch(new Request('https://test/jobs'))).json()).unresolved,1);
  busy=false;await f.queue.submit('MIXEDCONDITION',{type:'manual'},true);await f.drain();await f.tick();
  assert.equal(f.exchanges.filter(p=>p[1]==='123').length,1);assert.equal(f.queue.get('MIXEDCONDITION').summary.success,1);assert.equal(f.notifications.length,1);
}
{
  const f=fixture();await f.queue.submit('LEGACYCONDITION',{type:'manual'});await f.drain();
  const legacy=f.queue.get('LEGACYCONDITION');legacy.status='failed';legacy.source={type:'discord'};
  legacy.targets[1]={...legacy.targets[1],status:'failed',result:undefined,msg:'交換条件を満たしていません'};
  legacy.notification={status:'pending',attempts:0,next_at:Date.now(),sent_at:null,last_error:''};f.queue.save(legacy);
  // Simulate a previously deployed payload with a stale failed count and pending notification.
  const payload=JSON.parse(f.queue.rows('SELECT payload FROM gift_codes WHERE code=?','LEGACYCONDITION')[0].payload);
  payload.summary.failed=1;payload.notification.status='pending';
  f.queue.sql.exec('UPDATE gift_codes SET payload=? WHERE code=?',JSON.stringify(payload),'LEGACYCONDITION');
  f.queue.sql.exec("DELETE FROM metadata WHERE key='migration.conditions-v1'");
  const migrated=new RedeemQueue(f.ctx,{},f.queue.services),job=migrated.get('LEGACYCONDITION');
  assert.equal(job.status,'completed');assert.equal(job.targets[1].status,'condition');assert.equal(job.summary.condition,1);assert.equal(job.summary.failed,0);assert.equal(job.notification.status,'suppressed');
  assert.equal((await (await migrated.fetch(new Request('https://test/jobs'))).json()).unresolved,0);await migrated.alarm();assert.equal(f.notifications.length,0);
}
{
  let count=0;
  const f=fixture({redeemPlayer:async()=>{count++;return {done:false,retry:true,msg:'頻度制限'};}});
  await f.queue.submit('RATE123',{type:'discord'});await f.drain();assert.equal(count,6);assert.equal(f.queue.get('RATE123').status,'failed');
  const summary=f.queue.get('RATE123').summary;assert.deepEqual(summary,{total:2,success:0,failed:2,unknown:0,expired:0,invalid:0,unprocessed:0,condition:0,removed:0});
  await f.tick();assert.equal(f.notifications.length,1);assert.equal(f.notifications[0],'⚠️ RATE123：2人中0人成功、2人失敗\nサーバービジー：2人');
  await f.queue.submit('RATE123',{type:'manual'},true);await f.drain();await f.tick();assert.equal(f.notifications.length,1);
}
{
  let fail=true;
  const f=fixture({redeemPlayer:async(_env,code,p)=>{f.exchanges.push([code,p.fid]);return p.fid==='456'&&fail?{done:false,retry:false,msg:'ID・王国が不正です。'}:{done:true,retry:false,msg:'交換成功'};}});
  await f.queue.submit('PARTIAL123',{type:'manual'});await f.drain();
  let job=f.queue.get('PARTIAL123');assert.deepEqual(job.summary,{total:2,success:1,failed:1,unknown:0,expired:0,invalid:0,unprocessed:0,condition:0,removed:0});
  assert.equal((await (await f.queue.fetch(new Request('https://test/jobs'))).json()).unresolved,0,'wrong ID/kingdom stays out of the badge count');
  assert.equal(job.targets.find(p=>p.fid==='456').name,'B');await f.tick();
  assert.equal(f.notifications.length,0);assert.equal(f.queue.get('PARTIAL123').notification,null);
  fail=false;await f.queue.submit('PARTIAL123',{type:'manual'},true);
  assert.equal((await (await f.queue.fetch(new Request('https://test/jobs'))).json()).unresolved,1);
  await f.drain();job=f.queue.get('PARTIAL123');
  assert.deepEqual(job.summary,{total:2,success:2,failed:0,unknown:0,expired:0,invalid:0,unprocessed:0,condition:0,removed:0});
  assert.deepEqual(f.exchanges,[['PARTIAL123','123'],['PARTIAL123','456'],['PARTIAL123','456']]);
}
// Deleting a failed player must exclude the saved target from a retry, without
// deleting the original run's audit trail or counting removal as a success.
for (const type of ['manual','discord']) {
  const f=fixture({redeemPlayer:async(_env,code,p)=>{
    f.exchanges.push([code,p.fid]);return globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:p.fid==='456'?40020:20000});
  }});
  await f.queue.submit('DELETEFAILED'+type,{type});await f.drain();
  assert.equal(f.queue.get('DELETEFAILED'+type).summary.failed,1);
  f.players.splice(1,1);
  await f.queue.submit('DELETEFAILED'+type,{type:'manual'},true);await f.drain();await f.tick();
  const job=f.queue.get('DELETEFAILED'+type);
  assert.deepEqual(f.exchanges.map(p=>p[1]),['123','456']);
  assert.equal(job.status,'completed');assert.equal(job.summary.success,1);assert.equal(job.summary.removed,1);
  assert.equal(job.summary.failed,0);assert.equal(job.summary.unknown,0);
  assert.equal(job.targets[1].status,'removed');assert.match(job.targets[1].msg,/登録から削除/);
  assert.equal(job.targets[1].result.err_code,40020);
  assert.equal((await (await f.queue.fetch(new Request('https://test/jobs'))).json()).unresolved,0);
  assert.equal(f.notifications.length,0);
}
{
  let fail=true;
  const f=fixture({redeemPlayer:async(_env,code,p)=>{f.exchanges.push([code,p.fid,p.kid,p.name]);return {done:!fail,msg:fail?'王国が不正':'成功'};}});
  await f.queue.submit('FRESHRETRY',{type:'manual'});await f.drain();
  f.players[0].kid='9999';f.players[0].name='変更後';
  f.players.push({fid:'789',kid:'2856',name:'新規',status:'pending',attempts:0});
  fail=false;
  const receipts=await Promise.all(Array.from({length:20},()=>f.queue.submit('FRESHRETRY',{type:'manual'},true)));
  assert.ok(receipts.every(r=>r.duplicate));assert.equal(f.queue.get('FRESHRETRY').attempt,2);
  f.players.splice(1,1); // Removed after retry acceptance, before its provider send.
  await f.drain();
  assert.deepEqual(f.exchanges.map(p=>p[1]),['123','456','123']);
  assert.deepEqual(f.exchanges[2],['FRESHRETRY','123','9999','変更後']);
  assert.equal(f.queue.get('FRESHRETRY').summary.removed,1);
}
{
  const f=fixture();await f.queue.submit('DELETEQUEUED',{type:'manual'});
  await f.tick();f.players.splice(1,1);await f.drain();
  assert.deepEqual(f.exchanges,[['DELETEQUEUED','123']]);
  assert.equal(f.queue.get('DELETEQUEUED').summary.removed,1);
}
{
  const f=fixture({redeemPlayer:async(_env,code,p)=>{f.exchanges.push([code,p.fid]);if(p.fid==='456')throw Error('Unknown provider result');return {done:true,msg:'成功'};}});
  await f.queue.submit('DELETEUNKNOWN',{type:'manual'});await f.drain();
  f.players.splice(1,1);
  await f.queue.submit('DELETEUNKNOWN',{type:'manual'},true,false);await f.drain();
  assert.equal(f.exchanges.length,2);assert.equal(f.queue.get('DELETEUNKNOWN').summary.unknown,0);
  assert.equal(f.queue.get('DELETEUNKNOWN').summary.removed,1);
}
{
  let entered,release;const started=new Promise(resolve=>entered=resolve);
  const f=fixture({loadPlayer:async()=>{entered();await new Promise(resolve=>release=resolve);return {fid:'123',kid:'2856',name:'A'};}});
  await f.queue.submit('CANCELLOOKUP',{type:'manual'});const ticking=f.tick();await started;
  await f.queue.fetch(new Request('https://test/cancel',{method:'POST',body:JSON.stringify({code:'CANCELLOOKUP'})}));
  release();await ticking;
  assert.equal(f.exchanges.length,0);assert.equal(f.queue.get('CANCELLOOKUP').status,'cancelled');
}
{
  const f=fixture({loadPlayer:async()=>{throw Error('Firestore unavailable');}});
  await f.queue.submit('LOOKUPFAIL',{type:'manual'});await f.drain();
  const job=f.queue.get('LOOKUPFAIL');assert.equal(job.status,'failed');assert.equal(f.exchanges.length,0);
  assert.equal(job.summary.removed,0);assert.ok(job.targets.every(p=>p.attempts===0));
}
{
  const f=fixture({redeemPlayer:async()=>({done:false,msg:'王国が不正'})});
  await f.queue.submit('RETRYLOADFAIL',{type:'manual'});await f.drain();
  f.queue.services.loadTargets=async()=>{throw Error('Firestore unavailable');};
  await assert.rejects(()=>f.queue.submit('RETRYLOADFAIL',{type:'manual'},true),/Firestore unavailable/);
  assert.equal(f.queue.get('RETRYLOADFAIL').status,'failed');assert.equal(f.queue.get('RETRYLOADFAIL').attempt,1);
}
{
  let writes=0;const f=fixture({writeHistory:async()=>{if(++writes===1)throw Error('Temporary save failure');}});
  await f.queue.submit('DELETERECORDING',{type:'manual'});await f.tick();
  assert.equal(f.queue.get('DELETERECORDING').targets[0].status,'recording');
  f.players.splice(0,1);await f.drain();
  assert.equal(f.exchanges.filter(p=>p[1]==='123').length,1);
  assert.equal(f.queue.get('DELETERECORDING').targets[0].status,'done');
}
{
  let count=0;
  const f=fixture({redeemPlayer:async()=>{count++;return {done:false,bad_cdk:true,code_state:'expired',msg:'交換期限切れ'};}});
  await f.queue.submit('BAD123',{type:'discord'});await f.drain();assert.equal(count,1);
  const job=f.queue.get('BAD123');assert.equal(job.status,'expired');
  assert.deepEqual(job.summary,{total:2,success:0,failed:0,unknown:0,expired:1,invalid:0,unprocessed:1,condition:0,removed:0});
  assert.equal((await (await f.queue.fetch(new Request('https://test/jobs'))).json()).unresolved,0);
  await f.tick();assert.equal(f.notifications[0],'🎁 BAD123：交換受付終了\n成功0人／期限切れ確認1人／未実行1人');
  await assert.rejects(f.queue.submit('BAD123',{type:'manual'},true),/期限切れ/);
}
{
  const f=fixture({redeemPlayer:async()=>({done:false,bad_cdk:true,code_state:'invalid',msg:'交換コードが存在しません'})});
  await f.queue.submit('INVALID123',{type:'manual'});await f.drain();
  const job=f.queue.get('INVALID123');assert.equal(job.status,'invalid');
  assert.deepEqual(job.summary,{total:2,success:0,failed:0,unknown:0,expired:0,invalid:1,unprocessed:1,condition:0,removed:0});
  await f.tick();assert.equal(f.notifications.length,0);assert.equal(job.notification,null);
}
{
  const f=fixture();await f.queue.submit('LEGACYEXPIRED',{type:'manual'});await f.drain();
  const legacy=f.queue.get('LEGACYEXPIRED');legacy.status='failed';legacy.source={type:'discord'};
  legacy.targets=legacy.targets.map((player,index)=>({...player,status:'failed',attempts:index?0:1,msg:'交換期限切れ'}));
  legacy.notification={status:'pending',attempts:0,next_at:Date.now(),sent_at:null,last_error:''};f.queue.save(legacy);
  f.queue.sql.exec("DELETE FROM metadata WHERE key='migration.closed-codes-v2'");
  const migrated=new RedeemQueue(f.ctx,{},f.queue.services),job=migrated.get('LEGACYEXPIRED');
  assert.equal(job.status,'expired');assert.equal(job.summary.failed,0);assert.equal(job.summary.expired,1);assert.equal(job.summary.unprocessed,1);
  assert.equal(job.notification.status,'suppressed');
  assert.equal((await (await migrated.fetch(new Request('https://test/jobs'))).json()).unresolved,0);
}
{
  const f=fixture({redeemPlayer:async()=>{throw Error('timeout');}});
  await f.queue.submit('ERR123',{type:'manual'});await f.drain();
  const job=f.queue.get('ERR123');assert.equal(job.status,'failed');assert.ok(job.targets.every(p=>p.status==='unknown'));
  await assert.rejects(f.queue.submit('ERR123',{type:'manual'},true,false));
  await f.queue.submit('ERR123',{type:'discord'});assert.equal(f.queue.get('ERR123').status,'failed');
}
{
  let writes=0;
  const f=fixture({writeHistory:async()=>{if(++writes<3)throw Error('storage down');}});
  await f.queue.submit('SAVE123',{type:'manual'});await f.drain();assert.equal(f.exchanges.length,2);assert.equal(writes,4);assert.equal(f.queue.get('SAVE123').status,'completed');
}
{
  const f=fixture({loadTargets:async()=>{throw Error('offline');}});
  await f.queue.submit('INIT123',{type:'discord'});await f.drain();assert.equal(f.queue.get('INIT123').status,'failed');assert.equal(f.queue.get('INIT123').errors,5);
}
{
  const f=fixture();await f.queue.submit('CRASH123',{type:'manual'});
  const job=f.queue.get('CRASH123');job.initialized=true;job.status='processing';job.targets=[{...f.players[0],status:'sending',attempts:1}];f.queue.save(job);
  // Simulate object eviction/restart with the same SQLite and a fresh instance.
  const next=new RedeemQueue(f.ctx,{}, {redeemPlayer:async()=>{throw Error('must not retry uncertain send');}});
  await next.alarm();assert.equal(next.get('CRASH123').targets[0].status,'unknown');assert.equal(next.get('CRASH123').status,'failed');
}
{
  let release,entered;
  const started=new Promise(resolve=>entered=resolve);
  const f=fixture({redeemPlayer:async()=>{entered();return new Promise(resolve=>release=()=>resolve({done:true,msg:'ok'}));}});
  await f.queue.submit('STOP123',{type:'manual'});
  const executing=f.tick();await started;
  await f.queue.fetch(new Request('https://test/cancel',{method:'POST',body:JSON.stringify({code:'STOP123'})}));
  release();await executing;await f.tick();
  assert.equal(f.history.length,1);assert.equal(f.queue.get('STOP123').status,'cancelled');
}
{
  const f=fixture();let phase=0;
  f.queue.env={DISCORD_ENABLED:'true',DISCORD_BOT_TOKEN:'test',DISCORD_CHANNEL_ID:'channel',DISCORD_GUILD_ID:'guild',DISCORD_AUTHOR_IDS:'official'};
  globalThis.fetch=async url=>Response.json(String(url).endsWith('/channels/channel')?{guild_id:'guild'}:phase===0?[{...post,id:'10'}]:String(url).includes('after=10')?[{...post,id:'12'},{...post,id:'11'}]:[]);
  await f.queue.pollDiscord();assert.equal(f.queue.rows('SELECT code FROM gift_codes').length,0);
  phase=1;await f.queue.pollDiscord();assert.equal(f.queue.rows('SELECT code FROM gift_codes').length,1);assert.equal(f.queue.meta('discord_cursor'),'12');
  await f.drain();assert.equal(f.exchanges.length,2);
}
{
  const f=fixture();
  const env={AUTOMATION_ENABLED:'true',FIREBASE_API_KEY:'configured',GIFT_CODE_API_SECRET:'test-secret',
    REDEEM_QUEUE:{idFromName:s=>s,get:()=>({fetch:req=>f.queue.fetch(req)})}};
  const send=token=>worker.fetch(new Request('https://worker/api/gift-code/redeem',{method:'POST',headers:{Authorization:'Bearer '+token},body:'{"code":"AUTH123"}'}),env);
  assert.equal((await send('wrong')).status,401);assert.equal(f.queue.rows('SELECT code FROM gift_codes').length,0);
  assert.equal((await send('test-secret')).status,202);assert.equal((await send('test-secret')).status,202);
  assert.equal(f.queue.rows('SELECT code FROM gift_codes').length,1);
  assert.equal(await secretMatches('abc','abc'),true);assert.equal(await secretMatches('abc','xyz'),false);
  const origin='https://2877-kil-carcar.github.io';
  const bad=await worker.fetch(new Request('https://worker/api/gift-code/manual',{method:'POST',headers:{Origin:origin,Authorization:'Bearer invalid'},body:'{"code":"ABC123"}'}),env);
  assert.equal(bad.status,401);
  const legacyBody=new FormData();legacyBody.append('cdk','AUTH123');
  assert.equal((await worker.fetch(new Request('https://worker/',{method:'POST',headers:{Origin:origin},body:legacyBody}),env)).status,409);
  const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
  const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey);jwk.kid='test-key';jwk.alg='RS256';
  globalThis.fetch=async()=>Response.json({keys:[jwk]});
  const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const now=Math.floor(Date.now()/1000);
  async function token(aud){const body=b64({alg:'RS256',kid:'test-key'})+'.'+b64({aud,iss:'https://securetoken.google.com/des-portal-gift-code',sub:'anonymous-test',iat:now,auth_time:now,exp:now+3600});return body+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(body))).toString('base64url');}
  const valid=await token('des-portal-gift-code');assert.equal(await verifyFirebaseToken(valid),true);assert.equal(await verifyFirebaseToken(await token('other-project')),false);
  const manual=await worker.fetch(new Request('https://worker/api/gift-code/manual',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+valid},body:'{"code":"AUTH123"}'}),env);
  assert.equal(manual.status,202);assert.equal((await manual.json()).duplicate,true);await f.drain();assert.equal(f.exchanges.length,2);
  f.players.push({fid:'789',kid:'2856',name:'C',status:'pending',attempts:0});
  const appended=await worker.fetch(new Request('https://worker/api/gift-code/manual',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+valid},body:'{"code":"AUTH123"}'}),env);
  assert.equal(appended.status,202);assert.equal((await appended.json()).added,1);await f.drain();assert.equal(f.exchanges.length,3);
}
{
  const env={FIREBASE_API_KEY:'test-api-key'};
  const doc=value=>({fields:Object.fromEntries(Object.entries(value).map(([k,v])=>[k,{stringValue:v}]))});
  let saved;
  globalThis.fetch=async(url,options)=>{
    if(String(url).includes('identitytoolkit.googleapis.com'))return Response.json({idToken:'mock-anonymous-token',expiresIn:'3600'});
    assert.equal(options.headers.Authorization,'Bearer mock-anonymous-token');
    if(options.method==='PATCH'){saved={url,body:JSON.parse(options.body)};return Response.json(saved.body);}
    if(String(url).endsWith('/redeemPlayers/456'))return Response.json(doc({fid:'456',name:'最新名',kid:'9999'}));
    if(String(url).endsWith('/redeemPlayers/999'))return Response.json({error:{message:'not found'}},{status:404});
    if(String(url).endsWith('/redeemPlayers/888'))return Response.json({error:{message:'forbidden'}},{status:403});
    if(String(url).endsWith(':runQuery')){assert.equal(JSON.parse(options.body).structuredQuery.where.fieldFilter.value.stringValue,'AbC123');return Response.json([{document:doc({fid:'123',cdk:'AbC123'})}]);}
    if(String(url).includes('pageToken=page2'))return Response.json({documents:[doc({fid:'456',name:'B',kid:'2'})]});
    return Response.json({documents:[doc({fid:'123',name:'A',kid:'1'})],nextPageToken:'page2'});
  };
  const targets=await loadTargets(env,'AbC123');assert.equal(targets.length,2);assert.equal(targets[0].status,'skipped');assert.equal(targets[1].status,'pending');
  await writeHistory(env,'AbC123',targets[1],{msg:'交換成功'});assert.ok(saved.url.endsWith('/redeemHistory/AbC123--456'));assert.equal(saved.body.fields.fid.stringValue,'456');assert.ok(saved.body.fields.updatedAt.timestampValue);
  assert.deepEqual(await loadPlayer(env,'456'),{fid:'456',name:'最新名',kid:'9999'});
  assert.equal(await loadPlayer(env,'999'),null);
  await assert.rejects(()=>loadPlayer(env,'888'),error=>error.status===403);
}
// Records beyond the newest five: exchange again for real, then delete. Never delete on an unfinished run.
{
  let mode='down';
  const f=fixture({
    loadTargets:async(_env,code)=>{if(mode==='down')throw Error('offline');return structuredClone(f.players).map(p=>f.history.some(h=>h[0]===code&&h[1]===p.fid)?{...p,status:'skipped'}:p);},
    redeemPlayer:async(_env,code,p)=>{
      f.exchanges.push([code,p.fid]);if(mode==='lost'&&p.fid==='456')throw Error('timeout');
      return globalThis.WOS_REDEEM_PROTOCOL.interpret({err_code:p.fid==='456'?{first:40017,busy:40004,wrong:40020}[mode]||20000:20000});
    }});
  const tickCron=()=>f.queue.fetch(new Request('https://test/tick',{method:'POST'}));
  const codes=()=>f.queue.rows('SELECT code FROM gift_codes ORDER BY rowid').map(r=>r.code);
  const waited=code=>{const job=f.queue.get(code);job.finished_at-=6*60*60*1000;f.queue.save(job);};
  mode='first';for(let i=1;i<=7;i++){await f.queue.submit('KEEP'+i,{type:'discord'});await f.drain();}
  f.players.push({fid:'789',kid:'2856',name:'New',status:'pending',attempts:0});
  const listed=async()=>(await (await f.queue.fetch(new Request('https://test/jobs'))).json()).jobs.map(j=>j.code);
  assert.deepEqual(await listed(),['KEEP7','KEEP6','KEEP5','KEEP4','KEEP3']);
  for(const next of ['down','busy','lost']){
    mode=next;await tickCron();assert.equal(f.queue.get('KEEP1').status,'pending');await f.drain();
    assert.equal(f.queue.get('KEEP1').status,'failed',next+' keeps the record');
    f.queue.sql.exec("UPDATE gift_codes SET status='completed' WHERE code='KEEP2'");
    const before=f.queue.get('KEEP1').attempt;const hold=f.queue.get('KEEP2');hold.source={type:'cleanup'};hold.finished_at=Date.now();f.queue.save(hold);
    await tickCron();assert.equal(f.queue.get('KEEP1').attempt,before,'wait six hours before the next try');waited('KEEP1');
  }
  mode='ok';f.exchanges.length=0;await tickCron();
  await f.queue.fetch(new Request('https://test/cancel',{method:'POST',body:'{"code":"KEEP1"}'}));await f.drain();
  assert.equal(f.queue.get('KEEP1').status,'cancelled');assert.equal(f.exchanges.length,0);waited('KEEP1');
  await tickCron();await f.drain();
  assert.deepEqual(f.exchanges,[['KEEP1','456']],'recorded players are skipped, everyone else is really exchanged');
  assert.deepEqual(codes(),['KEEP2','KEEP3','KEEP4','KEEP5','KEEP6','KEEP7']);
  waited('KEEP2');mode='wrong';f.exchanges.length=0;await tickCron();
  await f.queue.submit('KEEP8',{type:'manual'});await f.drain();
  assert.deepEqual(f.exchanges.filter(e=>e[0]==='KEEP2'),[['KEEP2','456'],['KEEP2','789']]);
  assert.deepEqual(codes(),['KEEP3','KEEP4','KEEP5','KEEP6','KEEP7','KEEP8'],'a wrong ID is final and does not block deletion');
  await tickCron();await f.drain();assert.deepEqual(codes(),['KEEP4','KEEP5','KEEP6','KEEP7','KEEP8']);
  f.exchanges.length=0;await tickCron();await f.drain();assert.equal(f.exchanges.length,0);assert.equal(codes().length,5);
  assert.equal(f.notifications.length,0,'cleanup never posts to Discord');
}
// Fail the test if any later test accidentally attempts an unmocked external call.
globalThis.fetch=async()=>{throw Error('Unexpected network request');};
console.log('PASS automation: real SQLite uniqueness, manual/Discord shared queue, skip history, retry limit, cancellation, crash recovery, persistence failures, extraction, watermark, secret and signed Firebase token authentication');
