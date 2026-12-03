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
const blockPattern=new RegExp('^(?:'+pairs.filter(p=>p.display).map(p=>escape(p.open)+'('+any+'+?)'+escape(p.close)).join('|')+')(?='+String.fromCharCode(10)+'|$)');
const inlinePattern=new RegExp(pairs.map(p=>escape(p.open)+'('+inlineBody+'+?)'+escape(p.close)).join('|'));
function readFormula(source) {
  const value=source.trim(),p=pairs.find(p=>value.startsWith(p.open)&&value.endsWith(p.close));
  return p?{tex:normalizeTex(value.slice(p.open.length,-p.close.length).trim()),...p}:{tex:normalizeTex(value),display:true,open:'$$',close:'$$'};
}
function writeFormula(data) {return (data.open||'$$')+normalizeTex(data.tex||'')+(data.close||'$$');}
module.exports={normalizeTex,bracketPairs,blockPattern,inlinePattern,readFormula,writeFormula};
