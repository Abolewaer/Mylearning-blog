// Delay image work without removing any Slate document nodes or changing saves.
function observeVisibility(element,activate,Observer=globalThis.IntersectionObserver) {
  if(!Observer){activate();return ()=>{};}
  let done=false;
  const observer=new Observer(entries=>{
    if(!done&&entries.some(entry=>entry.isIntersecting)){done=true;observer.disconnect();activate();}
  },{rootMargin:'600px 0px'});
  observer.observe(element);
  return ()=>{done=true;observer.disconnect();};
}
function imageSize(source='') {
  try {
    if(!source.startsWith('data:image/'))return null;
    const comma=source.indexOf(','),meta=source.slice(0,comma);
    const headerBytes=meta.includes('jpeg')?65536:meta.includes('svg')?8192:128;
    const content=source.slice(comma+1,comma+1+headerBytes);
    const binary=meta.includes(';base64')?atob(content.slice(0,content.length-content.length%4)):decodeURIComponent(content);
    const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)),view=new DataView(bytes.buffer);
    let width=0,height=0;
    if(meta.includes('png')&&bytes.length>=24){width=view.getUint32(16);height=view.getUint32(20);}
    else if(meta.includes('gif')&&bytes.length>=10){width=view.getUint16(6,true);height=view.getUint16(8,true);}
    else if(meta.includes('svg')) {
      width=Number(binary.match(/\bwidth=["']([\d.]+)["']/)?.[1]);height=Number(binary.match(/\bheight=["']([\d.]+)["']/)?.[1]);
    } else if(meta.includes('webp')&&binary.slice(12,16)==='VP8X'&&bytes.length>=30) {
      width=1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16);height=1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16);
    } else if(meta.includes('webp')&&binary.slice(12,16)==='VP8 '&&bytes.length>=30) {
      width=view.getUint16(26,true)&16383;height=view.getUint16(28,true)&16383;
    } else if(meta.includes('webp')&&binary.slice(12,16)==='VP8L'&&bytes.length>=25&&bytes[20]===47) {
      const dimensions=view.getUint32(21,true);width=1+(dimensions&16383);height=1+((dimensions>>>14)&16383);
    } else if(meta.includes('jpeg')) {
      for(let pos=2;pos+8<bytes.length;) {
        if(bytes[pos]!==255)break;
        const marker=bytes[pos+1],length=view.getUint16(pos+2);
        if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){height=view.getUint16(pos+5);width=view.getUint16(pos+7);break;}
        if(length<2)break;pos+=length+2;
      }
    }
    return width>0&&height>0&&width<100000&&height<100000?{width,height}:null;
  }catch{return null;}
}
function boundedCache(render,{maxEntries=256,maxBytes=2*1024*1024}={}) {
  const cache=new Map();let bytes=0;
  return (tex,display)=>{
    const key=(display?'1':'0')+tex;
    if(cache.has(key)){const value=cache.get(key);cache.delete(key);cache.set(key,value);return value;}
    const html=render(tex,display),size=(key.length+html.length)*2;
    if(size>maxBytes)return html;
    while(cache.size&&(cache.size>=maxEntries||bytes+size>maxBytes)) {
      const [old,value]=cache.entries().next().value;bytes-=(old.length+value.length)*2;cache.delete(old);
    }
    cache.set(key,html);bytes+=size;return html;
  };
}
function deferredWork(run,{delay=250,set=setTimeout,clear=clearTimeout}={}) {
  let timer=null;
  return {schedule(value){if(timer!==null)clear(timer);timer=set(()=>{timer=null;run(value);},delay);},cancel(){if(timer!==null)clear(timer);timer=null;}};
}
function isContentMutationOnly(records) {
  return records.length>0&&records.every(record=>{
    const node=record.target.nodeType===1?record.target:record.target.parentElement;
    return !!node?.closest?.('[contenteditable="true"]');
  });
}
function installLazyImage() {
  const Image=window.createClass({
    getInitialState(){return {active:false,measured:null};},
    componentDidMount(){this.stop=observeVisibility(this.element,()=>this.setState({active:true}));},
    componentWillUnmount(){this.stop?.();},
    shouldComponentUpdate(next,state){return next.src!==this.props.src||next.resolveSource!==this.props.resolveSource||next.alt!==this.props.alt||next.title!==this.props.title||next.className!==this.props.className||state.active!==this.state.active||state.measured!==this.state.measured;},
    capture(element){this.element=element;},
    loaded(event){const image=event.target;if(image.naturalWidth&&image.naturalHeight&&(this.state.measured?.source!==this.props.src||this.state.measured?.width!==image.naturalWidth||this.state.measured?.height!==image.naturalHeight))this.setState({measured:{width:image.naturalWidth,height:image.naturalHeight,source:this.props.src}});},
    render(){
      if(this.sizeSource!==this.props.src){this.sizeSource=this.props.src;this.dimensions=imageSize(this.props.src);this.resolved=null;}
      if(this.resolveSource!==this.props.resolveSource){this.resolveSource=this.props.resolveSource;this.resolved=null;}
      const size=(this.state.measured?.source===this.props.src?this.state.measured:null)||this.dimensions||{width:800,height:450};
      if(this.state.active&&!this.resolved)this.resolved=this.props.resolveSource?String(this.props.resolveSource(this.props.src)):this.props.src;
      return window.h('img',{ref:this.capture,src:this.state.active?this.resolved:undefined,alt:this.props.alt||'',title:this.props.title,className:this.props.className,
        width:size.width,height:size.height,loading:'lazy',decoding:'async',onLoad:this.loaded,'data-notebook-image-state':this.state.active?'active':'deferred',
        style:{maxWidth:'100%',height:'auto',contentVisibility:'auto',background:this.state.active?'transparent':'#f3f7fb'}});
    }
  });
  window.NotebookLazyImage=Image;return Image;
}
function hydratePreviewImages(root,resolve) {
  if(!root)return ()=>{};
  const stops=[...root.querySelectorAll('img[data-notebook-src]')].map(image=>{
    const source=image.getAttribute('data-notebook-src'),size=imageSize(source);
    image.width=size?.width||800;image.height=size?.height||450;image.style.maxWidth='100%';image.style.height='auto';
    return observeVisibility(image,()=>{image.src=source.startsWith('data:')?source:String(resolve?resolve(source):source);image.removeAttribute('data-notebook-src');},image.ownerDocument.defaultView?.IntersectionObserver);
  });
  return ()=>stops.forEach(stop=>stop());
}
module.exports={observeVisibility,imageSize,boundedCache,deferredWork,isContentMutationOnly,installLazyImage,hydratePreviewImages};
