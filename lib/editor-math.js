const performanceTools=require('./editor-performance.cjs');
window.notebookPerformance=performanceTools;
performanceTools.installLazyImage();
const {enhanceEditor}=require('./editor-live-math.cjs');
const alignment=require('./editor-alignment.cjs');
window.notebookAlignment=alignment;
window.notebookEnhanceEditor=(editor,api)=>{enhanceEditor(editor,api);alignment.bindEditor(editor,api);};
const { createMarkdown, katex } = require('./markdown.cjs');
const {normalizeTex,blockPattern,inlinePattern,readFormula,writeFormula}=require('./math-formats.cjs');
const md = createMarkdown();
// Preview HTML is disabled: notebook text should never execute inside the CMS.
md.set({ html: false });
const renderImage = md.renderer.rules.image;
md.renderer.rules.image = (tokens, index, options, env, self) => {
  const token = tokens[index];
  token.attrSet('data-notebook-src',token.attrGet('src'));
  token.attrs=token.attrs.filter(([name])=>name!=='src');
  token.attrSet('loading','lazy');token.attrSet('decoding','async');
  return renderImage(tokens, index, options, env, self);
};
window.registerNotebookMath = function () {
  const CMS = window.CMS;
  require('./editor-images.cjs').installImages(CMS);
  CMS.registerRemarkPlugin(alignment.remarkAlignment);
  CMS.registerPreviewStyle(new URL('../vendor/katex/katex.min.css', location.href).href);
  const html=performanceTools.boundedCache((tex,display)=>katex.renderToString(normalizeTex(tex||''),{displayMode:display,throwOnError:false,trust:false,maxExpand:1000}));
  function editFormula(data) {
    return new Promise(resolve=>{
      const previous=document.activeElement;
      const dialog=document.createElement('dialog');dialog.className='notebook-formula-dialog';
      dialog.innerHTML='<form method="dialog"><h2>编辑公式</h2><label>LaTeX 公式<textarea aria-label="LaTeX 公式源码" rows="5"></textarea></label><div class="notebook-formula-live"></div><footer><button value="cancel">取消</button><button value="confirm">确认</button></footer></form>';
      const input=dialog.querySelector('textarea'),preview=dialog.querySelector('.notebook-formula-live');
      input.value=data.tex||'';
      const render=()=>{preview.innerHTML=html(input.value,!!data.display);};
      input.addEventListener('input',render);render();
      dialog.addEventListener('close',()=>{const value=dialog.returnValue==='confirm'?{...data,tex:normalizeTex(input.value)}:null;dialog.remove();previous?.focus();resolve(value);},{once:true});
      document.body.append(dialog);dialog.showModal();input.focus();
    });
  }
  const FormulaControl=window.createClass({
    shouldComponentUpdate(next){return next.value!==this.props.value;},
    render(){return window.h('button',{type:'button',className:'notebook-formula',
      title:'点击编辑公式','aria-label':'编辑 LaTeX 公式',
      ref:el=>el?.closest('[data-slate-void="true"]')?.classList.add('notebook-math-block'),
      onClick:async()=>{const result=await editFormula({tex:this.props.value||'',display:true});if(result)this.props.onChange(result.tex);},
      dangerouslySetInnerHTML:{__html:html(this.props.value,true)}});}
  });
  CMS.registerWidget('notebook-formula',FormulaControl);
  CMS.registerEditorComponent({
    id:'latex',label:'LaTeX 公式',
    fields:[{name:'tex',label:'公式',widget:'notebook-formula',default:String.raw`h_t=f(x_t,h_{t-1})`}],
    pattern:blockPattern,fromBlock:match=>readFormula(match[0]),
    toBlock:data=>'$$'+String.fromCharCode(10)+normalizeTex(data.tex||'')+String.fromCharCode(10)+'$$',
    toPreview:data=>html(data.tex,true)
  });
  CMS.registerEditorComponent({
    id:'latex-inline',label:'行内公式',type:'inline',pattern:inlinePattern,
    fromInline:match=>readFormula(match[0]),fromBlock:match=>readFormula(match[0]),
    toInline:writeFormula,toBlock:writeFormula,
    toPreview:data=>window.h('span',{className:'notebook-inline-formula'+(data.display?' notebook-display-formula':''),role:'button',tabIndex:0,title:'点击编辑公式',
      onKeyDown:event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.currentTarget.click();}},
      dangerouslySetInnerHTML:{__html:html(data.tex,!!data.display)}}),
    onEdit:({data})=>editFormula(data)
  });
  const Preview = window.createClass({
    getInitialState(){
      this.previewWork=performanceTools.deferredWork(props=>this.setState({html:this.renderBody(props)}));
      return {html:this.renderBody(this.props)};
    },
    mirror(props){
      const title=props.entry.getIn(['data','title'])||'未命名笔记',body=props.entry.getIn(['data','body'])||'';
      if(window.notebookDraft?.title!==title||window.notebookDraft?.body!==body){window.notebookDraft={title,body};window.dispatchEvent(new Event('notebook-draft-change'));}
    },
    componentDidMount(){this.mirror(this.props);this.hydrate();},
    componentWillReceiveProps(next){
      this.mirror(next);
      if(next.entry.getIn(['data','body'])!==this.props.entry.getIn(['data','body'])||next.getAsset!==this.props.getAsset)this.previewWork.schedule(next);
    },
    componentWillUnmount(){this.previewWork.cancel();this.stopImages?.();},
    componentDidUpdate(previous,state){if(state.html!==this.state.html)this.hydrate();},
    shouldComponentUpdate(next,state){return state.html!==this.state.html||next.entry.getIn(['data','title'])!==this.props.entry.getIn(['data','title']);},
    capture(root){this.previewRoot=root;},
    hydrate(){this.stopImages?.();this.stopImages=performanceTools.hydratePreviewImages(this.previewRoot,this.props.getAsset);},
    renderBody(props){const body=props.entry.getIn(['data','body'])||'';return md.render(body.replace(/^<!--\s*more\s*-->\s*$/m,''));},
    render(){return window.h('article',{className:'notebook-preview',ref:this.capture},
      window.h('h1',{},this.props.entry.getIn(['data','title'])||'未命名笔记'),
      window.h('div',{dangerouslySetInnerHTML:{__html:this.state.html}}));}
  });
  CMS.registerPreviewTemplate('posts', Preview);
  CMS.registerPreviewTemplate('about', Preview);
};
window.addEventListener('hashchange', () => {
  if (!/\/entries\/|\/new(?:$|[/?])/.test(location.hash)) {
    window.notebookDraft = null;
    window.dispatchEvent(new Event('notebook-draft-change'));
  }
});
