window.SVS_PREVIEW = new URLSearchParams(location.search).get('preview') === '1';
// Escape both JavaScript string syntax and HTML attribute syntax.
function htmlJsArg(value){
  return JSON.stringify(String(value)).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
// 読むだけの知らせ。押さなくても消える。失敗や確認は、見落とさないよう alert / confirm のままにする。
let toastTimer;
function toast(message){
  const box=document.getElementById('toast');
  clearTimeout(toastTimer); box.textContent=message; box.hidden=false;
  toastTimer=setTimeout(()=>{ box.hidden=true; },2500);
}
async function copyText(text){
  try { if(navigator.clipboard?.writeText){ await navigator.clipboard.writeText(text); return; } } catch (_) {}
  const area=document.createElement('textarea'); area.value=text; area.readOnly=true;
  area.style.cssText='position:fixed;left:0;top:0;opacity:0';
  document.body.append(area); area.select(); area.setSelectionRange(0,text.length);
  try { if(!document.execCommand('copy')) throw new Error('copy unavailable'); }
  finally { area.remove(); }
}
