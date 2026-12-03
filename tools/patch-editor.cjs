// Bridge the pinned Decap 3.16.2 Slate editor to our math extension.
// Keep upstream source intact in Git; fail closed if a vendor update changes the anchor.
const marker = 'window.notebookEnhanceEditor?.(p,{Editor:qG,Transforms:LK,Text:tK,ReactEditor:QJ});';
const anchor = 'h=[G1()];let f=u();';
function patchEditor(source) {
  if (!source.includes(marker) && source.split(anchor).length !== 2) throw Error('Decap editor integration changed; review the math bridge before building.');
  let result=source.includes(marker)?source:source.replace(anchor,'h=[G1()];'+marker+'let f=u();');
  const patches=[
    ['Rn("img",{src:t,title:n,alt:r,...e.attributes,css:', 'Rn(window.NotebookLazyImage||"img",{src:t,title:n,alt:r,css:'],
    [')),u(e,n||void 0)}function n(e,t)', ')),((n)=>window.notebookAlignment?.readNode(n,e)||n)(u(e,n||void 0))}function n(e,t)'],
    ['return i}({type:"root",children:e});function n(e,t)', 'return window.notebookAlignment?.writeNode(i,n)||i}({type:"root",children:e});function n(e,t)'],
    ...['h0','s0','l0','u0','c0','d0','p0'].map(component=>['Rn('+component+',{...e.attributes,children:e.children})','Rn('+component+',{...e.attributes,style:e.style,children:e.children})']),
    ...['P0','R0','D0','L0','I0','M0'].map(component=>['Rn('+component+',{children:t})','Rn('+component+',{style:o,children:t})'])
  ];
  for(const [before,after] of patches) {
    if(result.includes(after))continue;
    const scope=before.startsWith(')),u(')?'function Z2(':before.startsWith('return i}')?'function T5(':null;
    const start=scope?result.indexOf(scope):0;
    const end=scope?result.indexOf(scope==='function Z2('?'var e5=':'function A5(',start):result.length;
    const section=result.slice(start,end);
    if(start<0||end<0||section.split(before).length!==2)throw Error('Decap alignment integration changed; review the vendor before building.');
    result=result.slice(0,start)+section.replace(before,after)+result.slice(end);
  }
  return result;
}
module.exports={patchEditor};
