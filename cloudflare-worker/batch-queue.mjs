import {services} from './services.mjs';
import {discordMessages, extractCodes, trustedMessage, notifyDiscord} from './discord.mjs';

export function normalizeCode(input) {
  const code = typeof input === 'string' ? input.trim() : '';
  if (!/^[A-Za-z0-9_-]{3,64}$/.test(code)) throw Error('コードは3〜64文字の英数字・ハイフン・アンダースコアで入力してください。');
  return code; // Case is significant to the existing API/history; never uppercase.
}
const terminal = new Set(['completed', 'failed', 'cancelled', 'expired', 'invalid']);
const retriableJob = new Set(['failed', 'cancelled']);
const finishedPlayer = new Set(['done', 'skipped', 'failed', 'unknown', 'condition', 'expired', 'invalid', 'closed', 'removed']);
const removedPlayer = player => ({...player,status:'removed',retrying:false,msg:'登録から削除されたため未実行'});
const {isConditionResult,isConditionPlayer,summarizeTargets:summarize} = globalThis.WOS_REDEEM_PROTOCOL;
const wrongId=player=>player.status==='failed'&&/IDまたは王国|ID・王国/.test(String(player.msg||''));
const KEEP_JOBS = 5;
const CLEANUP_RETRY_MS = 6 * 60 * 60 * 1000;
const shouldNotify = job => ['discord','integration'].includes(job.source?.type);

