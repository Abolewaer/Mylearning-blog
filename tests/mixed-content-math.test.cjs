const test=require('node:test'),assert=require('node:assert/strict');
const {createMarkdown}=require('../lib/markdown.cjs');
const {blockPattern,inlinePattern,findTypedFormula}=require('../lib/math-formats.cjs');
const slash=String.fromCharCode(92),nl=String.fromCharCode(10);
const eq=tex=>slash+'['+tex+slash+']';
const image='![说明](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=)';
test('adjacent equations and pictures cannot be swallowed into a later math block',()=>{
  const matrix='X='+slash+'begin{bmatrix}1&0'+slash+slash+'0&2'+slash+slash+'1&1'+slash+'end{bmatrix}';
  const mixed=eq('x_i=[1,2]')+eq(matrix)+eq('X'+slash+'in'+slash+'mathbb R^{3'+slash+'times2}')+image;
  const source=mixed+nl+nl+'中间文字'+nl+nl+eq('Z=AX');
  assert.equal(blockPattern.exec(source),null);
  const first=inlinePattern.exec(source);assert.equal(first[0],eq('x_i=[1,2]'));
  assert.equal(findTypedFormula(source).end,first[0].length);
  const html=createMarkdown().render(source);
  assert.equal((html.match(/class="katex"/g)||[]).length,4);
  assert.equal((html.match(/<img /g)||[]).length,1);
  assert.match(html,/<p>中间文字<\/p>/);assert.doesNotMatch(html,/katex-error/);
  const formulas=[...html.matchAll(/<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/g)];
  assert.ok(formulas.every(m=>!m[1].includes('data:image')&&!m[1].includes('中间文字')));
});
test('display equations preserve trailing prose, inline math and images on the same line',()=>{
  const source=eq('Z=AX')+'其中 '+slash+'(n'+slash+') 是长度。'+eq('x=1')+image;
  const html=createMarkdown().render(source);
  assert.equal((html.match(/class="katex"/g)||[]).length,3);
  assert.equal((html.match(/<img /g)||[]).length,1);
  assert.match(html,/其中/);assert.match(html,/是长度/);
  assert.equal(blockPattern.exec(eq('x=1')+eq('y=2')),null);
  assert.equal(blockPattern.exec(eq('x=1')+'文字'+eq('y=2')),null);
});
test('an incomplete formula cannot consume a following paragraph or embedded image',()=>{
  for(const source of [slash+'[x=1'+nl+nl+image+nl+nl+eq('y=2'),slash+'[x=1'+image+eq('y=2')]) {
    assert.equal(blockPattern.exec(source),null);
    const html=createMarkdown().render(source);
    assert.equal((html.match(/<img /g)||[]).length,1);
    assert.equal((html.match(/class="katex"/g)||[]).length,1);
    assert.doesNotMatch(html,/katex-error/);
  }
});

test('legacy malformed dollar blocks cannot turn embedded pictures into formula source',()=>{
  for(const delimiter of ['$$','$']) {
    const source=delimiter+'x=1'+image+'y=2'+delimiter+' 后文 '+eq('z=3');
    const html=createMarkdown().render(source);
    assert.equal((html.match(/<img /g)||[]).length,1);
    assert.equal((html.match(/class="katex"/g)||[]).length,1);
    assert.match(html,/后文/);assert.doesNotMatch(html,/katex-error/);
  }
});
