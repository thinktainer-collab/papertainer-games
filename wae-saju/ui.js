'use strict';
const $=id=>document.getElementById(id);
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
const defaults=[
 {id:'me',name:'나',birth:'1992-10-24',time:'05:30',cal:'solar',rel:'',sample:true},
 {id:'example',name:'모모',birth:'1994-05-22',time:'',cal:'solar',rel:'동료',sample:true}
];
const storageKey='wae.cast.v1';
let cast=defaults.map(p=>({...p})), savedPartner='example';
function valid(p){if(!p||typeof p.id!=='string'||!p.id||p.id==='new'||typeof p.name!=='string'||!p.name.trim()||!['solar','lunar','leap'].includes(p.cal)||typeof p.rel!=='string')return false;try{getChart(p);return true;}catch{return false;}}
// Keep every readable character. If anything had to be dropped, keep the raw copy under a backup key first.
let recoveredNotice='',protectStored=false;
(()=>{
 let raw=null;try{raw=localStorage.getItem(storageKey);}catch{return;}
 if(raw==null)return;
 let s=null;try{s=JSON.parse(raw);}catch{}
 const people=s&&Array.isArray(s.people)?s.people:[];
 const kept=[],seen=new Set();
 for(const p of people){if(valid(p)&&!seen.has(p.id)){seen.add(p.id);kept.push(p);}}
 const lost=!Array.isArray(s?.people)||kept.length!==people.length;
 if(!kept.some(p=>p.id==='me'))kept.unshift({...defaults[0]});
 cast=kept;savedPartner=typeof s?.partner==='string'?s.partner:'';
 if(lost){
  // Never overwrite an earlier backup. If no backup can be written, stop saving so the original stays intact.
  let backedUp=false;
  try{
   const prefix=storageKey+'.backup';
   for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(prefix)&&localStorage.getItem(k)===raw){backedUp=true;break;}}
   if(!backedUp){localStorage.setItem(localStorage.getItem(prefix)==null?prefix:prefix+'.'+Date.now(),raw);backedUp=true;}
  }catch{}
  if(backedUp)recoveredNotice='저장된 캐릭터 일부를 읽지 못해 빼두었어요. 원래 기록은 이 브라우저에 따로 보관했어요.';
  else{protectStored=true;recoveredNotice='저장된 캐릭터 일부를 읽지 못했어요. 원래 기록을 지키려고 이번 화면의 변경은 저장하지 않아요.';}
 }
})();
let mode='heard',currentPartner=cast.find(p=>p.id===savedPartner&&p.id!=='me')?.id||cast.find(p=>p.id!=='me')?.id||'';
let last=null,editId=null,toastTimer, drafts={...Object.fromEntries(Object.keys(samples).map(k=>[k,samples[k][0]]))};
const sampleIndex={heard:0,action:0,future:0}, me=()=>cast.find(p=>p.id==='me'), partner=()=>cast.find(p=>p.id===currentPartner);
function save(){if(protectStored)return false;try{localStorage.setItem(storageKey,JSON.stringify({people:cast,partner:currentPartner}));return true;}catch{return false;}}
function toast(msg){$('status').textContent=msg;$('status').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('status').hidden=true,4200);}
function drawFace(look,element,small=false){
 const tone=look.color||elementColors[element]||'#c8cabf';
 const n=el('span','avatar shape-'+look.shape+' mood-'+look.mood+(small?' small':''));
 const rgb=[1,3,5].map(i=>parseInt(tone.slice(i,i+2),16));
 const dark=(rgb[0]*.299+rgb[1]*.587+rgb[2]*.114)<105;
 n.setAttribute('style','--tone:'+tone+';--feature:'+(dark?'#fff8e3':'#252d29'));
 n.setAttribute('role','img');
 n.setAttribute('aria-label',shapes[look.shape]+' 모양, '+moods[look.mood]+' 표정');
 n.append(el('i'),el('b'));return n;
}
function face(p,small=false){return drawFace(lookOf(p),getChart(p).element,small);}
function view(name){if(!['scene','cast','notes'].includes(name))name='scene';$('status').hidden=true;document.querySelectorAll('.page').forEach(p=>p.hidden=p.id!==name);for(const b of document.querySelectorAll('[data-page]')){b.classList.toggle('active',b.dataset.page===name);if(b.dataset.page===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}if(location.hash!=='#'+name&&(location.hash||name!=='scene'))history.replaceState(null,'','#'+name);if(name==='cast')refreshOpenBooks();window.scrollTo(0,0);}
function portraitPanel(chart){
 const portrait=chartPortrait(chart), panel=el('div','portrait-panel');
 panel.append(el('h3','','일간 '+chart.day[0]+' · '+chart.element+'의 '+portrait.habit[0]));
 panel.append(el('small','book-fine',chart.day+'에서 첫 글자 ‘'+chart.day[0]+'’'+josa(chart.day[0],'이/가')+' 일간이에요. 이 글자를 주인공으로 한 장면을 그려봤어요.'));
 panel.append(el('p','',portrait.habit[1]),el('p','',portrait.habit[2]));
 const grid=el('dl','birth-pillars');
 for(const [key,label] of pillarOrder){
  const slot=el('div','');
  slot.append(el('dt','',label),el('dd',chart[key]?'':'uncertain',chart[key]||(key==='hour'?'시각 모름':'절기 경계')));
  grid.append(slot);
 }
 const scores=el('ul','element-scores');
 for(const element of elements){
  const cell=el('li',''), dot=el('i');
  dot.setAttribute('aria-hidden','true');
  dot.setAttribute('style','background:'+elementColors[element]);
  cell.append(dot,el('span','',element+' '+portrait.counts[element]));scores.append(cell);
 }
 panel.append(grid);if(chart.standardTime)panel.append(el('small','book-fine','태어난 해의 서머타임·표준시를 반영해 지금 표준시 '+chart.standardTime+' 기준으로 계산했어요.'));panel.append(el('h4','','어떤 오행이 자주 보일까?'),scores);
 const leaders=portrait.leaders.join('·');
 panel.append(el('p','book-fine','확인한 '+portrait.total+'글자에서 '+leaders+(portrait.leaders.length>1?' 오행이 각각 ':' 오행이 ')+portrait.peak+'번 보여요.'));
 if(portrait.total<8)panel.append(el('small','book-fine','비어 있는 기둥은 오행을 셀 때 빼두었어요.'));
 for(const story of deepPortrait(chart)){
  const section=el('section','reading-chapter');
  section.append(el('small','chapter-label',story.label),el('h4','',story.heading));
  for(const paragraph of story.paragraphs)section.append(el('p','',paragraph));
  panel.append(section);
 }
 const balance=el('details','reading-fold');
 balance.append(el('summary','','오행 숫자는 어떻게 읽을까?'),el('p','','확인한 기둥의 천간과 지지 대표 오행을 한 글자씩 셌어요. 가장 많은 오행은 자주 등장하는 배역처럼 읽어봐요. 계절에 따른 힘의 세기나 용신을 판정하는 점수와는 계산법이 달라요.'));
 panel.append(balance);
 return panel;
}
function fortunePanel(chart,period,now){
 const reading=periodReading(chart,period,now), panel=el('div','fortune-panel');
 panel.append(el('small','period-date',reading.dateText+' · 한국 시간'),el('h3','',reading.title),el('p','',reading.story));
 if(reading.prompt){
  const cue=el('div','fortune-prompt');
  cue.append(el('strong','','오늘의 작은 미션'),el('span','',reading.prompt));panel.append(cue);
 }
 if(reading.basis)panel.append(el('small','book-fine',reading.basis+(period==='month'?' · 절기가 바뀌면 새로 읽어요.':'')));
 return panel;
}
function annualPanel(chart,year){
 const {theme,topics,workNote,homeNote,months,years}=annualReading(chart,year);
 const panel=el('div','annual-panel');
 const lead=el('section','annual-lead');
 lead.append(el('small','chapter-label',year+'년 · '+theme.pillar+'년'),el('h3','',theme.title),el('p','',theme.lead));
 lead.append(el('p','year-basis','일간 '+chart.day[0]+josa(chart.day[0],'과/와')+' '+year+'년의 천간 '+theme.pillar[0]+josa(theme.pillar[0],'을/를')+' 짝지으면 ‘'+theme.god+'’'+josa(theme.god,'이에요/예요')+'. 이 관계에서 빌려온 주제는 ‘'+theme.word+'’'+josa(theme.word,'이에요/예요')+'.'));
 panel.append(lead,el('h4','chapter-heading','생활 속에서는 어떻게 읽힐까?'));
 for(const [key,label] of [['work','일과 창작'],['money','재물과 소비'],['home','집과 가까운 사람'],['rhythm','생활 리듬']]){
  const section=el('section','year-topic');section.append(el('h4','',label),el('p','',topics[key]));
  if(key==='work'&&workNote)section.append(el('p','book-fine',workNote));
  if(key==='home')section.append(el('p','book-fine',homeNote));
  panel.append(section);
 }
 const question=el('blockquote','year-question');question.append(el('small','chapter-label','이 해를 여는 질문'),el('p','',theme.question));panel.append(question);
 const calendar=el('details','reading-fold'), entries=el('ol','year-months');
 calendar.append(el('summary','','1월부터 12월까지'),el('p','book-fine','양력 매월 15일 정오의 월주와 내 일간을 짝지어 읽어요. 절기에서 월주가 바뀌므로 한 달 가운데의 장면을 골랐어요.'));
 for(const m of months){
  const li=el('li','');
  li.append(el('strong','',m.number+'월 · '+m.word),el('small','book-fine',m.pillar+'월 · '+m.god),el('p','',m.question+' '+m.prompt));
  entries.append(li);
 }
 calendar.append(entries);panel.append(calendar);
 const outlook=el('details','reading-fold'),list=el('ul','year-line');
 outlook.append(el('summary','','앞으로 5년의 흐름'),el('p','book-fine','각 해의 천간을 내 일간과 비교한 세운이에요. 해의 경계는 입춘으로 잡아요.'));
 for(const y of years){
  const li=el('li','');li.append(el('strong','',y.year+'년 · '+y.pillar),el('span','',y.god+' · '+y.word));list.append(li);
 }
 outlook.append(list);panel.append(outlook);
 panel.append(el('small','book-fine annual-credit','사주명리의 세운을 소재로 쓴 캐릭터 풀이예요. '+year+'년 1월부터 입춘 전까지는 앞 해의 연주를 써요.'));
 return panel;
}
function characterBook(person,chart){
 const book=el('details','character-book');
 const toggle=el('summary','book-toggle','사주풀이 · 운세');
 toggle.setAttribute('aria-label',person.name+' 사주풀이와 운세');
 const box=el('div','book-content'), picker=el('div','book-picker');
 picker.setAttribute('role','group');
 picker.setAttribute('aria-label',person.name+'의 읽을거리');
 const panel=el('div','book-panel');
 let selected='portrait',shown='';
 function render(){
  const now=new Date(),year=nextKoreanYear(now);
  // Returning to this tab should preserve the open chapters and reading position.
  let key=selected;
  if(selected==='year')key+='-'+year;
  if(selected==='day'||selected==='month'){
   const current=periodReading(chart,selected,now);
   key+='-'+current.dateText+'-'+current.pillar;
  }
  if(shown===key)return;
  shown=key;
  for(const button of picker.children)button.setAttribute('aria-pressed',String(button.value===selected));
  let content;
  if(selected==='portrait')content=portraitPanel(chart);
  else if(selected==='year')content=annualPanel(chart,year);
  else content=fortunePanel(chart,selected,now);
  panel.replaceChildren(content);
 }
 for(const [key,label] of [['portrait','사주풀이'],['year','내년 운세'],['day','오늘 운세'],['month','이달 운세']]){
  const button=el('button','',label);
  button.type='button';button.value=key;
  button.onclick=()=>{selected=key;render();};
  picker.append(button);
 }
 book.ontoggle=()=>{if(book.open)render();};
 box.append(picker,panel);book.append(toggle,box);
 return book;
}
function refreshOpenBooks(){
 for(const book of document.querySelectorAll('.character-book[open]'))book.ontoggle();
}
window.addEventListener('pageshow',refreshOpenBooks);
window.addEventListener('focus',refreshOpenBooks);
function updateCast(){
 const m=me(),p=partner();
 $('selfLabel').replaceChildren(face(m,true),document.createTextNode(m.name));
 $('posterDuo').replaceChildren(face(m),face(p||defaults[1]));
 const menu=$('partner');menu.replaceChildren();
 for(const o of cast.filter(c=>c.id!=='me'))menu.append(new Option(o.name+(o.rel?' · '+o.rel:''),o.id));
 menu.append(new Option('＋ 상대 만들기','new'));menu.value=p?p.id:'new';
 $('pairHint').textContent=(m.sample||p?.sample)?'예시 캐릭터로 바로 시작해요. ‘내 캐릭터’에서 바꿀 수 있어요.':'두 사람의 캐릭터가 이 장면을 연기해요.';
 const list=$('roster');list.replaceChildren();for(const c of cast){const card=el('article','roster-item'), info=el('div','info'), ch=getChart(c);info.append(el('strong','',c.name),el('small','',[(c.id==='me'?'내 캐릭터':c.rel||'상대'),ch.day+'일주',c.sample?'예시':''].filter(Boolean).join(' · ')));
 const role=characterRole(ch);
 info.append(el('strong','role-title',role.title),el('p','role-text',role.summary+' '+role.tempo));
 const controls=el('div','actions'), edit=el('button','secondary','편집');edit.onclick=()=>editProfile(c.id);controls.append(edit);
 if(c.id!=='me'){const del=el('button','link','삭제');del.onclick=()=>{if(!confirm(c.name+' 캐릭터를 이 기기에서 삭제할까요?'))return;cast=cast.filter(x=>x.id!==c.id);if(currentPartner===c.id)currentPartner=cast.find(x=>x.id!=='me')?.id||'';const ok=save();updateCast();hideResult();toast(ok?'캐릭터를 삭제했어요.':'이번 화면에서만 삭제했어요. 브라우저 저장을 확인해주세요.');};controls.append(del);}
 card.append(face(c),info,controls,characterBook(c,ch));list.append(card);}
 renderFriends();
}
let draftLook, detailId=null;
function readClock(){
 const period=$('timePeriod').value, hour=$('clockHour').value;
 if(!period||!hour)return '';
 return String(Number(hour)%12+(period==='pm'?12:0)).padStart(2,'0')+':'+($('clockMinute').value||'00');
}
function setClock(saved){
 const hour=saved?Number(saved.slice(0,2)):0;
 $('timePeriod').value=saved?(hour>=12?'pm':'am'):'';
 $('clockHour').value=saved?String(hour%12||12):'';
 $('clockMinute').value=saved?saved.slice(3):'00';
 updateClockVisibility();
}
function updateClockVisibility(){
 const unknown=!$('timePeriod').value;
 $('clock').hidden=unknown;$('clockHour').disabled=unknown;$('clockMinute').disabled=unknown;
 if(unknown){$('clockHour').value='';$('clockMinute').value='00';}
}
for(let n=1;n<=12;n++)$('clockHour').append(new Option(n+'시',String(n)));
for(let n=0;n<60;n++){const v=String(n).padStart(2,'0');$('clockMinute').append(new Option(v+'분',v));}
$('timePeriod').onchange=()=>{updateClockVisibility();refreshLook();};
$('clockHour').onchange=refreshLook;$('clockMinute').onchange=refreshLook;
function renderRadar(chart){
 const target=$('elementsRadar'),{counts,total}=elementCounts(chart),values=elements.map(k=>counts[k]);
 const scale=Math.max(2,...values),cx=90,cy=70,r=44;
 function point(i,level,radius=r){
  const a=(-90+72*i)*Math.PI/180;
  return [(cx+Math.cos(a)*radius*level).toFixed(1),(cy+Math.sin(a)*radius*level).toFixed(1)];
 }
 const polygon=levels=>levels.map((n,i)=>point(i,n).join(',')).join(' ');
 const grid=Array.from({length:scale},(_,i)=>'<polygon points="'+polygon(elements.map(()=> (i+1)/scale))+'" class="radar-grid"/>').join('');
 const spokes=elements.map((k,i)=>{const [x,y]=point(i,1);return '<line x1="90" y1="70" x2="'+x+'" y2="'+y+'" class="radar-grid"/>';}).join('');
 const labels=elements.map((k,i)=>{const [x,y]=point(i,1,62);return '<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="central">'+k+' '+(chart?counts[k]:'·')+'</text>';}).join('');
 const outline=chart?'<polygon class="radar-value" points="'+polygon(values.map(n=>n/scale))+'"/>'+values.map((n,i)=>{const [x,y]=point(i,n/scale);return '<circle cx="'+x+'" cy="'+y+'" r="2.3" class="radar-dot"/>';}).join(''):'';
 target.innerHTML='<svg viewBox="0 0 180 133" aria-hidden="true" focusable="false">'+grid+spokes+outline+labels+'</svg>';
 const summary=chart?'확인한 '+total+'자 · 한 눈금 1자':'생년월일을 입력해 주세요';
 target.append(el('figcaption','',summary));
 target.setAttribute('aria-label','오행 분포. '+(chart?elements.map(k=>k+' '+counts[k]+'자').join(', ')+'. ':'')+summary);
}
function refreshLook(){
 let chart=null;
 try{chart=getChart({birth:$('birth').value,cal:$('caltype').value,time:readClock()});}catch{}
 const element=chart?.element;renderRadar(chart);
 $('lookPreview').replaceChildren(drawFace(draftLook,element));
 $('lookCaption').textContent=shapes[draftLook.shape]+' · '+moods[draftLook.mood];
 const defaultLabel=element?element+' · '+colorNames[element]:'생년월일을 입력하면 사주색이 생겨요.';
 $('colorCaption').textContent=(draftLook.color?'직접 고른 색 / ':'')+defaultLabel;
 $('faceColor').value=draftLook.color||elementColors[element]||'#c8cabf';
 $('shapeChoice').value=String(draftLook.shape);$('moodChoice').value=String(draftLook.mood);
}
for(const [id,options] of [['shapeChoice',shapes],['moodChoice',moods]]){
 options.forEach((name,i)=>$(id).append(new Option(name,String(i))));
}
$('shapeChoice').onchange=()=>{draftLook.shape=Number($('shapeChoice').value);refreshLook();};
$('moodChoice').onchange=()=>{draftLook.mood=Number($('moodChoice').value);refreshLook();};
$('faceColor').oninput=()=>{draftLook.color=$('faceColor').value;refreshLook();};
$('resetColor').onclick=()=>{draftLook.color='';refreshLook();};
$('shuffleLook').onclick=()=>{
 const next=pickLook();
 if(next.shape===draftLook.shape&&next.mood===draftLook.mood)next.mood=(next.mood+1)%moods.length;
 draftLook={...next,color:draftLook.color};refreshLook();
};
$('birth').oninput=refreshLook;$('caltype').onchange=refreshLook;
function editProfile(id){editId=id||null;const p=cast.find(x=>x.id===id);$('editTitle').textContent=id==='me'?'내 캐릭터 편집':p?'상대 캐릭터 편집':'상대 캐릭터 만들기';$('nickname').value=p?.name||'';$('birth').value=p?.birth||'';$('caltype').value=p?.cal||'solar';setClock(p?.time||'');$('relation').value=p?.rel||'';$('relWrap').hidden=id==='me';$('formError').textContent='';draftLook=p?lookOf(p):pickLook();refreshLook();$('editor').showModal();}
$('profileForm').onsubmit=e=>{e.preventDefault();const name=$('nickname').value.trim();if(!name){$('formError').textContent='별명을 입력해주세요.';return;}if($('timePeriod').value&&!readClock()){$('formError').textContent='시를 선택하거나 ‘모름’으로 바꿔주세요.';$('clockHour').focus();return;}const p={id:editId||('person-'+(crypto.randomUUID?.()||String(Date.now()))),name,birth:$('birth').value.trim().replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3'),cal:$('caltype').value,time:readClock(),rel:editId==='me'?'':$('relation').value.trim(),sample:false,look:{...draftLook}};try{getChart(p);}catch(err){$('formError').textContent=err.message;return;}if(editId)cast=cast.map(c=>c.id===editId?p:c);else cast=[...cast,p];if(p.id!=='me')currentPartner=p.id;const ok=save();$('editor').close();hideResult();updateCast();toast(ok?'이 브라우저에 저장했어요.':'이번 화면에서 사용할 수 있어요. 브라우저 저장 공간을 사용할 수 없어요.');};
$('newProfile').onclick=()=>editProfile(null);$('closeEdit').onclick=()=>$('editor').close();
$('partner').onchange=()=>{if($('partner').value==='new'){$('partner').value=currentPartner||'new';editProfile(null);return;}currentPartner=$('partner').value;save();updateCast();hideResult();};
function hideResult(){
 last=null;$('result').hidden=true;$('stagePlay').hidden=true;
 $('posterIntro').hidden=false;$('idleStage').hidden=false;$('poster').classList.toggle('playing',false);
}
function count(){$('count').textContent=$('words').value.length+' / 500';}
function switchMode(next){drafts[mode]=$('words').value;mode=next;document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));$('sceneLabel').textContent={heard:'무슨 말을 들었어?',action:'어떤 행동을 봤어?',future:'어떻게 말해볼까?'}[mode];$('words').value=drafts[mode];count();hideResult();}
$('words').value=drafts.heard;$('words').oninput=()=>{count();hideResult();};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode));
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>view(b.dataset.page));
document.querySelector('.logo').onclick=e=>{e.preventDefault();view('scene');};window.addEventListener('hashchange',()=>view(location.hash.slice(1)));
$('example').onclick=()=>{sampleIndex[mode]=(sampleIndex[mode]+1)%samples[mode].length;$('words').value=samples[mode][sampleIndex[mode]];count();hideResult();};
function stageVoice(person,role,words){
 const group=el('div','performer'),bubble=el('div','stage-bubble',words),base=el('div','performer-base');
 base.append(face(person),el('strong','performer-name',person.name),el('small','',role));
 group.append(bubble,base);return group;
}
function paintScene(){
 const {data,input,changed}=last;
 const m=me(),p=partner(),iSpeak=mode==='future';
 const actor=iSpeak?m:p,listener=iSpeak?p:m;
 const listenerTries=changed&&data.altBy==='listener';
 const reply=mode==='action'?'그렇게 물어보면 그때 사정을 얘기해볼 수 있겠다.':'그 말까지 들으니까 뜻이 조금 더 선명해.';
 const actorWords=changed?(listenerTries?reply:data.alt):data.a;
 const listenerWords=changed?(listenerTries?data.alt:(mode==='action'?'그때 그런 뜻이었구나. 이제 맥락이 보이네.':reply)):data.b;
 const actorRole=listenerTries?'답해 본 쪽':mode==='action'?(changed?'다르게 해 본 쪽':'행동한 쪽'):'말한 쪽';
 const listenerRole=listenerTries?'먼저 물어본 쪽':mode==='action'?'본 쪽':'들은 쪽';
 const myVoice=iSpeak?stageVoice(actor,actorRole,actorWords):stageVoice(listener,listenerRole,listenerWords);
 const otherVoice=iSpeak?stageVoice(listener,listenerRole,listenerWords):stageVoice(actor,actorRole,actorWords);
 $('posterIntro').hidden=true;$('idleStage').hidden=true;$('stagePlay').hidden=false;$('poster').classList.toggle('playing',true);
 $('takeLabel').textContent=changed?'다르게 해보면?':({heard:'들은 말',action:'본 행동',future:'내가 말한다면'})[mode];
 $('resultTitle').textContent=data.title;$('line').textContent=changed?data.alt:input;
 $('voices').replaceChildren(myVoice,otherVoice);
 $('whyTitle').textContent=changed?'어디가 달라졌을까?':(mode==='action'?'왜 하필 그 행동?':'왜 하필 그 말?');
 $('reason').textContent=changed?data.after:data.why;
 $('extraCue').hidden=changed||!data.extra;$('extraCue').textContent=data.extra||'';
 $('rewrite').textContent=changed?'원래 장면 보기':'다르게 해보면?';
 $('basis').textContent=[m,p].map(c=>{const ch=getChart(c);return c.name+' · '+ch.day+'일주 · '+characterRole(ch).title;}).join(' / ')+'. '+data.lens;
 last.card={take:$('takeLabel').textContent,title:data.title,line:changed?data.alt:input,voices:[[iSpeak?actor:listener,iSpeak?actorRole:listenerRole,iSpeak?actorWords:listenerWords],[iSpeak?listener:actor,iSpeak?listenerRole:actorRole,iSpeak?listenerWords:actorWords]]};
 $('result').hidden=false;
 last.image=null;if(typeof prepareImage==='function')prepareImage();
}
function renderResult(){
 const m=me(),p=partner();if(!p){editProfile(null);return;}
 const input=$('words').value.trim();if(!input){toast('말이나 행동을 한 줄 적어주세요.');$('words').focus();return;}
 const listener=mode==='future'?p:m;
 const data=readScene(mode,input,{listenerName:listener.name,listenerElement:getChart(listener).element});
 last={data,input,changed:false};paintScene();
 $('poster').focus({preventScroll:true});$('poster').scrollIntoView({block:'start',behavior:'smooth'});
}
$('read').onclick=renderResult;
$('rewrite').onclick=()=>{if(!last)return;last.changed=!last.changed;paintScene();$('poster').focus({preventScroll:true});$('poster').scrollIntoView({block:'start',behavior:'smooth'});};
$('trendPlay').onclick=()=>{view('scene');switchMode('future');$('words').value='생각보다 괜찮은데?';count();renderResult();};

