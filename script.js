/* Updated 2026-09-08: split dictionary/engine, accessible review, local document processing. */
'use strict';
(() => {
 const $=id=>document.getElementById(id);
 const engine=MilConverter.createEngine(MIL_DICTIONARY);
 const MAX_TEXT=200000,MAX_FILE=20*1024*1024;
 const state={mode:'abbreviate',segments:[],output:'',pending:0,loading:false};
 const emptyPreview=$('resultPreview').innerHTML;
 const exports=['copyButton','txtButton','wordButton','pdfButton'];
 const libraries=new Map();
 const PDF_ROOT='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/';
 const htmlEscape=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const plural=(count,word)=>`${count.toLocaleString()} ${word}${count===1?'':'s'}`;
 function message(text,type=''){ $('msg').textContent=text;$('msg').className=`message ${type}`; }
 function updateInputStats(){
  const text=$('inputText').value;
  $('inputWordCount').textContent=plural(text.trim()?text.trim().split(/\s+/).length:0,'word');
  $('inputCharCount').textContent=`${text.length.toLocaleString()} / 200,000 characters`;
 }
 function resetOutput(){
  state.segments=[];state.output='';state.pending=0;
  $('resultPreview').innerHTML=emptyPreview;$('resultPreview').classList.add('empty');
  $('reviewPanel').hidden=true;$('reviewList').replaceChildren();
  $('outputStatus').textContent='Ready when you are';$('outputStatus').className='status-tag';
  $('changeCount').textContent='0 changes';$('reviewCount').textContent='No terms to review';
  $('printOutput').replaceChildren();exports.forEach(id=>$(id).disabled=true);
 }
 function renderOutput(){
  const result=MilConverter.summarize(state.segments);
  Object.assign(state,{output:result.output,pending:result.pending});
  const fragment=document.createDocumentFragment();
  state.segments.forEach((segment,index)=>{
   if(!segment.matched){fragment.append(document.createTextNode(segment.text));return;}
   const node=document.createElement(segment.ambiguous?'button':'mark');
   node.textContent=segment.text;
   if(segment.ambiguous){
    node.type='button';node.className=segment.resolved?'ambiguous-word resolved':'ambiguous-word';
    node.setAttribute('aria-label',`Review ${segment.original}: ${segment.text}`);
    node.addEventListener('click',()=>{const select=$(`choice-${index}`);select.scrollIntoView({block:'center'});select.focus({preventScroll:true});});
   }else node.className='changed-word';
   fragment.append(node);
  });
  $('resultPreview').classList.remove('empty');$('resultPreview').replaceChildren(fragment);
  $('changeCount').textContent=plural(result.changes,'change');
  $('reviewCount').textContent=result.pending?`${result.pending} to review`:'No terms to review';
  $('outputStatus').textContent=result.pending?'Review needed':'Converted';
  $('outputStatus').className=`status-tag${result.pending?' warning':''}`;
  $('reviewPending').textContent=result.pending?`${result.pending} remaining`:'All reviewed';
  exports.forEach(id=>$(id).disabled=!state.output.trim());
 }
 function renderReview(){
  const fragment=document.createDocumentFragment();let offset=0;
  const original=state.segments.map(s=>s.matched?s.original:s.text).join('');
  let count=0;
  state.segments.forEach((segment,index)=>{
   const length=segment.matched?segment.original.length:segment.text.length;
   if(segment.ambiguous){
    count++;
    const card=document.createElement('div');card.className='review-item';
    const label=document.createElement('label');label.htmlFor=`choice-${index}`;label.textContent=`${count}. ${segment.original}`;
    const context=document.createElement('p');context.className='review-context';
    context.textContent=`${offset>45?'…':''}${original.slice(Math.max(0,offset-45),Math.min(original.length,offset+length+45))}${offset+length+45<original.length?'…':''}`;
    const select=document.createElement('select');select.id=`choice-${index}`;
    select.add(new Option('Choose a meaning…',''));select.add(new Option(`Keep original: ${segment.original}`,'keep'));
    segment.options.forEach((option,i)=>select.add(new Option(option,String(i))));
    select.addEventListener('change',()=>{
     if(select.value===''){segment.text=segment.original;segment.resolved=false;}
     else MilConverter.choose(state.segments,index,select.value==='keep'?'keep':Number(select.value));
     renderOutput();message(state.pending?`${state.pending} term(s) still need review.`:'All choices reviewed. Your result is ready.',state.pending?'warning':'');
    });
    card.append(label,context,select);fragment.append(card);
   }
   offset+=length;
  });
  $('reviewList').replaceChildren(fragment);$('reviewPanel').hidden=count===0;
 }
 function convert(){
  if(state.loading)return;
  const input=$('inputText').value;
  if(!input.trim()){resetOutput();message('Add text or import a document first.','error');$('inputText').focus();return;}
  if(input.length>MAX_TEXT){resetOutput();message('Use 200,000 characters or fewer. Split longer documents into sections.','error');return;}
  const result=engine.convert(input,state.mode);state.segments=result.segments;
  renderReview();renderOutput();
  message(result.pending?`${plural(result.changes,'change')} made. Review ${result.pending} ambiguous term(s); their original text is preserved.`:result.changes?`${plural(result.changes,'change')} made. Your result is ready.`:'No changes needed. Your original text is preserved.',result.pending?'warning':'');
 }
 function setMode(mode){
  if(state.loading||state.mode===mode)return;state.mode=mode;resetOutput();
  for(const [id,value] of [['abbreviateMode','abbreviate'],['expandMode','expand']]){$(id).classList.toggle('active',mode===value);$(id).setAttribute('aria-pressed',String(mode===value));}
  $('convertButton').textContent=mode==='abbreviate'?'Abbreviate text →':'Expand abbreviations →';
  $('mobileConvertButton').textContent=$('convertButton').textContent;
  message(mode==='abbreviate'?'Ready to abbreviate full-form text.':'Ready to expand abbreviations. Multiple meanings will need review.');
 }
 function search(){
  const query=$('abbrSearch').value.trim();const box=$('searchResult');
  box.hidden=!query;box.replaceChildren();
  if(!query){$('searchSummary').textContent='Try “arty” or “headquarters”';return;}
  const {rows,total}=engine.search(query);
  $('searchSummary').textContent=total>rows.length?`${total.toLocaleString()} matches · showing ${rows.length}; refine your search`:plural(total,'match').replace('matchs','matches');
  if(!total){const p=document.createElement('p');p.className='no-results';p.textContent='No matches. Try a shorter term or a different spelling.';box.append(p);return;}
  const fragment=document.createDocumentFragment();
  rows.forEach(row=>{const div=document.createElement('div');div.className='search-result-row';const abbr=document.createElement('span');abbr.className='search-abbreviation';abbr.textContent=row.abbreviation;const full=document.createElement('span');full.textContent=row.full;div.append(abbr,full);fragment.append(div);});box.append(fragment);
 }
 function exportMessage(action){message(state.pending?`${action} ${state.pending} unresolved term(s) were kept unchanged.`:action,state.pending?'warning':'');}
 function download(name,content,type){
  const url=URL.createObjectURL(new Blob([content],{type}));const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function copy(){
  if(!state.output.trim())return;
  try{
   if(!navigator.clipboard||!window.isSecureContext)throw new Error('Clipboard not available');
   await navigator.clipboard.writeText(state.output);exportMessage('Result copied.');
  }catch{
   const area=document.createElement('textarea');area.value=state.output;area.className='clipboard-fallback';area.style.position='fixed';area.style.opacity='0';document.body.append(area);area.select();
   let copied=false;try{copied=document.execCommand('copy');}catch{}area.remove();$('copyButton').focus();
   if(copied)exportMessage('Result copied.');else{const range=document.createRange();range.selectNodeContents($('resultPreview'));const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);message('Copy permission was blocked. The result is selected; use your browser’s Copy command.','error');}
  }
 }
 function printPdf(){
  if(!state.output.trim())return;
  const heading=document.createElement('h1');heading.textContent='Converted Text';
  const text=document.createElement('div');text.textContent=state.output;
  $('printOutput').replaceChildren(heading);
  if(state.pending){const note=document.createElement('p');note.className='print-note';note.textContent=`${state.pending} unresolved term(s) are unchanged from the source.`;$('printOutput').append(note);}
  $('printOutput').append(text);exportMessage('Select “Save as PDF” in the print dialog.');window.print();
 }
 function loadScript(name,url,globalName){
  if(window[globalName])return Promise.resolve(window[globalName]);
  if(libraries.has(name))return libraries.get(name);
  const promise=new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=url;script.async=true;script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';
   const timeout=setTimeout(()=>fail(),25000);
   const fail=()=>{clearTimeout(timeout);script.remove();libraries.delete(name);reject(new Error(`${name} could not load. Check your connection and try again.`));};
   script.onerror=fail;script.onload=()=>{clearTimeout(timeout);if(window[globalName])resolve(window[globalName]);else fail();};document.head.append(script);
  });libraries.set(name,promise);return promise;
 }
 async function loadPdfLibrary(){
  if(libraries.has('PDF'))return libraries.get('PDF');
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('PDF loading timed out.')),25000);});
  const promise=Promise.race([import(PDF_ROOT+'build/pdf.min.mjs'),timeout]).catch(()=>{libraries.delete('PDF');throw new Error('PDF tools could not load. Check your connection and use a current browser.');}).finally(()=>clearTimeout(timer));
  libraries.set('PDF',promise);return promise;
 }
 function busy(value){
  state.loading=value;
  ['inputText','importButton','fileInput','convertButton','mobileConvertButton','clearButton','abbreviateMode','expandMode'].forEach(id=>$(id).disabled=value);
  $('importProgress').hidden=!value;$('converterPanel').setAttribute('aria-busy',String(value));
 }
 async function readPdf(file){
  const pdfjs=await loadPdfLibrary();pdfjs.GlobalWorkerOptions.workerSrc=PDF_ROOT+'build/pdf.worker.min.mjs';
  const pdf=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,cMapUrl:PDF_ROOT+'cmaps/',cMapPacked:true,standardFontDataUrl:PDF_ROOT+'standard_fonts/'}).promise;
  let worker=null,ocrPage=0,ocrUsed=false,fallback=false;const pages=[];let length=0;
  try{
   if(pdf.numPages>100)throw new Error('This PDF has more than 100 pages. Split it into smaller files.');
   for(let i=1;i<=pdf.numPages;i++){
    message(`Reading PDF page ${i} of ${pdf.numPages}…`);$('fileProgress').value=(i-1)/pdf.numPages*100;
    const page=await pdf.getPage(i);let text='';
    try{
     const content=await page.getTextContent();let previous;
     for(const item of content.items){
      if(typeof item.str!=='string')continue;
      if(previous&&Math.abs((previous.transform?.[5]||0)-(item.transform?.[5]||0))>3&&!text.endsWith('\n'))text+='\n';
      text+=item.str+(item.hasEOL?'\n':' ');previous=item;
     }
     if(text.trim().length<20){
      ocrUsed=true;ocrPage=i;
      if(!worker){
       message('Loading OCR tools and language data. The first use can take a minute…');
       const tess=await loadScript('OCR','https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js','Tesseract');
       const options={logger:m=>{if(m.status)message(`OCR page ${ocrPage} of ${pdf.numPages}: ${m.status}${typeof m.progress==='number'?' '+Math.round(m.progress*100)+'%':''}`);}};
       try{worker=await tess.createWorker('eng+ben',1,options);}catch{fallback=true;worker=await tess.createWorker('eng',1,options);}
      }
      const viewport=page.getViewport({scale:2});const scale=Math.min(2,2*Math.sqrt(12000000/(viewport.width*viewport.height)));const view=page.getViewport({scale});
      const canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
      try{
       await page.render({canvasContext:canvas.getContext('2d',{willReadFrequently:true}),viewport:view}).promise;
       const result=await worker.recognize(canvas);const recognized=result.data?.text||'';if(recognized.trim())text=recognized;
      }finally{canvas.width=0;canvas.height=0;}
     }
     length+=text.length+2;if(length>MAX_TEXT)throw new Error('The extracted text exceeds 200,000 characters. Split the document.');pages.push(text.trimEnd());
    }finally{page.cleanup();}
   }
   return {text:pages.join('\n\n'),note:fallback?'English-only OCR was used because Bangla language data could not load. Review the extracted text.':ocrUsed?'OCR was used for scanned pages. Review the extracted text.':''};
  }finally{try{if(worker)await worker.terminate();}finally{await pdf.destroy();}}
 }
 async function importDocument(){
  const file=$('fileInput').files[0];if(!file||state.loading)return;
  if(file.size>MAX_FILE){message('Choose a file smaller than 20 MB.','error');$('fileInput').value='';return;}
  if(!/\.(txt|pdf|docx)$/i.test(file.name)){message('Choose a TXT, PDF, or DOCX file.','error');$('fileInput').value='';return;}
  busy(true);$('fileProgress').removeAttribute('value');message(`Reading ${file.name}…`);
  try{
   let text='',note='';
   if(/\.txt$/i.test(file.name))text=await file.text();
   else if(/\.pdf$/i.test(file.name))({text,note}=await readPdf(file));
   else{const mammoth=await loadScript('DOCX','https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.7.2/mammoth.browser.min.js','mammoth');const result=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});text=result.value;if(result.messages?.length)note='Some document elements could not be read. Review the extracted text.';}
   if(text.length>MAX_TEXT)throw new Error('The extracted text exceeds 200,000 characters. Split the document.');
   if(!text.trim())throw new Error('No readable text was found. Your existing input has been kept.');
   $('inputText').value=text;resetOutput();updateInputStats();message(`Loaded ${file.name}. ${note||'Choose a direction and convert.'}`,note?'warning':'');
  }catch(error){message(error.name==='PasswordException'?'This PDF is password-protected. Import an unlocked copy.':error.message||'The document could not be read.','error');}
  finally{busy(false);$('fileInput').value='';}
 }
 function applyTheme(dark){document.body.classList.toggle('dark',dark);$('themeButton').textContent=dark?'Light mode':'Dark mode';$('themeButton').setAttribute('aria-pressed',String(dark));}
 let dark=window.matchMedia?.('(prefers-color-scheme: dark)').matches||false;
 try{const stored=localStorage.getItem('mil-converter-theme');if(stored)dark=stored==='dark';}catch{}
 applyTheme(dark);
 $('themeButton').addEventListener('click',()=>{dark=!document.body.classList.contains('dark');applyTheme(dark);try{localStorage.setItem('mil-converter-theme',dark?'dark':'light');}catch{}});
 $('dictionaryCount').textContent=`${engine.entryCount.toLocaleString()} reference entries`;
 let searchTimer;$('abbrSearch').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(search,120);});
 $('inputText').addEventListener('input',()=>{const hadOutput=Boolean(state.output);resetOutput();updateInputStats();if(hadOutput)message('Text changed. Convert again to update the result.');});
 $('abbreviateMode').addEventListener('click',()=>setMode('abbreviate'));
 $('expandMode').addEventListener('click',()=>setMode('expand'));
 $('convertButton').addEventListener('click',convert);
 $('mobileConvertButton').addEventListener('click',()=>{convert();if(state.output){$('resultPreview').scrollIntoView({block:'center'});$('resultPreview').focus({preventScroll:true});}});
 $('clearButton').addEventListener('click',()=>{$('inputText').value='';$('fileInput').value='';resetOutput();updateInputStats();message('Text cleared.');$('inputText').focus();});
 $('importButton').addEventListener('click',()=>$('fileInput').click());$('fileInput').addEventListener('change',importDocument);
 $('copyButton').addEventListener('click',copy);
 $('txtButton').addEventListener('click',()=>{if(!state.output.trim())return;download('converted_text.txt',state.output,'text/plain;charset=utf-8');exportMessage('TXT downloaded.');});
 $('wordButton').addEventListener('click',()=>{if(!state.output.trim())return;const doc=`<!doctype html><html><head><meta charset="utf-8"><title>Converted Text</title></head><body><div style="font-family:Arial;line-height:1.6;white-space:pre-wrap">${htmlEscape(state.output)}</div></body></html>`;download('converted_text.doc','\ufeff'+doc,'application/msword;charset=utf-8');exportMessage('Word-compatible document downloaded.');});
 $('pdfButton').addEventListener('click',printPdf);
 document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();convert();}});
 updateInputStats();
})();
