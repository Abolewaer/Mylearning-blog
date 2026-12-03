const test=require('node:test'),assert=require('node:assert/strict');
const {wrapImageComponent}=require('../lib/editor-images.cjs');
test('compact body pictures preserve the upstream image parser, source and metadata',()=>{
 const base={id:'image',pattern:/image/,fromBlock:m=>({image:m[1],alt:m[2],title:m[3]}),toBlock:d=>JSON.stringify(d),toPreview:(d,asset)=>asset(d.image)};
 const wrapped=wrapImageComponent(base),match=['','data:image/png;base64,abc','说明','标题'];
 const data=wrapped.fromBlock(match);
 assert.equal(wrapped.pattern,base.pattern);assert.equal(wrapped.fields.length,1);
 assert.deepEqual(JSON.parse(wrapped.toBlock(data)),base.fromBlock(match));
 assert.equal(wrapped.toPreview(data,url=>url),match[1]);
});