function readingCount(r){return '확인한 '+r.seen+'자 중 '+r.hits.length+'자';}
function renderFriends(){
 $('selfReading').replaceChildren(readingCard(me()));
 const list=$('friendReadings');list.replaceChildren();
 const friends=cast.filter(c=>c.id!=='me');
 if(!friends.length){
  const box=el('div','friends-empty'),add=el('button','secondary','상대 캐릭터 만들기');
  add.onclick=()=>editProfile(null);box.append(el('p','','아직 등장할 친구가 없어요.'),add);list.append(box);return;
 }
 for(const p of friends)list.append(readingCard(p));
}
function readingCard(p){

  const chart=getChart(p),r=needleReading(chart),card=el('button','friend-card');
  card.type='button';card.setAttribute('aria-haspopup','dialog');
  const row=el('span','friend-head'),text=el('span','friend-info');
  text.append(el('strong','',p.name),el('small','',[p.sample?'예시 캐릭터':'',p.id==='me'?'나':p.rel||'내 친구'].filter(Boolean).join(' · ')));
  row.append(face(p,true),text,el('span','count-pill',readingCount(r)));
  card.append(row,el('span','reading-summary',needleSummary(chart,r)),el('span','detail-link',p.id==='me'?'내 세부 풀이 보기':'세부 풀이 · 나랑은?'));
  card.onclick=()=>openFriend(p.id);return card;
}

