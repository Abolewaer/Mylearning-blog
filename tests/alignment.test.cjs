const test=require('node:test'),assert=require('node:assert/strict');
const {createMarkdown}=require('../lib/markdown.cjs');
const {marker,readNode,writeNode,consumeMarkers,remarkAlignment}=require('../lib/editor-alignment.cjs');
test('centering survives the editor AST roundtrip without altering content',()=>{
  const paragraph={type:'paragraph',children:[{type:'text',value:'A **label** $x_i$'}]};
  const tree=consumeMarkers({type:'root',children:[{type:'html',value:marker},paragraph,{type:'paragraph',children:[]}]});
  assert.equal(tree.children.length,2);
  const node=readNode({type:'paragraph',children:[{text:'A label'}]},paragraph);
  assert.equal(node.align,'center');assert.equal(tree.children[1].data,undefined);
  const ast=writeNode(paragraph,node);assert.equal(ast.type,'notebookCentered');assert.equal(ast.children[0],paragraph);
  const compiler={prototype:{visitors:{}}};remarkAlignment.call({Compiler:compiler});
  assert.equal(compiler.prototype.visitors.notebookCentered.call({all:()=>['**内容** $x_i$']},ast),marker+'\n\n**内容** $x_i$');
});
test('published and safe-preview Markdown center only the marked paragraph or heading',()=>{
  for(const html of [true,false]) {
    const md=createMarkdown().set({html});
    const output=md.render(marker+'\n\n## 标题\n\n普通段落\n\n'+marker+'\n\n**加粗** $x_i$\n\n结尾');
    assert.match(output,/<h2[^>]*style="text-align:center"/);
    assert.equal((output.match(/text-align:center/g)||[]).length,2);
    assert.match(output,/<p>普通段落<\/p>/);assert.match(output,/<p>结尾<\/p>/);
    assert.match(output,/class="katex"/);assert.doesNotMatch(output,/notebook-align:center/);
    assert.match(md.render('```html\n'+marker+'\n```'),/notebook-align:center/);
  }
});
