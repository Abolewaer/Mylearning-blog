function wrapImageComponent(base) {
  return {...base,label:'图片',fields:[{name:'picture',label:'图片',widget:'notebook-picture',default:{}}],
    fromBlock:match=>({picture:base.fromBlock(match)}),
    toBlock:data=>base.toBlock(data.picture||{}),
    toPreview:(data,getAsset)=>base.toPreview(data.picture||{},getAsset)};
}
function editPicture(value) {
  return new Promise(resolve=>{
    const previous=document.activeElement;
    const dialog=document.createElement('dialog');dialog.className='notebook-picture-dialog';
    dialog.innerHTML='<form method="dialog"><h2>图片设置</h2><div class="notebook-picture-preview"></div><label>替换图片<input type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label><label>或使用图片地址<input name="url" type="url" placeholder="https://…"></label><label>图片说明<input name="alt"></label><label>悬停标题<input name="title"></label><p role="status"></p><footer><button value="cancel">取消</button><button value="confirm">确认</button></footer></form>';
    const form=dialog.querySelector('form'),file=form.querySelector('[type=file]'),url=form.elements.url,alt=form.elements.alt,title=form.elements.title,status=form.querySelector('[role=status]'),preview=form.querySelector('.notebook-picture-preview');
    let source=value.image||'',busy=false;
    alt.value=value.alt||'';title.value=value.title||'';
    url.value=source.startsWith('data:')?'':source;
    url.placeholder=source.startsWith('data:')?'已内嵌在笔记中，填写新地址可替换':'https://…';
    const draw=()=>{preview.replaceChildren();if(source){const img=document.createElement('img');img.src=source;img.alt=alt.value;preview.append(img);}};
    draw();url.addEventListener('input',()=>{source=url.value.trim();draw();});
    file.addEventListener('change',async()=>{
      const selected=file.files[0];if(!selected)return;
      if(!['image/png','image/jpeg','image/webp','image/gif'].includes(selected.type)||selected.size>10*1024*1024){status.textContent='请选择 10MB 以内的 PNG、JPEG、WebP 或 GIF。';return;}
      busy=true;status.textContent='正在处理图片…';
      try {source=await window.prepareNotebookImage(selected);url.value='';draw();status.textContent='图片会内嵌在当前笔记中。';}
      catch {status.textContent='读取图片失败，请重新选择。';}
      finally {busy=false;}
    });
    form.addEventListener('submit',event=>{if(busy&&event.submitter?.value==='confirm')event.preventDefault();});
    dialog.addEventListener('close',()=>{const result=dialog.returnValue==='confirm'?{image:source,alt:alt.value,title:title.value}:null;dialog.remove();previous?.focus();resolve(result);},{once:true});
    document.body.append(dialog);dialog.showModal();alt.focus();
  });
}
function installImages(CMS) {
  const base=CMS.getEditorComponents().get('image');
  const Control=window.createClass({
    shouldComponentUpdate(next){return next.value!==this.props.value||next.getAsset!==this.props.getAsset;},
    render(){
    const value=this.props.value?.toJS?this.props.value.toJS():this.props.value||{};
    const src=value.image;
    return window.h('button',{type:'button',className:'notebook-picture',title:'点击修改图片设置','aria-label':value.image?'编辑正文图片':'添加正文图片',
      ref:el=>el?.closest('[data-slate-void="true"]')?.classList.add('notebook-image-block'),
      onClick:async()=>{const data=await editPicture(value);if(data)this.props.onChange(data);}},
      value.image?window.h(window.NotebookLazyImage||'img',{src,resolveSource:this.props.getAsset,alt:value.alt||'',title:value.title||''}):'＋ 添加图片');
  }});
  CMS.registerWidget('notebook-picture',Control);
  CMS.registerEditorComponent(wrapImageComponent(base));
}
module.exports={wrapImageComponent,installImages};
