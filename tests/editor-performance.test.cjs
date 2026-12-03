const test=require('node:test'),assert=require('node:assert/strict');
const {observeVisibility,imageSize,boundedCache,deferredWork,isContentMutationOnly}=require('../lib/editor-performance.cjs');
test('image activation waits until near the viewport and disconnects after one activation',()=>{
 let callback,disconnects=0,activations=0,options,observed;
 class Observer{constructor(cb,opt){callback=cb;options=opt;}observe(element){observed=element;}disconnect(){disconnects++;}}
 const element={},stop=observeVisibility(element,()=>activations++,Observer);
 assert.equal(activations,0);assert.equal(observed,element);assert.equal(options.rootMargin,'600px 0px');
 callback([{isIntersecting:false}]);assert.equal(activations,0);
 callback([{isIntersecting:true}]);callback([{isIntersecting:true}]);assert.equal(activations,1);assert.equal(disconnects,1);
 stop();assert.equal(disconnects,2);
 let fallback=0;observeVisibility({},()=>fallback++,null);assert.equal(fallback,1);
});
test('intrinsic PNG dimensions reserve the image space without decoding its pixels',()=>{
 const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=';
 assert.deepEqual(imageSize(image),{width:1,height:1});assert.equal(imageSize('https://example.com/a.png'),null);assert.equal(imageSize('data:image/png;base64,invalid'),null);
});
test('repeated formula renders reuse the same output and cache memory is bounded',()=>{
 let renders=0;const render=boundedCache((tex,display)=>{renders++;return tex+display;},{maxEntries:2,maxBytes:1000});
 assert.equal(render('x',true),'xtrue');render('x',true);assert.equal(renders,1);
 render('y',true);render('z',true);render('x',true);assert.equal(renders,4);
 render('x',false);assert.equal(renders,5);
 const huge=boundedCache(()=>{renders++;return 'a'.repeat(100);},{maxBytes:10});huge('a',true);huge('a',true);assert.equal(renders,7);
});
test('continuous edits coalesce preview work while cancellation prevents stale work',()=>{
 let id=0;const pending=new Map(),values=[];
 const work=deferredWork(value=>values.push(value),{set:cb=>{pending.set(++id,cb);return id;},clear:key=>pending.delete(key)});
 for(let i=0;i<20;i++)work.schedule(i);
 assert.equal(pending.size,1);[...pending.values()][0]();assert.deepEqual(values,[19]);pending.clear();
 work.schedule('stale');work.cancel();assert.equal(pending.size,0);
});
test('typing-only mutations skip outer UI scans while toolbar and route changes remain observable',()=>{
 const text={nodeType:1,closest:()=>({})},toolbar={nodeType:1,closest:()=>null};
 assert.equal(isContentMutationOnly([{target:text}]),true);
 assert.equal(isContentMutationOnly([{target:text},{target:toolbar}]),false);
 assert.equal(isContentMutationOnly([{target:toolbar}]),false);
});

test('lossless WebP sizes are reserved without bitmap decoding',()=>{
 const bytes=Buffer.alloc(30);bytes.write('VP8L',12);bytes[20]=47;
 bytes.writeUInt32LE((639)|((479)<<14),21);
 assert.deepEqual(imageSize('data:image/webp;base64,'+bytes.toString('base64')),{width:640,height:480});
});
