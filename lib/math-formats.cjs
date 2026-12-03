const slash=String.fromCharCode(92);
function normalizeTex(value='') {
  let result='',i=0;
  while(i<value.length) {
    const command=['text','texttt','textrm','textsf','textnormal'].find(name=>value.startsWith(slash+name+'{',i));
    if(command) {
      let end=i+command.length+2,depth=1;
      while(end<value.length&&depth){if(value[end]===slash){end+=2;continue;}if(value[end]==='{')depth++;if(value[end]==='}')depth--;end++;}
      result+=value.slice(i,end);i=end;continue;
    }
    if(value.startsWith(slash+'_',i)){result+='_';i+=2;}else result+=value[i++];
  }
  return result;
}
const bracketPairs=[2,1].flatMap(n=>[
  {open:slash.repeat(n)+'(',close:slash.repeat(n)+')',display:false},
  {open:slash.repeat(n)+'[',close:slash.repeat(n)+']',display:true}
]);
const pairs=[{open:'$$',close:'$$',display:true},{open:'$',close:'$',display:false},...bracketPairs];
const escape=s=>[...s].map(c=>'$[]()'.includes(c)||c===slash?slash+c:c).join('');
const any='['+slash+'s'+slash+'S]';
const inlineBody='[^'+String.fromCharCode(13,10)+']';
// Stop at the FIRST terminator. Never backtrack across an earlier formula,
// a paragraph boundary or a Markdown image to find a later closing delimiter.
const formulaBody=(p,chars=any)=>'(?:(?!'+escape(p.close)+'|'+escape(p.open)+'|'+String.fromCharCode(10)+'[ \t]*'+String.fromCharCode(10)+'|!'+escape('[')+')'+chars+')+?';
const standardBlockPattern=new RegExp('^(?:'+pairs.filter(p=>p.display).map(p=>escape(p.open)+'('+formulaBody(p)+')'+escape(p.close)).join('|')+')[ \t]*(?='+String.fromCharCode(10)+'|$)');
// A lone backslash pair is accepted only around an independent equation line.
const barePattern=new RegExp('^[ \t]*'+escape(slash)+'[ \t]*(?:\r?\n)?([A-Za-z](?:(?!!\\[)[^\r\n])*?=(?:(?!!\\[)[^\r\n])+?)(?:\r?\n)?[ \t]*'+escape(slash)+'[ \t]*(?=\r?\n|$)');
const blockPattern=new RegExp('(?:'+standardBlockPattern.source+'|'+barePattern.source+')');
const inlinePattern=new RegExp(pairs.map(p=>escape(p.open)+'('+formulaBody(p,p.display?any:inlineBody)+')'+escape(p.close)).join('|'));
function isFormulaBody(body,pair) {
  return !!body.trim()&&!body.includes(pair.open)&&!body.includes(pair.close)&&!body.includes('![')&&!/(?:\r?\n)[ \t]*(?:\r?\n)/.test(body);
}
function readFormula(source) {
  const value=source.trim(),p=pairs.find(p=>value.startsWith(p.open)&&value.endsWith(p.close));
  const bare=!p&&barePattern.exec(value);
  if(bare&&bare[0].length===value.length)return {tex:normalizeTex(bare[1].trim()),display:true,open:'$$',close:'$$'};
  return p?{tex:normalizeTex(value.slice(p.open.length,-p.close.length).trim()),...p}:{tex:normalizeTex(value),display:true,open:'$$',close:'$$'};
}
function writeFormula(data) {return (data.open||'$$')+normalizeTex(data.tex||'')+(data.close||'$$');}
// Match only complete delimiters. In particular, do not turn the first closing
// dollar of $$...$$ into an inline formula while the author is still typing.
function findTypedFormula(text,{bare=false}={}) {
  const wrapped=bare&&barePattern.exec(text);
  if(wrapped)return {start:0,end:wrapped[0].length,data:readFormula(wrapped[0])};
  for(let start=0;start<text.length;start++) {
    const previous=text[start-1];
    const pair=pairs.find(p=>text.startsWith(p.open,start));
    if(!pair || previous===slash || (pair.open[0]==='$' && previous==='$'))continue;
    const end=text.indexOf(pair.close,start+pair.open.length);
    if(end<0)continue;
    const body=text.slice(start+pair.open.length,end);
    if(!isFormulaBody(body,pair) || (!pair.display && (body.includes('\n') || body.includes('$'))))continue;
    const stop=end+pair.close.length;
    if(pair.open==='$' && text[stop]==='$')continue;
    return {start,end:stop,data:readFormula(text.slice(start,stop))};
  }
  return null;
}
module.exports={normalizeTex,bracketPairs,blockPattern,inlinePattern,readFormula,writeFormula,findTypedFormula,barePattern,isFormulaBody};
