/* Pure conversion engine: browser and Node compatible. */
(function(root){
'use strict';
const protectedWords=new Set('a an and are as at be been being but by can could did do does for from had has have he her here hers him his i if in into is it its me my no not of on or our out over she so than that the their them then there these they this to too under up us was we were what when where which who will with you your'.split(' '));
const wordCharacter=/[\p{L}\p{N}_]/u;
const normalize=value=>String(value).toLowerCase().replace(/\s+/gu,' ').trim();
const compact=value=>normalize(value).replace(/[^a-z0-9]/g,'');
function intentionalAbbreviation(value){
 const letters=value.replace(/[^a-zA-Z]/g,'');
 if(letters&&letters===letters.toUpperCase())return true;
 if(/[&/().0-9-]/.test(value))return true;
 return !protectedWords.has(normalize(value))&&!/^[a-z]$/.test(value);
}
function createEngine(pairs){
 const indexes={};
 for(const mode of ['abbreviate','expand']){
  const groups=new Map();
  for(const [full,abbreviation] of pairs){
   const source=mode==='expand'?abbreviation:full;
   const replacement=mode==='expand'?full:abbreviation;
   const key=normalize(source);
   if(!groups.has(key))groups.set(key,new Map());
   groups.get(key).set(normalize(replacement),replacement);
  }
  const trie=new Map();
  for(const [source,values] of groups){
   let node=trie;
   for(const character of source){
    if(!node.has(character))node.set(character,new Map());
    node=node.get(character);
   }
   node.options=[...values.values()];
  }
  indexes[mode]=trie;
 }
 const searchable=pairs.map(([full,abbreviation])=>({full,abbreviation,f:normalize(full),a:normalize(abbreviation),fc:compact(full),ac:compact(abbreviation)}));
 function convert(input,mode){
  if(!indexes[mode])throw new Error('Unknown conversion mode');
  const segments=[];
  let plainStart=0,position=0;
  while(position<input.length){
   if(position>0&&wordCharacter.test(input[position-1])){position++;continue;}
   let node=indexes[mode],cursor=position,best;
   while(cursor<input.length){
    let character=input[cursor].toLowerCase(),end=cursor+1;
    if(/\s/u.test(character)){character=' ';while(end<input.length&&/\s/u.test(input[end]))end++;}
    node=node.get(character);if(!node)break;
    cursor=end;
    if(node.options&&(cursor===input.length||!wordCharacter.test(input[cursor]))){
     const original=input.slice(position,cursor);
     if(mode!=='expand'||intentionalAbbreviation(original))best={end:cursor,original,options:node.options};
    }
   }
   if(!best){position++;continue;}
   if(position>plainStart)segments.push({text:input.slice(plainStart,position),matched:false});
   const options=best.options.slice(),ambiguous=options.length>1;
   segments.push({original:best.original,text:ambiguous?best.original:options[0],options,matched:true,ambiguous,resolved:!ambiguous});
   position=best.end;plainStart=position;
  }
  if(plainStart<input.length)segments.push({text:input.slice(plainStart),matched:false});
  return {segments,...summarize(segments)};
 }
 function search(query,limit=60){
  const q=normalize(query),c=compact(query);
  if(!q)return {rows:[],total:0};
  const ranked=[];
  for(const row of searchable){
   const scores=[row.a===q,row.f===q,c&&row.ac===c,c&&row.fc===c,row.a.startsWith(q),row.f.startsWith(q),c&&row.ac.startsWith(c),c&&row.fc.startsWith(c),row.a.includes(q),row.f.includes(q),c&&row.ac.includes(c),c&&row.fc.includes(c)];
   const score=scores.findIndex(Boolean);if(score>=0)ranked.push({...row,score});
  }
  ranked.sort((a,b)=>a.score-b.score||a.abbreviation.localeCompare(b.abbreviation)||a.full.localeCompare(b.full));
  return {rows:ranked.slice(0,limit),total:ranked.length};
 }
 return {convert,search,entryCount:pairs.length};
}
function summarize(segments){return {output:segments.map(s=>s.text).join(''),changes:segments.filter(s=>s.matched&&s.text!==s.original).length,pending:segments.filter(s=>s.ambiguous&&!s.resolved).length,matches:segments.filter(s=>s.matched).length};}
function choose(segments,index,choice){
 const segment=segments[index];
 if(!segment||!segment.ambiguous)throw new Error('No ambiguous term at this position');
 if(choice!=='keep'&&(!Number.isInteger(choice)||choice<0||choice>=segment.options.length))throw new Error('Invalid choice');
 segment.text=choice==='keep'?segment.original:segment.options[choice];segment.resolved=true;
 return summarize(segments);
}
const api={createEngine,summarize,choose};
if(typeof module==='object'&&module.exports)module.exports=api;else root.MilConverter=api;
})(typeof globalThis!=='undefined'?globalThis:this);
