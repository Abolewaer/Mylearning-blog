const marker='<!-- notebook-align:center -->';
const supported=n=>n && (n.type==='paragraph'||n.type==='heading'||n.type?.startsWith('heading-'));
function readNode(node,ast) {
  return supported(node)&&ast.data?.notebookAlign==='center'?{...node,align:'center'}:node;
}
function writeNode(ast,node) {
  return ast&&supported(node)&&node.align==='center'?{type:'notebookCentered',children:[ast]}:ast;
}
function consumeMarkers(tree) {
  if(!tree.children)return tree;
  let center=false;
  tree.children=tree.children.filter(node=>{
    if(node.type==='html'&&node.value?.trim()===marker){center=true;return false;}
    if(center&&supported(node))node.data={...node.data,notebookAlign:'center'};
    center=false;consumeMarkers(node);return true;
  });
  return tree;
}
function remarkAlignment() {
  if(this.Compiler?.prototype.visitors) {
    this.Compiler.prototype.visitors.notebookCentered=function(node) {
      return marker+'\n\n'+this.all(node).join('\n\n');
    };
  }
  return consumeMarkers;
}
let current;
function bindEditor(editor,api) {
  current={editor,api};
  if(editor.notebookAlignmentBound)return;
  editor.notebookAlignmentBound=true;
  const onChange=editor.onChange;
  editor.onChange=function(...args){const result=onChange.apply(this,args);window.dispatchEvent(new Event('notebook-alignment-change'));return result;};
}
function selectionNodes() {
  if(!current?.editor.selection)return [];
  const {editor,api}=current;
  return [...api.Editor.nodes(editor,{at:editor.selection,match:supported,mode:'lowest'})];
}
function state() {
  const nodes=selectionNodes();return {enabled:nodes.length>0,centered:nodes.length>0&&nodes.every(([n])=>n.align==='center')};
}
function toggle() {
  if(!state().enabled)return;
  const {editor,api}=current,center=!state().centered;
  api.ReactEditor.focus(editor);
  if(center)api.Transforms.setNodes(editor,{align:'center'},{match:supported,mode:'lowest'});
  else api.Transforms.unsetNodes(editor,'align',{match:supported,mode:'lowest'});
  window.dispatchEvent(new Event('notebook-alignment-change'));
}
module.exports={marker,readNode,writeNode,consumeMarkers,remarkAlignment,bindEditor,state,toggle};
