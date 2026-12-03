const test=require('node:test');
const assert=require('node:assert/strict');
const {attachAssistantLayout}=require('../lib/assistant-layout.js');
function element(){
  const attrs=new Map(),classes=new Set(),events=new Map(),styles=new Map();let captured=null;
  return {hidden:false,classes,styles,style:{setProperty:(k,v)=>styles.set(k,v)},
    classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle(k,on){on?classes.add(k):classes.delete(k);}},
    setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),
    addEventListener(k,f){if(!events.has(k))events.set(k,[]);events.get(k).push(f);},
    setPointerCapture:id=>{captured=id;},hasPointerCapture:id=>id===captured,releasePointerCapture(){captured=null;},
    fire(k,e={}){for(const f of events.get(k)||[])f({preventDefault(){},...e});}};
}
function fixture(storageBlocked=false){
  const mount=element(),panel=element(),button=element(),grip=element(),host=element(),storage=new Map();
  host.innerWidth=1200;host.document={documentElement:element()};panel.hidden=false;
  host.localStorage={getItem(k){if(storageBlocked)throw Error('blocked');return storage.get(k)||null;},setItem(k,v){if(storageBlocked)throw Error('blocked');storage.set(k,v);}};
  const layout=attachAssistantLayout({mount,panel,button,grip,host});
  return {mount,panel,button,grip,host,storage,layout};
}
test('normal and expanded modes toggle without replacing the conversation panel',()=>{
  const f=fixture();assert.ok(!f.panel.classes.has('is-expanded'));
  f.button.fire('click');assert.ok(f.panel.classes.has('is-expanded'));
  assert.ok(f.mount.classes.has('assistant-expanded-open'));assert.equal(f.grip.hidden,false);
  assert.equal(f.panel.styles.get('--assistant-side-width'),'504px');
  f.button.fire('click');assert.ok(!f.panel.classes.has('is-expanded'));assert.equal(f.grip.hidden,true);
});
test('dragging clamps width, ignores unrelated pointers, remembers width, and releases capture on close',()=>{
  const f=fixture();f.button.fire('click');
  f.grip.fire('pointerdown',{button:0,pointerId:1});
  f.grip.fire('pointermove',{pointerId:2,clientX:0});assert.equal(f.grip.getAttribute('aria-valuenow'),'504');
  f.grip.fire('pointermove',{pointerId:1,clientX:1100});assert.equal(f.grip.getAttribute('aria-valuenow'),'360');
  f.grip.fire('pointermove',{pointerId:1,clientX:0});assert.equal(f.grip.getAttribute('aria-valuenow'),'1020');
  f.panel.hidden=true;f.layout.sync();
  assert.ok(!f.grip.hasPointerCapture(1));assert.ok(!f.host.document.documentElement.classes.has('assistant-resizing'));
  assert.equal(f.storage.get('learning-blog-assistant-width'),'1020');
});
test('keyboard, resizing, full-width phones and blocked storage remain usable',()=>{
  const f=fixture(true);f.button.fire('click');
  f.grip.fire('keydown',{key:'ArrowLeft'});assert.equal(f.grip.getAttribute('aria-valuenow'),'528');
  f.grip.fire('keydown',{key:'ArrowRight',shiftKey:true});assert.equal(f.grip.getAttribute('aria-valuenow'),'448');
  f.host.innerWidth=390;f.host.fire('resize');assert.equal(f.grip.getAttribute('aria-valuenow'),'390');
  f.host.innerWidth=1200;f.host.fire('resize');assert.equal(f.grip.getAttribute('aria-valuenow'),'448');
});

test('drag coordinates exclude the page scrollbar so the handle stays under the pointer',()=>{
  const f=fixture();f.host.document.documentElement.clientWidth=1185;f.host.fire('resize');f.button.fire('click');
  f.grip.fire('pointerdown',{button:0,pointerId:1});
  f.grip.fire('pointermove',{pointerId:1,clientX:600});
  assert.equal(f.grip.getAttribute('aria-valuenow'),'585');
});
