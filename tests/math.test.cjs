const test = require('node:test');
const assert = require('node:assert/strict');
const { createMarkdown } = require('../lib/markdown.cjs');
const md = createMarkdown();
test('inline subscripts and display attention render before Markdown escaping', () => {
  const html = md.render(String.raw`行内 $x_i$。

$$
\operatorname{softmax}\left(\frac{QK^\top}{\sqrt{d_k}}\right)V\tag{1}
$$`);
  assert.match(html, /class="katex"/);
  assert.match(html, /katex-display/);
  assert.doesNotMatch(html, /katex-error/);
});
test('pasted parenthesized TeX renders, including escaped underscore', () => {
  for (const tex of [String.raw`(\varepsilon_t)`, String.raw`(\varepsilon\_t)`, String.raw`\(\varepsilon_t\)`]) {
    const html = md.render('噪声项 ' + tex + '。');
    assert.match(html, /class="katex"/);
    assert.doesNotMatch(html, /katex-error/);
    assert.match(html, /<msub>/);
  }
  assert.doesNotMatch(md.render('普通括号 (example) 和函数 (x + 1)。'), /class="katex"/);
  assert.doesNotMatch(md.render('`(\\varepsilon_t)`'), /class="katex"/);
});
test('matrix rows, aligned derivation and cases survive unchanged', () => {
  for (const tex of [String.raw`\begin{bmatrix}a&b\\c&d\end{bmatrix}`,
    String.raw`\begin{aligned}x&=y\\y&=z\end{aligned}`,
    String.raw`\begin{cases}x&x>0\\0&x\leq0\end{cases}`]) {
    const html = md.render('$$\n'+tex+'\n$$');
    assert.match(html, /katex-display/);
    assert.doesNotMatch(html, /katex-error/);
  }
});
test('code and escaped currency remain literal; duplicate heading ids are unique', () => {
  const html = md.render('`$x_i$`\n\n```latex\n$$x$$\n```\n\n\\$5\n\n## 标题\n\n## 标题');
  assert.doesNotMatch(html, /class="katex"/);
  assert.match(html, /\$5/);
  assert.match(html, /id="标题-1"/);
});
test('invalid TeX is visible and cannot become trusted HTML', () => {
  assert.match(md.render('$$\n\\notacommand{x}\n$$'), /color:/);
  assert.doesNotMatch(md.render('$$\n\\href{javascript:alert(1)}{x}\n$$'), /href="javascript:/);
});


test('all formula delimiters normalize escaped subscripts, including doubled bracket escapes',()=>{
  const {bracketPairs,normalizeTex,blockPattern,inlinePattern,readFormula,writeFormula}=require('../lib/math-formats.cjs');
  const slash=String.fromCharCode(92),nl=String.fromCharCode(10);
  const pairs=[{open:'$$',close:'$$',display:true},{open:'$',close:'$',display:false},...bracketPairs];
  for(const pair of pairs){
    const tex='h_t=f(x_t,h'+slash+'_{t-1})',source=pair.open+tex+pair.close;
    const html=md.render(source);
    assert.match(html,/class="katex"/);assert.doesNotMatch(html,/katex-error/);
    assert.equal((html.match(/<msub>/g)||[]).length,3);
    const match=inlinePattern.exec(source);assert.equal(match[0],source);
    assert.equal(readFormula(source).tex,'h_t=f(x_t,h_{t-1})');
    assert.equal(writeFormula(readFormula(source)),pair.open+'h_t=f(x_t,h_{t-1})'+pair.close);
    if(pair.display)assert.equal(blockPattern.exec(source+nl+nl+'文字')[0],source);
    assert.doesNotMatch(md.render('`'+source+'`'),/class="katex"/);
  }
  assert.equal(normalizeTex(slash+'text{file'+slash+'_name}+h'+slash+'_{t-1}'),slash+'text{file'+slash+'_name}+h_{t-1}');
  assert.equal(blockPattern.exec('前面的文字'+nl+nl+'$$x$$'),null);
});

test('live typing waits for complete delimiters and leaves unfinished text intact',()=>{
  const {findTypedFormula,bracketPairs}=require('../lib/math-formats.cjs');
  for(const p of [{open:'$$',close:'$$'},{open:'$',close:'$'},...bracketPairs]) {
    const source=p.open+'h_t=f(x_t,h_{t-1})'+p.close;
    assert.equal(findTypedFormula(source.slice(0,-1)),null);
    const found=findTypedFormula('前文 '+source+' 后文');
    assert.equal(found.start,3);assert.equal(found.end,3+source.length);
    assert.equal(found.data.tex,'h_t=f(x_t,h_{t-1})');
  }
  assert.equal(findTypedFormula(String.raw`\$20`),null);
  assert.equal(findTypedFormula('$$'),null);
});

test('the pinned editor build exposes the native math extension exactly once',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const {patchEditor}=require('../tools/patch-editor.cjs');
  const vendor=fs.readFileSync(require.resolve('../source/admin/vendor/decap-cms.js'),'utf8');
  const patched=patchEditor(vendor);
  assert.equal((patched.match(/window\.notebookEnhanceEditor/g)||[]).length,1);
  assert.equal(patchEditor(patched),patched);
  assert.throws(()=>patchEditor('unexpected upstream version'),/integration changed/);
  new vm.Script(patched);
});

