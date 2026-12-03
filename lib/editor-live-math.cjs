const {findTypedFormula}=require('./math-formats.cjs');
const enhanced=new WeakSet();
function enhanceEditor(editor,{Editor,Transforms,Text,ReactEditor}) {
  if(enhanced.has(editor))return;
  enhanced.add(editor);
  const normalize=editor.normalizeNode;
  editor.normalizeNode=entry=>{
    const [node,path]=entry;
    if(Text.isText(node) && !node.code && !ReactEditor.isComposing(editor)) {
      const excluded=Editor.above(editor,{at:path,match:n=>['shortcode','inline-shortcode','code-block'].includes(n.type)});
      const formula=!excluded && findTypedFormula(node.text);
      if(formula) {
        const range={anchor:{path,offset:formula.start},focus:{path,offset:formula.end}};
        const element={type:'inline-shortcode',data:{id:'latex-inline',shortcode:'latex-inline',shortcodeData:formula.data,isVoid:true},children:[{text:''}]};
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