function openFriend(id){
 const p=cast.find(c=>c.id===id);if(!p)return;
 detailId=p.id;const ch=getChart(p),r=needleReading(ch),m=me(),mc=getChart(m),mine=needleReading(mc);
 const top=el('div','detail-person'),title=el('h2','',p.id==='me'?'나의 현침살':p.name+'의 현침살');title.id='detailTitle';
 top.append(face(p),title);$('detailIdentity').replaceChildren(top,el('p','',needleSummary(ch,r)));
 const data=$('detailPillars');data.replaceChildren(el('h3','','어느 글자에서 봤을까?'));
 const grid=el('div','pillar-grid');
 for(const [key,label] of pillarOrder){
  const cell=el('div','pillar');cell.append(el('small','',label));
  if(ch[key]){
   const letters=el('span','letters');
   for(const [i,value] of [...ch[key]].entries()){
    const hit=r.hits.find(h=>h.key===key&&h.position===(i?'지지':'천간'));
    const item=el('span',hit?'match-letter':'',value);item.title=hit?hit.letter+'('+hit.han+') · '+hit.position:value;letters.append(item);
   }cell.append(letters);
  }else{cell.append(el('span','unknown',key==='hour'?'시각 미상':'절기 경계'));}
  grid.append(cell);
 }
 const marks=r.hits.map(h=>h.label+' '+h.position+' '+h.letter+'('+h.han+')').join(' · ');
 data.append(grid,el('p','marks',marks||'확인한 범위에서 해당 글자는 0개예요.'));
 if(r.missing.length)data.append(el('small','scope',r.missing.join('·')+'는 집계에서 제외했어요.'));
 const rule=el('details','reading-rule'),source=el('a','','풀이 기준 보기 ↗');source.href='https://bujeok.or.kr/bbs/board.php?bo_table=ominous&wr_id=52';source.target='_blank';source.rel='noopener noreferrer';
 rule.append(el('summary','','어떻게 읽었어요?'),el('p','','여기서는 천간의 갑(甲)·신(辛), 지지의 묘(卯)·오(午)·신(申)을 찾아요. 두 번 나오면 두 자리로 세어요. 한국 표준시(UTC+9)와 자정 기준으로 계산하며, 절입 추정 시각 전후 3시간 안에서 바뀔 수 있는 기둥은 비워 둬요. 태어난 시각이 없으면 그날 전체를 살펴요.'),el('p','','표시한 글자를 소재로 말버릇과 대사를 상상했어요. 글자 수는 찾은 위치의 개수예요.'),source);data.append(rule);
 if(p.id==='me'){
  const voice=needleVoice(ch,r);
  $('pairHeading').textContent='내 캐릭터의 한마디';
  $('detailPair').replaceChildren(el('strong','',voice[0]),el('p','',voice[1]),el('blockquote','','“'+voice[2]+'”'));
  $('pairPlay').textContent='내 캐릭터 보기';
 }else{
  $('pairHeading').textContent='나랑은?';$('pairPlay').textContent='이 친구와 장면 열기';
 const pair=pairReading(mc,ch),voices=el('div','mini-voices');
 for(const [person,reading,role] of [[m,mine,pair.myRole],[p,r,pair.theirRole]]){
  const box=el('div','mini-voice');box.append(face(person,true),el('b','',person.name+(person.id==='me'&&person.name!=='나'?' (나)':'')),el('small','',readingCount(reading)),el('p','','“'+role[2]+'”'));voices.append(box);
 }
 $('detailPair').replaceChildren(el('strong','',pair.caption),voices,el('p','',pair.exchange));
 }
 $('friendDetail').showModal();$('friendDetail').scrollTop=0;
}
$('closeFriend').onclick=()=>$('friendDetail').close();
$('pairPlay').onclick=()=>{
 if(detailId==='me'){$('friendDetail').close();view('cast');return;}
 if(!cast.some(p=>p.id===detailId))return;
 currentPartner=detailId;save();updateCast();$('friendDetail').close();view('scene');
 const hit=leadPin(needleReading(getChart(partner())));
 const lines={'甲':'편한 대로 해.','辛':'생각보다 괜찮은데?','卯':'알겠어.','午':'됐어, 내가 할게.','申':'생각보다 괜찮은데?'};
 switchMode('future');$('words').value=hit?lines[hit.han]:'편한 대로 해.';count();renderResult();
};
// Sharing: a picture of the scene, the lines as text, and an invitation link. Nothing leaves the device unless the person shares it.
const shareUrl='https://games.papertainer.com/wae-saju/';
function wrapLines(ctx,text,width){const out=[];let line='';for(const ch of String(text)){if(ch==='\n'){out.push(line);line='';continue;}if(ctx.measureText(line+ch).width>width&&line){out.push(line);line=ch.trim()?ch:'';}else line+=ch;}if(line)out.push(line);return out;}
// Shrink the type until the text fits; if it still does not, end the last line with "…" (and the closing quote).
function fitLines(ctx,text,width,weight,sizes,maxLines,font,close=''){
 for(const size of sizes){ctx.font=weight+' '+size+'px '+font;const lines=wrapLines(ctx,text,width);if(lines.length<=maxLines)return {size,lines};}
 const size=sizes[sizes.length-1];ctx.font=weight+' '+size+'px '+font;
 const lines=wrapLines(ctx,text,width).slice(0,maxLines);let tail=lines[maxLines-1];
 while(tail&&ctx.measureText(tail+'…'+close).width>width)tail=tail.slice(0,-1);
 lines[maxLines-1]=tail+'…'+close;return {size,lines};
}
function sceneImage(card){
 const c=document.createElement('canvas');c.width=1080;c.height=1350;const x=c.getContext('2d');
 const font=getComputedStyle(document.documentElement).fontFamily||'sans-serif';const f=(w,s)=>w+' '+s+'px '+font;
 x.fillStyle='#f9f7ef';x.fillRect(0,0,1080,1350);
 const box=(X,Y,W,H,r,fill)=>{x.beginPath();if(x.roundRect)x.roundRect(X,Y,W,H,r);else x.rect(X,Y,W,H);x.fillStyle=fill;x.fill();x.lineWidth=3;x.strokeStyle='#252d29';x.stroke();};
 const title=fitLines(x,card.title,860,900,[72,60],2,font);
 const quote=fitLines(x,'“'+card.line+'”',860,600,[40,34,30],3,font,'”');
 const posterH=150+title.lines.length*title.size*1.22+quote.lines.length*quote.size*1.4+40;
 box(60,60,960,posterH,40,'#f8c84e');
 x.fillStyle='#364337';x.font=f(800,34);x.fillText('왜?? · '+card.take,110,140);
 x.fillStyle='#252d29';x.font=f(900,title.size);let y=160+title.size;for(const l of title.lines){x.fillText(l,110,y);y+=title.size*1.22;}
 x.font=f(600,quote.size);x.fillStyle='#3c473f';y+=20;for(const l of quote.lines){x.fillText(l,110,y);y+=quote.size*1.4;}
 let top=60+posterH+40;
 card.voices.forEach(([person,role,words],i)=>{
  const fill=i?'#ffebdc':'#e4f1e5';box(60,top,960,300,32,fill);
  const tone=lookOf(person).color||elementColors[getChart(person).element]||'#c8cabf';
  x.beginPath();x.ellipse(160,top+110,58,54,i?.15:-.15,0,Math.PI*2);x.fillStyle=tone;x.fill();x.lineWidth=3;x.stroke();
  x.fillStyle='#252d29';x.beginPath();x.arc(142,top+100,6,0,7);x.arc(178,top+100,6,0,7);x.fill();
  x.beginPath();x.arc(160,top+124,10,0,Math.PI);x.lineWidth=3;x.stroke();
  x.font=f(800,36);x.fillText(person.name,250,top+92);x.font=f(500,28);x.fillStyle='#546055';x.fillText(role,250,top+136);
  const said=fitLines(x,words,880,600,[40,34,30],2,font);
  x.fillStyle='#252d29';x.font=f(600,said.size);let yy=top+200;for(const l of said.lines){x.fillText(l,110,yy);yy+=said.size*1.35;}
  top+=330;
 });
 x.fillStyle='#546055';x.font=f(600,30);x.fillText('나도 해보기 → games.papertainer.com/wae-saju',60,1310);
 return new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('no image')),'image/png'));
}
// Start drawing as soon as a scene is shown, so the share sheet opens right after the tap.
function prepareImage(){if(!last?.card)return;try{last.image=sceneImage(last.card);}catch(e){last.image=Promise.reject(e);}last.image.catch(()=>{});}
function sceneText(){return '[왜?? · '+last.card.title+']\n“'+last.card.line+'”\n'+last.card.voices.map(([p,role,w])=>p.name+'('+role+'): '+w).join('\n')+'\n\n나도 해보기 '+shareUrl;}
let shareObjectUrl='';
function openShareBox({blob,text,heading}){
 if(shareObjectUrl){URL.revokeObjectURL(shareObjectUrl);shareObjectUrl='';}
 $('shareHeading').textContent=heading;
 $('shareImage').hidden=!blob;$('shareSave').hidden=!blob;$('shareText').hidden=!text;$('shareCopy').hidden=!text;
 if(blob){shareObjectUrl=URL.createObjectURL(blob);$('shareImage').src=shareObjectUrl;$('shareSave').href=shareObjectUrl;}
 $('shareHint').textContent=blob?'이미지를 길게 눌러 저장하거나, 아래 버튼으로 내려받으세요.':'아래 글을 복사해서 보내세요.';
 if(text)$('shareText').value=text;
 $('shareBox').showModal();
}
$('closeShare').onclick=()=>$('shareBox').close();
$('shareCopy').onclick=async()=>{const t=$('shareText');try{await navigator.clipboard.writeText(t.value);toast('복사했어요.');}catch{t.focus();t.select();try{document.execCommand('copy');toast('복사했어요.');}catch{toast('글을 길게 눌러 복사해 주세요.');}}};
async function copyText(text,done,heading){try{await navigator.clipboard.writeText(text);toast(done);}catch{openShareBox({text,heading});}}
$('shareScene').onclick=async()=>{
 if(!last?.card)return;
 if(!last.image)prepareImage();
 let blob;try{blob=await last.image;}catch{toast('이미지를 만들지 못했어요. ‘대사 복사’로 보내주세요.');return;}
 const file=new File([blob],'wae-scene.png',{type:'image/png'});
 try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'왜?? · '+last.card.title,text:'우리 둘은 이 말을 이렇게 들었대. 나도 해보기 '+shareUrl});return;}}catch(e){if(e?.name==='AbortError')return;}
 openShareBox({blob,heading:'장면 이미지'});
};
$('copyScene').onclick=()=>{if(last?.card)copyText(sceneText(),'대사를 복사했어요.','대사 복사');};
async function invite(){
 const text='같은 말을 우리 둘은 어떻게 들을까? 네 생일로 캐릭터 만들어서 같이 장면 열어보자';
 try{if(navigator.share){await navigator.share({title:'왜?? 같이 해볼래?',text,url:shareUrl});return;}}catch(e){if(e?.name==='AbortError')return;}
 copyText(text+' → '+shareUrl,'초대 문구를 복사했어요. 친구에게 붙여 넣어 보내세요.','친구 초대');
}
$('inviteFriend').onclick=invite;$('inviteCast').onclick=invite;
updateCast();count();view(location.hash.slice(1)||'scene');if(recoveredNotice)toast(recoveredNotice);
// A #page address makes the browser scroll to that section on load and tuck the poster under the sticky header.
window.addEventListener('load',()=>{if(location.hash&&scrollY<200)requestAnimationFrame(()=>window.scrollTo(0,0));});