export class RedeemQueue {
  constructor(ctx, env, adapters = {...services,notifyDiscord}) {
    this.ctx = ctx;
    this.env = env;
    this.services = adapters;
    this.sql = ctx.storage.sql;
    this.polling = false;
    this.alarming = false;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS gift_codes (
      code TEXT PRIMARY KEY, status TEXT NOT NULL, detected_at INTEGER NOT NULL,
      started_at INTEGER, finished_at INTEGER, updated_at INTEGER NOT NULL,
      stop_requested INTEGER NOT NULL DEFAULT 0, payload TEXT NOT NULL)`);
    this.sql.exec('CREATE INDEX IF NOT EXISTS jobs_status ON gift_codes(status, detected_at)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    this.migrateLegacyClosedJobs();
    this.migrateConditionJobs();
  }
  rows(query, ...args) { return Array.from(this.sql.exec(query, ...args)); }
  get(code) {
    const row = this.rows('SELECT * FROM gift_codes WHERE code=?', code)[0];
    return row ? {...row, ...JSON.parse(row.payload), payload:undefined} : null;
  }
  save(job) {
    const {targets, source, initialized, errors, error, next_at, attempt} = job;
    let {notification} = job;
    const summary=summarize(targets||[],terminal.has(job.status));job.summary=summary;
    if(!shouldNotify(job)){notification=null;job.notification=null;}
    const needsNotification=shouldNotify(job)&&((job.status==='failed'&&summary.failed+summary.unknown>0)||['expired','invalid'].includes(job.status));
    if(!needsNotification&&['pending','failed'].includes(notification?.status))notification={...notification,status:'suppressed'};
    job.notification=notification;
    if(needsNotification&&!notification){
      notification={status:'pending',attempts:0,next_at:Date.now(),sent_at:null,last_error:''};
      job.notification=notification;
    }
    this.sql.exec('UPDATE gift_codes SET status=?, started_at=?, finished_at=?, updated_at=?, payload=? WHERE code=?',
      job.status, job.started_at || null, job.finished_at || null, Date.now(),
      JSON.stringify({targets,source,initialized,errors,error,next_at,attempt,summary,notification}), job.code);
  }
  meta(key) { return this.rows('SELECT value FROM metadata WHERE key=?',key)[0]?.value; }
  setMeta(key, value) { this.sql.exec('INSERT INTO metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,value); }
  migrateLegacyClosedJobs() {
    const key='migration.closed-codes-v2';
    if(this.meta(key))return;
    for(const row of this.rows("SELECT code FROM gift_codes WHERE status='failed'")){
      const job=this.get(row.code),unresolved=(job.targets||[]).filter(player=>['failed','unknown'].includes(player.status));
      if(!unresolved.length||!unresolved.every(player=>player.status==='failed'&&/期限切れ/.test(String(player.msg||''))))continue;
      const confirmed=unresolved.find(player=>Number(player.attempts)>0)||unresolved[0];
      for(const player of unresolved){player.status=player===confirmed?'expired':'closed';if(player!==confirmed)player.msg='期限切れのため未実行';}
      job.status='expired';job.error=confirmed.msg||'交換期限切れ';
      // Historical rows were already surfaced under the old rules. Never send a new Discord notice during migration.
      job.notification={status:'suppressed',attempts:0,next_at:0,sent_at:null,last_error:'旧形式の期限切れを移行'};
      this.save(job);
    }
    this.setMeta(key,String(Date.now()));
  }
  async wake(delay = 1000) {
    const active = this.rows("SELECT code FROM gift_codes WHERE status IN ('pending','processing') LIMIT 1");
    const notify = this.rows("SELECT code FROM gift_codes WHERE status IN ('completed','failed','cancelled','expired','invalid') ORDER BY updated_at DESC LIMIT 30")
      .map(row=>this.get(row.code)).find(job=>shouldNotify(job)&&['pending','failed'].includes(job.notification?.status)&&job.notification.attempts<5);
    if (!active.length && !notify) return;
    if(!active.length&&notify)delay=Math.max(delay,notify.notification.next_at-Date.now());
    const alarm = await this.ctx.storage.getAlarm();
    if (alarm === null || alarm > Date.now() + delay) await this.ctx.storage.setAlarm(Date.now() + delay);
  }
  migrateConditionJobs() {
    const key='migration.conditions-v1';
    if(this.meta(key))return;
    for(const row of this.rows('SELECT code FROM gift_codes')){
      const job=this.get(row.code);
      const conditions=(job.targets||[]).filter(p=>p.status==='failed'&&isConditionPlayer(p));
      if(!conditions.length)continue;
      for(const player of conditions)player.status='condition';
      if(job.status==='failed'&&job.initialized&&job.targets.every(p=>finishedPlayer.has(p.status))&&!job.targets.some(p=>['failed','unknown'].includes(p.status))){
        job.status='completed';job.error='';
      }
      this.save(job);
    }
    this.setMeta(key,String(Date.now()));
  }
  // 残す記録は新しい5件。古い記録は、実際の一括交換をもう一度通してから消す（1件ずつ、ほかの交換がない時だけ）。
  startCleanup() {
    if (this.rows("SELECT code FROM gift_codes WHERE status IN ('pending','processing') LIMIT 1").length) return;
    const job = this.rows('SELECT code FROM gift_codes ORDER BY detected_at DESC, rowid DESC LIMIT -1 OFFSET ?',KEEP_JOBS)
      .reverse().map(row=>this.get(row.code)).find(value=>value.source?.type!=='cleanup'||value.finished_at+CLEANUP_RETRY_MS<=Date.now());
    if (!job) return;
    // 交換は成功し履歴の保存だけ残っている人は、送り直さず保存から続ける。
    job.targets = job.targets.filter(player=>player.status==='recording');
    job.source = {type:'cleanup'}; job.status = 'pending'; job.started_at = null; job.finished_at = null;
    job.initialized = false; job.errors = 0; job.error = ''; job.next_at = 0; job.attempt++; job.notification = null;
    this.sql.exec('UPDATE gift_codes SET stop_requested=0 WHERE code=?',job.code);
    this.save(job);
  }
  // 混雑・結果未確認・中止・通信障害で交換しきれなかった記録は消さず、6時間後にやり直す。
  cleanupFinished(job) {
    return job?.source?.type==='cleanup' && terminal.has(job.status) && job.targets.length>0 &&
      job.targets.every(player=>finishedPlayer.has(player.status)&&player.status!=='unknown'&&!(player.status==='failed'&&player.result?.retry));
  }
  async submit(code, source, retry = false, acknowledgeUnknown = false) {
    code = normalizeCode(code);
    let job = this.get(code), duplicate = Boolean(job), added = 0;
    if (job && retry && !retriableJob.has(job.status)) throw Error(job.status==='expired'?'このコードは交換期限切れです。':job.status==='invalid'?'無効なコードのため再実行できません。':'この処理は再実行できません。');
    if (job && retry && retriableJob.has(job.status)) {
      const incoming = await this.services.loadTargets(this.env,code);
      // Another retry/alarm can advance this job while Firestore is responding.
      job = this.get(code);
      if (!retriableJob.has(job.status)) { await this.wake(); return {duplicate:true,added:0,job}; }
      const registered = new Map(incoming.map(player=>[String(player.fid),player]));
      const targets = job.initialized ? job.targets : incoming;
      if (targets.some(p => p.status === 'unknown' && registered.has(String(p.fid))) && !acknowledgeUnknown) throw Error('結果未確認のプレイヤーがいます。ゲーム内確認後に再実行してください。');
      job.targets = targets.map(p => {
        if (!['failed','unknown','pending'].includes(p.status) || isConditionPlayer(p)) return p;
        const current=registered.get(String(p.fid));
        if (!current) return removedPlayer(p);
        if (current.status === 'skipped') return {...p,...current,retrying:false};
        return {...p,kid:current.kid,name:current.name,status:'pending',attempts:0,msg:'',retrying:true};
      });
      job.status = 'pending'; job.finished_at = null; job.started_at = null;
      // Retry exactly the unresolved players from this run; do not add players registered later.
      job.initialized = true; job.errors = 0; job.error = ''; job.next_at = 0; job.attempt++;
      job.source = source;
      job.notification = null;
      this.sql.exec('UPDATE gift_codes SET stop_requested=0 WHERE code=?',code);
      this.save(job);
    } else if (job && !retry && ['completed','failed'].includes(job.status) && source?.type === 'manual') {
      const incoming = await this.services.loadTargets(this.env,code);
      // Loading Firestore can yield to another submission/alarm. Never overwrite a newer run.
      job = this.get(code);
      if(!['completed','failed'].includes(job.status)){await this.wake();return {duplicate:true,added:0,job};}
      const known = new Set(job.targets.map(player => String(player.fid)));
      const newlyRegistered = incoming.filter(player => {
        const fid=String(player.fid);if(known.has(fid))return false;known.add(fid);return true;
      });
      added = newlyRegistered.filter(player => player.status === 'pending').length;
      if (added > 0) {
        const count = this.rows("SELECT COUNT(*) AS n FROM gift_codes WHERE status IN ('pending','processing')")[0].n;
        if (count >= 20) throw Error('交換待ちが多いため、完了を待ってください。');
        job.targets.push(...newlyRegistered);
        job.status = 'pending'; job.finished_at = null; job.started_at = null;
        job.initialized = true; job.errors = 0; job.error = ''; job.next_at = 0; job.attempt++;
        job.source = source;
        job.notification = null;
        this.sql.exec('UPDATE gift_codes SET stop_requested=0 WHERE code=?',code);
        this.save(job);
      }
    } else if (!job) {
      const count = this.rows("SELECT COUNT(*) AS n FROM gift_codes WHERE status IN ('pending','processing')")[0].n;
      if (count >= 20) throw Error('交換待ちが多いため、完了を待ってください。');
      const now = Date.now();
      this.sql.exec('INSERT INTO gift_codes(code,status,detected_at,updated_at,payload) VALUES(?,?,?,?,?)',
        code,'pending',now,now,JSON.stringify({source,targets:[],initialized:false,errors:0,error:'',next_at:0,attempt:1,summary:summarize([]),notification:null}));
    }
    await this.wake();
    return {duplicate, added, job:this.get(code)};
  }
  async fetch(request) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/submit') {
        const input = await request.json();
        return Response.json(await this.submit(input.code,input.source,input.retry,input.acknowledgeUnknown));
      }
      if (url.pathname === '/jobs') {
        this.migrateLegacyClosedJobs();
        this.migrateConditionJobs();
        const code = url.searchParams.get('code');
        if (code) return Response.json({job:this.get(normalizeCode(code))});
        const jobs = this.rows('SELECT code FROM gift_codes ORDER BY detected_at DESC, rowid DESC LIMIT ?',KEEP_JOBS).map(r => this.get(r.code));
        const unresolved=jobs.filter(job=>['failed','pending','processing'].includes(job.status))
          // ID・王国違いは登録の直し待ちなので、ポータルの通知バッジ用の件数には入れない
          .reduce((count,value)=>count+(value.status==='failed'?(value.summary?.failed||0)+(value.summary?.unknown||0)-value.targets.filter(wrongId).length:
            value.targets.filter(player=>!isConditionPlayer(player)&&!wrongId(player)&&(['failed','unknown'].includes(player.status)||(player.retrying&&['pending','sending','recording'].includes(player.status)))).length),0);
        return Response.json({jobs,unresolved,wrongIdExcluded:true,discord:{enabled:this.env.DISCORD_ENABLED==='true',...JSON.parse(this.meta('discord_status') || '{}')}});
      }
      if (url.pathname === '/cancel') {
        const {code} = await request.json();
        this.sql.exec("UPDATE gift_codes SET stop_requested=1 WHERE code=? AND status IN ('pending','processing')",normalizeCode(code));
        await this.wake();
        return Response.json({job:this.get(code)});
      }
      if (url.pathname === '/tick') {
        this.startCleanup();
        await this.wake();
        await this.pollDiscord();
        return Response.json({ok:true});
      }
      return new Response('Not found',{status:404});
    } catch (error) { return Response.json({error:error.message},{status:400}); }
  }

  async alarm() {
    if (this.alarming) return;
    this.alarming = true;
    let job;
    try {
      const row = this.rows("SELECT code FROM gift_codes WHERE status IN ('pending','processing') ORDER BY CASE status WHEN 'processing' THEN 0 ELSE 1 END, detected_at LIMIT 1")[0];
      let notificationOnly=false;
      if(row)job=this.get(row.code);
      else {
        job=this.rows("SELECT code FROM gift_codes WHERE status IN ('completed','failed','cancelled','expired','invalid') ORDER BY updated_at DESC LIMIT 30")
          .map(value=>this.get(value.code)).find(value=>shouldNotify(value)&&['pending','failed'].includes(value.notification?.status)&&value.notification.attempts<5&&value.notification.next_at<=Date.now());
        notificationOnly=Boolean(job);
      }
      if (!job) return;
      // Leave a durable watchdog even if the process disappears during an await.
      await this.ctx.storage.setAlarm(Date.now() + 60000);
      if(notificationOnly){
        try{await this.services.notifyDiscord(this.env,job);job.notification={...job.notification,status:'sent',sent_at:Date.now(),last_error:''};}
        catch(error){job.notification={...job.notification,status:'failed',attempts:job.notification.attempts+1,next_at:Date.now()+Math.max(60,error.retryAfter||60)*1000,last_error:error.message};}
        // A manual run may start while Discord is responding. Update only this attempt's
        // notification; never restore the old targets/status over the newly appended players.
        const latest=this.get(job.code);
        if(latest.attempt===job.attempt&&latest.status===job.status){latest.notification=job.notification;this.save(latest);}
        job=latest;return;
      }
      if (job.next_at > Date.now()) return;
      job.status = 'processing'; job.started_at ||= Date.now();
      this.save(job);
      // An interrupted call may already have exchanged the gift at the provider.
      for (const p of job.targets) if (p.status === 'sending') {p.status='unknown';p.msg='通信が中断し結果未確認。ゲーム内を確認してください。';}
      this.save(job);
      if (!job.initialized) {
        const incoming = await this.services.loadTargets(this.env,job.code);
        const previous = new Map(job.targets.map(p => [p.fid,p]));
        job.targets = incoming.map(p => previous.get(p.fid)?.status === 'recording' ? previous.get(p.fid) :
          p.status === 'skipped' ? p : previous.get(p.fid) || p);
        job.initialized = true; job.errors = 0; job.error = ''; this.save(job);
      }
      // Persist provider-success records even when cancellation was requested.
      const recording = job.targets.find(p => p.status === 'recording');
      if (recording) {
        await this.services.writeHistory(this.env,job.code,recording,recording.result);
        recording.status='done'; job.errors=0; this.save(job);
      } else if (this.get(job.code).stop_requested) {
        job.status='cancelled'; job.finished_at=Date.now(); this.save(job); return;
      } else {
        const player = job.targets.find(p => p.status === 'pending');
        if (player) {
          const current = await this.services.loadPlayer(this.env,player.fid);
          if (this.get(job.code).stop_requested) {
            job.status='cancelled';job.finished_at=Date.now();this.save(job);return;
          }
          if (!current) {
            Object.assign(player,removedPlayer(player));this.save(job);
          } else {
            // Use the current kingdom/name, never an old saved retry snapshot.
            player.kid=current.kid;player.name=current.name;
            player.status='sending'; player.attempts++; this.save(job);
            let result;
            try { result = await this.services.redeemPlayer(this.env,job.code,player); }
            catch {
              player.status='unknown'; player.msg='通信エラーで結果未確認。ゲーム内を確認してください。';
              this.save(job); return;
            }
            player.result=result; player.msg=result.msg;
            if (result.done) {
              player.status='recording'; this.save(job);
              await this.services.writeHistory(this.env,job.code,player,result);
              player.status='done';
            } else if (isConditionResult(result)) {
              player.status='condition';
            } else if (result.retry && player.attempts < 3) {
              player.status='pending'; job.next_at=Date.now()+5000;
            } else player.status='failed';
            if (result.code_state==='expired'||result.code_state==='invalid') {
              player.status=result.code_state;
              const label=result.code_state==='expired'?'期限切れ':'無効なコード';
              for(const pending of job.targets.filter(value=>value.status==='pending')){pending.status='closed';pending.msg=`${label}のため未実行`;}
              job.status=result.code_state;job.error=result.msg;job.finished_at=Date.now();job.notification=null;
            } else if (result.bad_cdk) {
              // Unknown future provider responses remain visible as a code-level failure.
              for(const pending of job.targets.filter(value=>value.status==='pending')){pending.status='failed';pending.msg=result.msg;}
              job.status='failed';job.error=result.msg;job.finished_at=Date.now();
            }
            this.save(job);
          }
        }
      }
      if (job.status === 'processing' && job.targets.every(p => finishedPlayer.has(p.status))) {
        job.status = job.targets.length && !job.targets.some(p => ['failed','unknown'].includes(p.status)) ? 'completed' : 'failed';
        job.error = job.targets.length ? '' : '登録プレイヤーがいません。';
        job.summary=summarize(job.targets);
        if(job.summary.failed+job.summary.unknown>0&&shouldNotify(job))job.notification={status:'pending',attempts:0,next_at:Date.now(),sent_at:null,last_error:''};
        job.finished_at=Date.now(); this.save(job);
      }
    } catch (error) {
      if (job) {
        job.errors=(job.errors||0)+1; job.error=error.message; job.next_at=Date.now()+60000;
        if (job.errors >= 5) {job.status='failed';job.finished_at=Date.now();}
        this.save(job);
      }
    } finally {
      this.alarming = false;
      if (this.cleanupFinished(job)) this.sql.exec('DELETE FROM gift_codes WHERE code=?',job.code);
      await this.ctx.storage.deleteAlarm();
      const due=job?.notification&&['pending','failed'].includes(job.notification.status)?job.notification.next_at:job?.next_at||0;
      await this.wake(Math.max(2200, due-Date.now()));
    }
  }

  async pollDiscord() {
    if (this.polling || this.env.DISCORD_ENABLED !== 'true') return;
    if (!this.env.DISCORD_BOT_TOKEN || !this.env.DISCORD_CHANNEL_ID) return;
    if (!String(this.env.DISCORD_AUTHOR_IDS||'').trim() && !String(this.env.DISCORD_WEBHOOK_IDS||'').trim()) {
      this.setMeta('discord_status',JSON.stringify({status:'failed',checked_at:Date.now(),message:'監視対象の投稿者または投稿Botを設定してください。'}));
      return;
    }
    if (Number(this.meta('discord_retry_at') || 0) > Date.now()) return;
    this.polling = true;
    try {
      // First connection establishes a watermark, preventing an old-code flood.
      let cursor = this.meta('discord_cursor');
      if (!cursor) {
        const channelResponse=await fetch(`https://discord.com/api/v10/channels/${this.env.DISCORD_CHANNEL_ID}`, {
          headers:{Authorization:`Bot ${this.env.DISCORD_BOT_TOKEN}`},signal:AbortSignal.timeout(15000)
        });
        if(!channelResponse.ok)throw Error(`Discordチャンネルを確認できません（HTTP ${channelResponse.status}）。`);
        const channel=await channelResponse.json();
        if(channel.guild_id!==this.env.DISCORD_GUILD_ID)throw Error('設定したサーバーとチャンネルが一致しません。');
        const messages = await discordMessages(this.env);
        cursor = messages.reduce((max,m) => BigInt(m.id)>BigInt(max)?m.id:max,'0');
        this.setMeta('discord_cursor',cursor);
        this.setMeta('discord_status',JSON.stringify({status:'ready',checked_at:Date.now(),message:'接続開始以降の新着を監視します。'}));
        return;
      }
      // Bounded pagination; backlog is consumed on subsequent cron runs.
      for (let page=0;page<5;page++) {
        const messages = (await discordMessages(this.env,'&after='+cursor)).sort((a,b)=>BigInt(a.id)<BigInt(b.id)?-1:1);
        if (!messages.length) break;
        for (const message of messages) {
          if (trustedMessage(message,this.env)) {
            for (const code of extractCodes(message)) await this.submit(code,{type:'discord',channel_id:message.channel_id,message_id:message.id});
          }
          // Advance only after all extracted codes have been durably accepted.
          cursor=message.id; this.setMeta('discord_cursor',cursor);
        }
        if(messages.length<100) break;
      }
      this.setMeta('discord_status',JSON.stringify({status:'ready',checked_at:Date.now()}));
    } catch(error) {
      this.setMeta('discord_retry_at',String(Date.now()+Math.max(60,error.retryAfter||60)*1000));
      this.setMeta('discord_status',JSON.stringify({status:'failed',checked_at:Date.now(),message:error.message}));
    } finally {this.polling=false;}
  }
}
