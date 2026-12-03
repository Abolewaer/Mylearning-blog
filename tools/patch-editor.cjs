// Bridge the pinned Decap 3.16.2 Slate editor to our math extension.
// Keep upstream source intact in Git; fail closed if a vendor update changes the anchor.
const marker = 'window.notebookEnhanceEditor?.(p,{Editor:qG,Transforms:LK,Text:tK,ReactEditor:QJ});';
const anchor = 'h=[G1()];let f=u();';
function patchEditor(source) {
  if (source.includes(marker)) return source;
  if (source.split(anchor).length !== 2) throw Error('Decap editor integration changed; review the math bridge before building.');
  return source.replace(anchor, 'h=[G1()];'+marker+'let f=u();');
}
module.exports={patchEditor};
