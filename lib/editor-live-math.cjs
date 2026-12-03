const {findTypedFormula,barePattern,readFormula}=require('./math-formats.cjs');
const formulaElement=data=>({type:'inline-shortcode',data:{id:'latex-inline',shortcode:'latex-inline',shortcodeData:data,isVoid:true},children:[{text:''}]});
const enhanced=new WeakSet();
function enhanceEditor(editor,{Editor,Transforms,Text,ReactEditor}) {
  if(enhanced.has(editor))return;
  enhanced.add(editor);
  let bare=false;
  const insertData=editor.insertData,insertBreak=editor.insertBreak;
  editor.insertData=data=>{
    const source=data.getData('text/plain').trim(),wrapped=barePattern.exec(source);
    const inCode=editor.selection&&[...Editor.nodes(editor,{at:editor.selection,match:n=>n.code||n.data?.shortcode==='code-block'})].length>0;
    if(!inCode&&wrapped&&wrapped[0].length===source.length) {
      return Transforms.insertFragment(editor,[{type:'paragraph',children:[formulaElement(readFormula(source))]}]);
    }
    bare=true;try{return insertData(data);}finally{bare=false;}
  };
  editor.insertBreak=()=>{bare=true;try{Editor.normalize(editor,{force:true});return insertBreak();}finally{bare=false;}};
  const normalize=editor.normalizeNode;
  editor.normalizeNode=entry=>{
    const [node,path]=entry;
    if(Text.isText(node) && !node.code && !ReactEditor.isComposing(editor)) {
      const excluded=Editor.above(editor,{at:path,match:n=>['shortcode','inline-shortcode','code-block'].includes(n.type)});
      const formula=!excluded && findTypedFormula(node.text,{bare});
      if(formula) {
        const range={anchor:{path,offset:formula.start},focus:{path,offset:formula.end}};
        const element=formulaElement(formula.data);
        Editor.withoutNormalizing(editor,()=>{
          Transforms.delete(editor,{at:range});
          Transforms.insertNodes(editor,element,{at:{path,offset:formula.start}});
        });
        return;
      }
    }
    normalize(entry);
  };
}
module.exports={enhanceEditor};
