// Presentation only: conversation state remains owned by assistant.js.
function attachAssistantLayout({mount,panel,button,grip,host=window}) {
  const key='learning-blog-assistant-width';
  const available=()=>host.document.documentElement.clientWidth || host.innerWidth;
  let preferred=available()*.42,expanded=false,drag=null;
  try {const saved=Number(host.localStorage.getItem(key));if(Number.isFinite(saved)&&saved>0)preferred=saved;} catch {}
  function bounds() {
    const width=available();
    return width<=600?{min:width,max:width}:{min:Math.min(360,width*.85),max:Math.floor(width*.85)};
  }
  function apply() {
    const {min,max}=bounds(),width=Math.round(Math.max(min,Math.min(max,preferred)));
    panel.style.setProperty('--assistant-side-width',width+'px');
    grip.setAttribute('aria-valuemin',String(Math.round(min)));
    grip.setAttribute('aria-valuemax',String(Math.round(max)));
    grip.setAttribute('aria-valuenow',String(width));
    grip.setAttribute('aria-valuetext',width+' 像素');
  }
  function persist() {try {host.localStorage.setItem(key,String(preferred));} catch {}}
  function finish() {
    const previous=drag;drag=null;
    host.document.documentElement.classList.remove('assistant-resizing');
    if(previous!=null && grip.hasPointerCapture?.(previous))grip.releasePointerCapture(previous);
    if(previous!=null)persist();
  }
  function sync() {
    mount.classList.toggle('assistant-expanded-open',expanded&&!panel.hidden);
    if(panel.hidden)finish();
  }
  button.addEventListener('click',()=>{
    finish();expanded=!expanded;
    panel.classList.toggle('is-expanded',expanded);
    grip.hidden=!expanded;
    button.textContent=expanded?'还原':'放大';
    button.setAttribute('aria-label',expanded?'还原为小窗口':'放大为右侧窗口');
    button.setAttribute('aria-pressed',String(expanded));
    apply();sync();
  });
  grip.addEventListener('pointerdown',event=>{
    if(!expanded || event.button!==0 || available()<=600 || drag!=null)return;
    drag=event.pointerId;grip.setPointerCapture(drag);
    host.document.documentElement.classList.add('assistant-resizing');
    event.preventDefault();
  });
  grip.addEventListener('pointermove',event=>{
    if(drag!==event.pointerId)return;
    const {min,max}=bounds();
    preferred=Math.max(min,Math.min(max,available()-event.clientX));apply();
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(name,event=>{
    if(drag===event.pointerId)finish();
  });
  host.addEventListener('blur',finish);
  host.addEventListener('resize',()=>{finish();apply();});
  grip.addEventListener('keydown',event=>{
    const {min,max}=bounds(),current=Number(grip.getAttribute('aria-valuenow'));
    const step=event.shiftKey?80:24;
    const value={ArrowLeft:current+step,ArrowRight:current-step,Home:min,End:max}[event.key];
    if(value==null)return;
    event.preventDefault();preferred=Math.max(min,Math.min(max,value));apply();persist();
  });
  apply();sync();
  return {sync};
}
module.exports={attachAssistantLayout};