test('independent backslash-wrapped equations keep internal TeX commands intact',()=>{
  const {readFormula,findTypedFormula,barePattern}=require('../lib/math-formats.cjs');
  const slash=String.fromCharCode(92),nl=String.fromCharCode(10);
  const tex='h_t=f'+slash+'_'+slash+'theta(x_t,h'+slash+'_{t-1})';
  for(const source of [slash+tex+slash,slash+nl+tex+nl+slash]) {
    assert.equal(readFormula(source).tex,'h_t=f_'+slash+'theta(x_t,h_{t-1})');
    assert.equal(barePattern.exec(source)[0],source);
    const html=md.render(source);assert.match(html,/class="katex"/);assert.doesNotMatch(html,/katex-error/);
    assert.equal(findTypedFormula(source),null);
    assert.ok(findTypedFormula(source,{bare:true}));
    assert.doesNotMatch(md.render('`'+source.replaceAll(nl,' ')+'`'),/class="katex"/);
  }
  assert.equal(barePattern.exec('C:'+slash+'Users'+slash+'admin'),null);
  assert.equal(barePattern.exec(slash+'普通文字'+slash),null);
});

test('pasting a three-line backslash formula uses a native formula fragment, not separate paragraphs',()=>{
  const {enhanceEditor}=require('../lib/editor-live-math.cjs');
  const slash=String.fromCharCode(92),nl=String.fromCharCode(10);
  const source=slash+nl+'h_t=f'+slash+'_'+slash+'theta(x_t,h'+slash+'_{t-1})'+nl+slash;
  let fragment,forwarded;
  const editor={insertData:data=>{forwarded=data;},insertBreak(){},normalizeNode(){}};
  enhanceEditor(editor,{Editor:{},Text:{},ReactEditor:{},Transforms:{insertFragment:(editor,value)=>{fragment=value;}}});
  editor.insertData({getData:type=>type==='text/plain'?source:'<p>rich clipboard</p>'});
  assert.equal(fragment.length,1);
  assert.equal(fragment[0].children[0].data.shortcodeData.tex,'h_t=f_'+slash+'theta(x_t,h_{t-1})');
  assert.equal(fragment[0].children[0].data.shortcodeData.display,true);
  const ordinary={getData:()=> 'ordinary text'};editor.insertData(ordinary);assert.equal(forwarded,ordinary);
  editor.selection={};fragment=null;
  const codeEditor={selection:{},insertData:data=>{forwarded=data;},insertBreak(){},normalizeNode(){}};
  enhanceEditor(codeEditor,{Editor:{nodes:()=>[[{code:true},[0]]]},Text:{},ReactEditor:{},Transforms:{insertFragment:()=>{throw Error('Code must stay literal');}}});
  codeEditor.insertData({getData:()=>source});
  assert.equal(fragment,null);
});
