const MarkdownIt = require('markdown-it');
const texmath = require('markdown-it-texmath');
const katex = require('katex');
const {normalizeTex,bracketPairs,blockPattern,readFormula,isFormulaBody}=require('./math-formats.cjs');

function createMarkdown() {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: false });
  md.use(texmath, { engine: {renderToString:(tex,options)=>katex.renderToString(normalizeTex(tex),options)}, delimiters: ['dollars'],
    katexOptions: { trust: false, strict: 'warn', throwOnError: false, maxExpand: 1000 } });
  // A malformed dollar formula must also leave Markdown pictures as pictures.
  for(const rule of texmath.rules.dollars.inline) {
    const parse=texmath.inline(rule);
    md.inline.ruler.at(rule.name,(state,silent)=>{
      if(!state.src.startsWith(rule.tag,state.pos))return false;
      rule.rex.lastIndex=state.pos;
      const match=rule.rex.exec(state.src);
      if(!match||!isFormulaBody(match[1],{open:rule.tag,close:rule.tag}))return false;
      return parse(state,silent);
    });
  }
  // The upstream block parser discards everything after a closing delimiter
  // on the same line. Mixed text/images must go through the inline parser.
  md.block.ruler.disable(['math_block','math_block_eqno']);
  md.block.ruler.before('fence','notebook_math_block',(state,start,end,silent)=>{
    if(state.sCount[start]-state.blkIndent>=4)return false;
    const first=state.src.slice(state.bMarks[start]+state.tShift[start],state.eMarks[start]);
    if(!first.startsWith('$$')&&!first.startsWith(String.fromCharCode(92)))return false;
    let stop=start+1;
    while(stop<end&&!state.isEmpty(stop))stop++;
    const source=state.getLines(start,stop,state.blkIndent,false);
    const match=blockPattern.exec(source);
    if(!match)return false;
    if(!silent){const token=state.push('notebook_math','math',0);token.content=readFormula(match[0]).tex;token.meta={display:true};token.block=true;}
    state.line=start+match[0].split(String.fromCharCode(10)).length;return true;
  });
  md.block.ruler.before('html_block','notebook_alignment',(state,start,end,silent)=>{
    const line=state.src.slice(state.bMarks[start]+state.tShift[start],state.eMarks[start]).trim();
    if(line!=='<!-- notebook-align:center -->')return false;
    if(!silent){const token=state.push('notebook_alignment','',0);token.hidden=true;token.block=true;token.map=[start,start+1];}
    state.line=start+1;return true;
  });
  md.core.ruler.after('block','notebook_alignment',state=>{
    for(let i=0;i<state.tokens.length;i++)if(state.tokens[i].type==='notebook_alignment') {
      const next=state.tokens[i+1];
      if(next&&['paragraph_open','heading_open'].includes(next.type))next.attrSet('style','text-align:center');
    }
  });
  md.renderer.rules.notebook_alignment=()=>'';
  md.inline.ruler.before('escape','notebook_brackets',(state,silent)=>{
    const pair=bracketPairs.find(p=>state.src.startsWith(p.open,state.pos));
    if(!pair)return false;
    const end=state.src.indexOf(pair.close,state.pos+pair.open.length);
    if(end<0)return false;
    const tex=state.src.slice(state.pos+pair.open.length,end);
    if(!isFormulaBody(tex,pair) || (!pair.display && tex.includes(String.fromCharCode(10))))return false;
    if(!silent){const token=state.push('notebook_math','math',0);token.content=tex;token.meta={display:pair.display};}
    state.pos=end+pair.close.length;return true;
  });
  md.renderer.rules.notebook_math=(tokens,i)=>katex.renderToString(normalizeTex(tokens[i].content),{displayMode:tokens[i].meta.display,throwOnError:false,trust:false,maxExpand:1000});
  // Accept pasted TeX such as (\varepsilon_t), while leaving ordinary prose
  // parentheses alone. Standard $...$ and \(...\) remain available.
  md.core.ruler.after('text_join', 'parenthesized_tex', state => {
    const pattern = /\((\\[a-zA-Z]+[^()\r\n]{0,999})\)/g;
    for (const block of state.tokens) {
      if (!block.children) continue;
      block.children = block.children.flatMap(token => {
        if (token.type !== 'text') return [token];
        const parts = [];
        let cursor = 0, match;
        pattern.lastIndex = 0;
        while ((match = pattern.exec(token.content))) {
          if (match.index > cursor) {
            const text = new state.Token('text', '', 0);
            text.content = token.content.slice(cursor, match.index);
            parts.push(text);
          }
          const math = new state.Token('math_inline', 'math', 0);
          math.content = match[1].replace(/\\_/g, '_');
          math.markup = '()';
          parts.push(math);
          cursor = pattern.lastIndex;
        }
        if (!parts.length) return [token];
        if (cursor < token.content.length) {
          const text = new state.Token('text', '', 0);
          text.content = token.content.slice(cursor);
          parts.push(text);
        }
        return parts;
      });
    }
  });
  md.core.ruler.push('heading_ids', state => {
    const seen = new Map();
    state.tokens.forEach((token, i) => {
      if (token.type !== 'heading_open') return;
      const base = state.tokens[i + 1].content.trim().replace(/\s+/g, '-');
      const count = seen.get(base) || 0;
      seen.set(base, count + 1);
      token.attrSet('id', base + (count ? '-' + count : ''));
    });
  });
  return md;
}
module.exports = { createMarkdown, katex };
