'use strict';
const stems=[...'갑을병정무기경신임계'], branches=[...'자축인묘진사오미신유술해'];
const elements=['목','화','토','금','수'];
const costumes={
 목:['wood','새싹','다음 장면을 상상하는 연기'],화:['fire','불씨','첫 반응이 표정에 드러나는 연기'],
 토:['earth','도토리','잠깐 멈춰 앞뒤를 짚는 연기'],금:['metal','조약돌','단어 하나에 귀를 기울이는 연기'],수:['water','물방울','말 사이 여백에 귀 기울이는 연기']
};
const dayMs=86400000;
const mod=(n,m)=>((n%m)+m)%m;
// Korean particle after a word: josa('갑','과/와') -> '과'. Trailing quotes/brackets are ignored.
function josa(word,pair){
 const t=String(word).replace(/[’”'")\]\s]+$/,''),code=t.charCodeAt(t.length-1)-0xac00;
 const final=code>=0&&code<11172?code%28:0,[withFinal,without]=pair.split('/');
 if(pair==='으로/로')return final&&final!==8?withFinal:without;
 return final?withFinal:without;
}
// Korean UTC offsets (IANA Asia/Seoul): [UTC minute since 1970 when it starts, offset]. 540 = UTC+9.
// Births before 1908-04-01 (local mean time) are read as UTC+9 like the rest of the app.
const koreaOffsets=[[-32479740,510],[-30506910,540],[-11353500,600],[-11203800,540],[-10912860,600],[-10681080,540],[-10390140,600],[-10156920,540],[-9814140,600],[-9632760,540],[-8302140,510],[-7711710,570],[-7528890,510],[-7163070,570],[-6971610,510],[-6659070,570],[-6457530,510],[-6134910,570],[-5933370,510],[-5610750,570],[-5409210,510],[-5086590,570],[-4885050,510],[-4415550,540],[9126300,600],[9348060,540],[9650460,600],[9872220,540]];
// Offset for a wall-clock minute. A skipped or repeated clock time keeps the clock that was in use before the change.
function koreaOffset(localMinute){let o=540;for(const [t,v] of koreaOffsets){if(localMinute>=t+Math.max(o,v))o=v;else break;}return o;}
// The reference civil day (1992-10-24 in Korea) is 계유, index 9.
function dayCycleIndex(stamp){
 return mod(9+(stamp-Date.UTC(1992,9,24))/dayMs,60);
}
function getChart(p){
 const match=/^(\d{4})-?(\d{2})-?(\d{2})$/.exec(p.birth.trim());
 if(!match)throw Error('생년월일을 8자리로 적어주세요.');
 const [y,m,d]=match.slice(1).map(Number);
 if(y<1900||y>2027)throw Error('1900~2027년 사이의 생년월일을 확인해주세요.');
 if(m<1||m>12||d<1)throw Error('월과 일을 확인해주세요.');
 let stamp;
 if(p.cal==='solar'){
   stamp=Date.UTC(y,m-1,d);
   if(new Date(stamp).getUTCMonth()!==m-1)throw Error('달력에 없는 양력 날짜예요.');
 }else{
   const [start,leap,mask]=lunarYears[y-1900];
   if(p.cal==='leap'&&leap!==m+1)throw Error('이 해의 해당 월은 윤달이 아니에요.');
   const slot=m+(p.cal==='leap'||(leap>0&&m>=leap)?1:0);
   const length=i=>29+((mask>>(i-1))&1);
   if(d>length(slot))throw Error('해당 음력 월의 일수를 확인해주세요.');
   let days=d-1;
   for(let i=1;i<slot;i++)days+=length(i);
   stamp=Date.parse(start+'T00:00:00Z')+days*dayMs;
 }
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
 if(new Date(stamp).toISOString().slice(0,10)>today)throw Error('이미 지난 생년월일을 입력해주세요.');
 // Birth clocks in daylight-saving or UTC+8:30 years are converted to today's Korean standard time (UTC+9).
 let dayStamp=stamp,clock=p.time||'',shift=0;
 if(p.time){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time))throw Error('시각을 확인해주세요.');
  const minute=Number(p.time.slice(0,2))*60+Number(p.time.slice(3)),local=stamp/60000+minute;
  shift=koreaOffset(local)-540;
  if(shift){const total=minute-shift;dayStamp=stamp+Math.floor(total/1440)*dayMs;const m=mod(total,1440);clock=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
 }
 const index=dayCycleIndex(dayStamp);
 let hourPillar='';
 if(clock){
 const h=Number(clock.slice(0,2)), b=Math.floor((h+1)/2)%12;
 // 23:00-23:59 keeps today's day pillar (midnight boundary) but starts the next 자시 in the hour cycle.
 const hourDay=h===23?index+1:index;
 hourPillar=stems[(2*(hourDay%5)+b)%10]+branches[b];}
 return {...yearMonthPillars(dayStamp,clock),standardTime:shift?clock:'',day:stems[index%10]+branches[index%12],hour:hourPillar,element:elements[Math.floor((index%10)/2)]};
}
const samples={
 heard:['생각보다 괜찮은데?','웬일이야, 먼저 전화를 다 하고?','됐어, 내가 할게.'],
 action:['회의 때는 조용하다가 끝나고 따로 의견을 보냈어.','메시지를 읽고 이모지만 남겼어.','약속을 취소하고 다음 날짜를 잡지 않았어.'],
 future:['편한 대로 해.','알겠어.','생각보다 괜찮은데?']
};
// Each scene has two possible voices, a concrete ambiguity and one rehearsal.
const scenes=[
 {match:/생각보다/,mode:'say',title:'용의자는 ‘생각보다’',a:'내 예상에서 한 칸 더 좋아졌다는 뜻이야.',b:'잠깐, 원래 어느 정도를 예상했는데?',why:'말한 쪽은 머릿속 초안과 결과를 비교했을 수 있어요. 듣는 쪽 귀에는 내 실력을 평가한 말처럼 남을 수 있고요.',alt:'이 부분, 특히 마음에 들어.',after:'비교의 대상이 사라지고 좋았던 부분을 짚어주는 말이 됐어요.'},
 {match:/웬일|먼저.*전화/,mode:'say',title:'반가움 뒤의 ‘먼저’',a:'화면에 이름이 떠서 반가웠어!',b:'내가 평소에 전화를 너무 안 했나?',why:'말한 사람은 오늘 울린 전화를, 들은 사람은 전화하지 않았던 날들을 떠올렸을지 몰라요.',alt:'네 목소리 들으니까 좋다.',after:'지난 통화 횟수를 셀 틈이 줄었어요. 반갑다는 오늘 기분이 먼저 들려요.'},
 {match:/내가 할게|제가 할게|내가 할께/,mode:'say',title:'도움의 손일까, 교대 신호일까?',a:'짐을 조금 덜어주고 싶었어.',b:'내가 하던 건 여기서 멈춰야 하나?',why:'일을 넘겨받겠다는 말에는 이유가 생략돼 있어요. 둘이 듣는 빈칸에는 배려도, 조급함도 들어갈 수 있어요.',alt:'이 부분 내가 도와주면 어때?',after:'결정이 제안으로 바뀌었어요. 상대에게 고를 자리가 생겨요.'},
 {match:/편한 대로|편한대로|알아서/,mode:'say',title:'자유 이용권, 범위는 어디까지?',a:'원하는 걸 골라도 난 정말 괜찮아.',b:'혹시 이미 원하는 답이 있나?',why:'선택권을 줘도 무엇을 골라도 되는지는 서로 다르게 상상할 수 있어요.',alt:'둘 다 좋아. 네가 끌리는 걸로 하자.',after:'허용되는 선택지가 보이니 눈치로 채워야 할 부분이 줄어요.'},
 {match:/알겠|알았|^응[.! ]*$/,mode:'say',title:'마침표가 한마디를 보탰다?',a:'확인했으니까 바로 답했어.',b:'확인이구나. 그런데 대화는 여기까지인가?',why:'짧은 답은 바쁜 사람에게는 빠른 배려이고, 기다리던 사람에게는 문이 닫히는 소리일 수 있어요.',alt:'응, 알겠어. 알려줘서 고마워.',after:'무엇을 받아들였는지와 별개로, 상대가 알려준 수고도 들리네요.'},
 {match:/(?:회의|미팅).{0,25}(?:끝|마친|마치|이후|조용|따로).{0,22}(?:따로|의견|보냈|얘기|말했)|따로.{0,6}의견/,mode:'action',title:'왜 하필 회의가 끝난 뒤?',a:'다들 있을 때보다 정리해서 따로 말하고 싶었어.',b:'그때 말했으면 같이 이야기할 수 있었는데!',why:'조용히 말할 자리를 배려한 사람과, 다 같이 들을 기회를 기대한 사람은 같은 타이밍을 다르게 읽을 수 있어요.',alt:'회의 중에 “정리해서 끝나고 보낼게요”라고 했다면?',after:'침묵 뒤의 계획이 보였을 거예요. 따로 보낸 의견이 덜 갑작스러워져요.'},
 {match:/(?:이모[지티]|하트|공감.{0,4}버튼).{0,10}(?:남|누|달|보|찍)|(?:하트|이모지)만/,mode:'action',title:'작은 하트 하나, 마침표 하나?',a:'읽었고 고마웠다는 표시로 눌렀어.',b:'공감해 준 건가, 답은 나중에 온다는 건가?',why:'반응을 건넨 사람은 답을 마쳤다고, 받은 사람은 대답이 아직 오지 않았다고 느낄 수 있어요.',alt:'이모지 뒤에 “저녁에 이어서 얘기하자”를 보탰다면?',after:'다음 대화가 남았다는 게 보이니 기다릴지 말지 덜 애매해져요.'},
 {match:/(?:약속|일정).{0,12}(?:취소|미뤘|미루)|다음 날짜.{0,10}(?:안|않|없)/,mode:'action',title:'다음 약속은 누구 차례?',a:'서로 여유가 생기면 다시 잡으면 되지.',b:'취소한 쪽에서 먼저 날짜를 꺼내주면 좋겠어.',why:'둘 다 만날 생각이어도 다음 제안을 누가 맡을지 따로 합의한 적이 없을 수 있어요.',alt:'취소하면서 다음 주 토요일을 먼저 물었다면?',after:'만날 마음과 다음 행동이 함께 보여요. 상대가 눈치로 채울 부분이 하나 줄었어요.'}
];
function compactQuote(input,limit=34){
 const text=input.trim().replace(/\s+/g,' ');
 return text.length>limit?text.slice(0,limit-1)+'…':text;
}
// Rules match observable cues. A secondary cue can supply additional context.
const localReadings=[
 {altBy:'listener',negRx:/안\s*(?:해|했|하|줘|줬|와|오)|없|못|않|무응답|아무\s*말/,rx:/읽씹|안읽씹|답(?:장|변)?(?:을|이|은|도)?\s*(?:안\s*(?:해|했|하|줘|줬|오)|없|못\s*(?:했|했어|하)|하지\s*않|오지\s*않)|연락(?:이|을)?\s*(?:없|안\s*(?:와|오|했|하))|읽고.{0,8}(?:아무\s*말|무응답)/,title:'답장 자리만 비어 있는 날',a:'지금 바로 이어갈 말을 못 찾았을 수도 있어.',b:'읽은 건지, 답을 기다려야 하는 건지 모르겠어.',why:'한쪽엔 잠깐의 보류가 다른 쪽엔 긴 기다림이 될 수 있어요. 답이 없는 이유까지는 이 장면에 나오지 않아요.',alt:'지금 답하기 어려우면 나중에 편할 때 알려줘.',after:'재촉처럼 들릴 여지를 줄이고 다음 답의 여유를 줬어요.'},
 {rx:/다시\s*(?:해|하|만들|작성)|고쳐|수정(?:해|하|할|을)|보완|틀렸|잘못했|지적했/,title:'수정을 부탁한 걸까, 평가한 걸까?',a:'손보면 좋겠는 부분을 말하고 싶었어.',b:'한 부분 얘기일까? 내가 한 작업 전부일까?',why:'수정 범위가 빠지면 부탁한 사람은 한 군데를, 듣는 사람은 완성물 전체를 떠올릴 수 있어요.',alt:'좋은 부분은 살리고 여기 한 군데만 같이 볼까?',after:'고칠 범위가 들리니 처음부터 다시 해야 할지 짐작하는 수고가 줄어요.'},
 {rx:/어깨.{0,5}(?:두드|토닥)|우산.{0,10}(?:두고|건네|줬|씌|빌려)|챙겨\s*(?:줬|주|줌)|가져다\s*(?:줬|주)|도와\s*(?:줬|주었|주고)|대신.{0,10}(?:해\s*줬|해줬)/,title:'말 대신 건넨 마음?',a:'필요해 보여서 손이 먼저 갔어.',b:'고마워. 나를 살펴보고 있었나?',why:'건넨 쪽은 가벼운 도움을, 받은 쪽은 특별히 챙겨준 순간을 기억할 수 있어요.',alt:'필요할 것 같아서 챙겼어. 써도 좋아.',after:'도움을 건넨 까닭을 한마디 보탰어요.'},
 {rx:/말(?:을|이)?\s*(?:끊|잘랐)|끼어들|가로챘|말하는데.{0,9}(?:중간|갑자기)/,title:'같은 순간에 말문이 열렸다',a:'생각이 사라지기 전에 보태고 싶었을 수도 있어.',b:'아직 내 문장이 끝나지 않았는데!',why:'말하고 싶은 순간과 듣고 싶은 순서가 어긋났을 수 있어요.',alt:'하던 얘기 마저 듣고 내 생각도 보태도 돼?',after:'대화에 끼어들 차례를 서로 정할 틈이 생겼어요.'},
 {rx:/말(?:도|이|을)?\s*없|말없이|침묵|아무\s*말.{0,6}(?:안|않|없)|조용(?:해|히|했)/,title:'조용한 쪽의 자막은?',a:'먼저 생각을 정리하고 싶었을지도 몰라.',b:'생각 중일까, 여기서 대화를 끝내고 싶은 걸까?',why:'침묵에는 마침표가 없어요. 시간을 갖는 중인지 대화를 마친 건지 밖에서는 구별하기 어려워요.',alt:'조금 생각한 다음에 이어서 말할게.',after:'같은 침묵이어도 다음 대화가 있다는 표시가 생겨요.'},
 {kind:'delay',rx:/늦(?:었|게|을|는|어)|늦장|지각|한참\s*(?:뒤|후|있다)|기다리게/,title:'두 사람 시계가 달랐던 날',a:'내 쪽에선 이 정도면 괜찮다고 생각했을까?',b:'중간에 한마디만 있었으면 마음이 달랐을 텐데.',why:'걸린 시간과 그동안 소식이 있었는지는 서로 다른 문제예요. 상대는 기다린 시간보다 기약이 없었던 순간을 기억할 수 있어요.',alt:'예상보다 늦어져. 언제쯤일지 다시 알려줄게.',after:'기다리는 사람이 다음 소식을 예상할 수 있게 됐어요.'},
 {rx:/차갑|무뚝뚝|단답|딱딱|대답.{0,5}짧|한마디만|대꾸/,title:'짧은 답에 빈칸이 생겼다',a:'필요한 말만 담았다고 생각했을 수도 있어.',b:'목소리까지 짧아진 기분인데?',why:'내용이 짧을수록 표정과 억양은 듣는 쪽이 채워 넣게 돼요.',alt:'지금 조금 바빠서 짧게 답할게. 이야기는 듣고 있어.',after:'짧은 표현의 사정을 덧붙였어요.'},
 {negRx:/못/,rx:/싫(?:어|다)|어려울\s*(?:것|거)|못\s*(?:갈|가|해|할)|거절(?:했|하|한)|부담/,title:'거절한 건 어느 부분일까?',a:'지금 어려운 부분을 말해두고 싶어.',b:'이번 일만 어려운 걸까, 다음에도 그럴까?',why:'이번 제안과 관계 전체가 한 문장 안에서 겹쳐 들릴 수 있어요.',alt:'이번에는 어려워. 가능한 때가 생기면 말해줄게.',after:'이번 선택이 어디까지인지 더 잘 들려요.'},
 {rx:/고맙|고마워|감사|덕분|수고(?:했|하셨|했어)|잘했|멋지|멋졌|칭찬|대단해/,title:'기억에 남은 건 어느 부분?',a:'좋았다는 마음부터 전하고 싶었어.',b:'그중에서 뭐가 특히 좋았을까?',why:'건넨 쪽의 감탄 한마디에 듣는 쪽은 나름의 구체적인 장면을 붙일 수 있어요.',alt:'어떤 부분이 좋았는지 한 가지만 더 이야기할게.',after:'칭찬이 향한 곳이 더 또렷해져요.'},
 {rx:/미안|사과(?:를|했|할|하)|섭섭|서운|속상|화났|기분.{0,4}(?:상|나빴)/,title:'그때 마음이 아직 남았을까?',a:'그때 느낀 마음을 알아줬으면 해.',b:'먼저 듣는 게 좋을까, 이유를 설명할까?',why:'마음을 이야기하는 순간에 바로 해명이 돌아오면, 두 사람은 서로 다른 질문에 답하는 셈일 수 있어요.',alt:'먼저 네가 어떻게 느꼈는지 듣고 싶어.',after:'설명하기 전에 감정을 들을 자리를 뒀어요.'},
 {rx:/맨날|매번|항상|또\s*(?:왜|그래|그랬|그러|늦|잊)|원래\s*(?:그래|그렇|이렇)/,title:'오늘 얘기에 지난번이 끼어들었다',a:'비슷한 일이 떠올라서 같이 말했어.',b:'오늘 한 일로 평소의 나까지 정해진 기분이야.',why:'반복을 나타내는 표현은 대화의 범위를 지난 일들로 넓혀요.',alt:'오늘 그 순간에 내가 어떻게 느꼈는지 얘기할게.',after:'대화의 범위를 그때의 한 장면으로 좁혔어요.'},
 {rx:/나중에|다음에|언젠가|좀\s*이따|미뤘|미루자/,title:'‘다음’이 언제쯤일까?',a:'지금보다 괜찮은 때를 찾고 싶었어.',b:'구체적인 때가 있을까, 그냥 인사였을까?',why:'나중이라는 말에 두 사람이 떠올리는 시간표가 다를 수 있어요.',alt:'내일 저녁에 다시 얘기해도 될까?',after:'흐릿했던 다음 장면에 시간이 생겼어요.'},
 {rx:/같이\s*(?:갈|가자|하자|할|먹|볼)|함께|초대|불러\s*줬|만날래|먹을래/,title:'같이하자는 말의 온도',a:'함께하고 싶어서 일단 문을 열었어.',b:'가볍게 물은 걸까, 꼭 오면 좋겠다는 걸까?',why:'제안과 기대는 한마디에 같이 담기기도 해요. 고를 여지가 얼마나 있는지 사람마다 다르게 느낄 수 있어요.',alt:'같이하면 좋겠어. 너 편한 쪽으로 알려줘.',after:'기대와 선택권을 한 줄씩 나눠 말했어요.'},
 {altBy:'listener',negRx:/안\s*받|마주치지|못\s*본/,rx:/인사.{0,6}(?:피하|피했|안\s*받|지나)|눈.{0,4}(?:피했|피하|마주치지)|못\s*본\s*척|고개.{0,4}(?:돌리|돌렸)|외면|그냥\s*지나/,title:'시선이 빗나간 순간',a:'다른 데 정신이 가 있었을 수도 있어.',b:'나를 봤을까? 모른 척한 걸까?',why:'시선의 방향만으로는 상대가 어디까지 알아차렸는지 확인하기 어려워요.',alt:'아까 지나갈 때 혹시 나 봤어?',after:'의도를 미리 붙이지 않고 본 장면만 꺼냈어요.'},
 {rx:/괜찮(?:아|아요|다고|다|은)|^(?:아냐[, ]*|아니[, ]*|이제\s*)?됐(?:어|어요)(?:[.! ]|$)|상관\s*없/,title:'‘괜찮아’에는 여백이 있다',a:'우선 부담을 덜어주고 싶었을지도 몰라.',b:'정말 괜찮은지 한 번 더 물어봐도 될까?',why:'배려해서 한 대답과 있는 그대로의 대답은 겉모양이 같을 때가 있어요.',alt:'지금은 괜찮아. 바뀌면 내가 말해줄게.',after:'나중에 마음이 달라져도 말할 자리가 생겨요.'},
 {rx:/먼저.{0,5}(?:퇴근|들어갈|갈게)|칼퇴|퇴근.{0,5}(?:해도|할게)|먼저\s*가(?:볼게|봐도|도\s*돼)/,title:'먼저 자리를 뜬다는 말',a:'내 일정을 미리 알려주고 싶었어.',b:'인사일까, 함께 마무리할 일이 남았다는 신호일까?',why:'자리를 뜨는 시간과 맡은 일을 어디까지 끝냈는지는 다른 정보예요. 듣는 쪽은 둘을 이어서 생각할 수 있어요.',alt:'내 몫은 여기까지 해뒀어. 오늘은 먼저 갈게.',after:'일정과 인수인계를 함께 들려줬어요.'},
 {rx:/천천히|급한\s*(?:건|거|일은|것은)\s*아니|서두르지|시간\s*날\s*때/,title:'여유는 얼마만큼일까?',a:'재촉하고 싶지 않아서 여유를 뒀어.',b:'오늘 안에? 아니면 이번 주 안에?',why:'속도를 낮춰도 된다는 말과 기한이 언제인지는 별개의 정보예요.',alt:'금요일까지 편한 시간에 해줘.',after:'예시로 기한을 보태니 속도를 스스로 정하기 쉬워졌어요.'},
 {rx:/한숨|고개.{0,4}(?:저었|끄덕)|팔짱|자리.{0,3}(?:옮겼|떴)|등.{0,3}돌렸/,title:'몸짓 한 번의 자막',a:'그 순간 몸이 먼저 움직였을 수도 있어.',b:'내 말에 대한 반응일까, 그냥 그때 나온 동작일까?',why:'두 일이 연달아 일어나면 하나가 다른 하나의 대답처럼 보일 수 있어요. 무엇을 보고 반응했는지는 아직 열려 있어요.',altBy:'listener',alt:'방금 내 얘기를 듣고 떠오른 게 있어?',after:'몸짓을 단정하지 않고 그 순간을 가볍게 물어봤어요.'},
 {rx:/메뉴|뭐\s*먹|아무거나|먹고\s*싶은|골라\s*(?:봐|줘)|네가\s*(?:골라|정해)/,title:'고르라는 말, 범위는 어디까지?',a:'네 취향을 먼저 듣고 싶었어.',b:'정말 내가 고르면 돼? 빼고 싶은 것도 있을까?',why:'선택을 맡긴다는 말에는 좋아하지 않는 선택지가 숨어 있을 수 있어요.',alt:'나는 두 가지 다 좋아. 네가 더 끌리는 걸로 하자.',after:'어디까지 골라도 되는지 한 발 또렷해졌어요.'},
 {rx:/농담|장난|ㅋㅋ|ㅎㅎ|놀렸|놀리|웃(?:으며|으면서|었)/,title:'웃음의 타이밍은 같았을까?',a:'조금 가볍게 넘기고 싶었을까?',b:'나랑 같이 웃는 건지, 내 얘길 웃는 건지 궁금해.',why:'웃음의 대상과 타이밍이 서로에게 다르게 보일 수 있어요.',alt:'분위기를 풀고 싶었어. 너한테는 어떻게 들렸어?',after:'내 웃음이 상대에게 어떻게 들렸는지 물어봤어요.'}
];
// "취소하지 않았어", "말을 끊지 않고", "약속을 안 취소했어": the cue happened the other way round.
function negated(text,match,rule){
 // "같이 안 갈래?", "가지 않을까?" are invitations, not denials.
 if(/(?:래|까)\s*[?？!.~]*\s*$/.test(text))return false;
 const rest=text.slice(match.index+match[0].length),before=text.slice(0,match.index);
 if(/^[가-힣]{0,4}\s*(?:지|진|지는|지도)\s*(?:않|못|말(?:아|고|라|자|지))/.test(rest))return true;
 if(/^[가-힣]{0,4}(?:\s+말)?\s+(?:안|못)\s*(?:했|해|하|한|할|줬|줘)/.test(rest))return true;
 if(/(?:^|\s)(?:안|못)\s*$/.test(before))return true;
 if(rule?.negRx?.test(match[0]))return false;
 return /(?:^|\s)(?:안|못)\s*[가-힣]+$/.test(match[0]);
}
// First occurrence of a cue that is not negated.
function liveMatch(text,rx,rule){
 const g=new RegExp(rx.source,rx.flags.includes('g')?rx.flags:rx.flags+'g');
 for(const m of text.matchAll(g))if(!negated(text,m,rule))return m;
 return null;
}
function matchedWords(text,match){
 const tail=text.slice(match.index+match[0].length).match(/^[가-힣A-Za-z0-9]{1,12}/);
 return match[0]+(tail?tail[0]:'');
}
function readScene(mode,input,people){
 const text=input.trim().replace(/\s+/g,' ');
 const quoted=text.match(/[“"'‘]([^”"'’\n]{2,180})[”"'’]/);
 const focus=quoted&&mode!=='action'?quoted[1]:text;
 const noDelay=/늦지\s*않|안\s*늦|늦은\s*(?:게|건)\s*아니/.test(focus);
 const cueMatches=localReadings.map(rule=>({rule,match:liveMatch(focus,rule.rx,rule)})).filter(x=>x.match&&!(noDelay&&x.rule.kind==='delay'));
 const known=scenes.find(s=>s.mode===(mode==='action'?'action':'say')&&liveMatch(focus,s.match,s));
 const best=cueMatches[0];
 let data;
 if(known){data={...known,custom:false};}
 else if(best){data={...best.rule,custom:false,why:'‘'+compactQuote(matchedWords(focus,best.match),20)+'’에 귀를 기울여 봤어요. '+best.rule.why};}
 else{
   const piece=compactQuote(focus.split(/[.!?。？！]\s+/)[0]||focus);
   const action=mode==='action',asking=!action&&/[?？]|할까|일까|나요|줄래|줄까|니$|냐$/.test(focus);
   const listenerElement=people?.listenerElement;
   const listenerLens={목:'다음에는 내가 뭘 하면 좋을까?',화:'그때 표정까지 보고 싶어.',토:'바로 앞에 무슨 일이 있었지?',금:'어느 부분을 가리킨 걸까?',수:'잠깐, 이 여운을 어떻게 읽을까?'};
   data={custom:true,title:action?'같은 행동을 두 자리에서 보면':asking?'질문에 담긴 기대는?':'같은 문장, 다른 자막',
    a:action?'그때 내가 먼저 눈여겨본 게 있었을지도.':asking?'답을 듣고 싶었어. 어떤 답까지 기대했을까?':'내 머릿속에는 앞뒤 이야기가 이어져 있었어.',
    b:asking?'답만 말하면 될까, 내 생각도 궁금한 걸까?':(listenerLens[listenerElement]||'그 순간을 어떻게 받아들이면 좋을까?'),
    why:'“'+piece+'”'+(action?'에서 보이는 건 행동이에요. 직전 상황을 함께 놓으면 배려였는지 습관이었는지 다르게 읽힐 수 있어요.':asking?'라는 질문은 사실을 확인하는 말로도, 대화를 더 이어가고 싶은 신호로도 들릴 수 있어요.':'라는 말에서 둘이 같은 장면을 떠올렸는지가 갈림길이에요. 앞뒤 맥락에 따라 다른 자막을 붙일 수 있어요.'),
    altBy:action?'listener':'actor',alt:action?'아까 그때 어떤 상황이었어?':asking?'네 생각도 듣고 싶어서 물어봤어.':'내가 염두에 둔 건 아까 그 장면이었어.',
    after:'맥락을 한 줄 보태서 서로의 짐작을 확인하는 장면으로 바꿔봤어요.'};
 }
 const extra=known?cueMatches.find(x=>!known.match.test(x.match[0])&&x.rule.title!==data.title):cueMatches[1];
 if(extra)data.extra='‘'+compactQuote(matchedWords(focus,extra.match),18)+'’도 함께 들려요. '+extra.rule.why;
 if(data.custom&&focus.length>4){
  const hinge=focus.match(/(?:했는데|었는데|았는데|였는데|인데|했지만|그런데|그러더니|하더니|했더니|하고 나서|하자마자)\s*([^.!?。？！]{2,80})/);
  if(hinge){data.title='앞 장면과 뒤 장면 사이';data.b='“'+compactQuote(hinge[1],23)+'” 쪽이 나는 더 기억에 남아.';data.why+=' 특히 뒤에 나온 “'+compactQuote(hinge[1],28)+'”가 앞 장면의 반응이었는지 생각해볼 수 있어요.';}
  else if(!quoted&&!/[?？]/.test(focus)&&mode!=='action'){data.b='“'+compactQuote(focus,18)+'”라는 말이 귀에 남아. '+data.b;}
 }
 if(people){
  const words={목:'다음 행동',화:'대화의 온도',토:'앞뒤 사정',금:'구체적인 표현',수:'말 뒤의 여운'};
  data.lens=people.listenerName+' 캐릭터는 '+words[people.listenerElement]+'에 귀를 기울이는 설정이에요.';
 }
 return data;
}
function elementCounts(chart){
 const counts={목:0,화:0,토:0,금:0,수:0};let total=0;
 for(const [key] of pillarOrder){
  const pair=chart?.[key];if(!pair)continue;
  counts[elements[Math.floor(stems.indexOf(pair[0])/2)]]++;
  counts[branchElements[branches.indexOf(pair[1])]]++;total+=2;
 }
 return {counts,total};
}
/* Apparent solar longitude (Meeus low-precision solar coordinates).
   Compare both ends of the uncertainty interval so a near-term birth never
   silently chooses one side of a pillar transition. */
function solarSeason(utcMillis) {
 const t=(utcMillis/dayMs+2440587.5-2451545)/36525;
 const rad=Math.PI/180;
 const longitude=280.46646+t*(36000.76983+0.0003032*t);
 const anomaly=(357.52911+t*(35999.05029-0.0001537*t))*rad;
 const center=(1.914602-t*(0.004817+0.000014*t))*Math.sin(anomaly)
   +(0.019993-0.000101*t)*Math.sin(2*anomaly)+0.000289*Math.sin(3*anomaly);
 const apparent=longitude+center-0.00569-0.00478*Math.sin((125.04-1934.136*t)*rad);
 const monthIndex=Math.floor(mod(apparent-315,360)/30);
 const local=new Date(utcMillis+9*3600000);
 let year=local.getUTCFullYear();
 if(local.getUTCMonth()<2 && monthIndex>=10)year--;
 const cycle=mod(year-4,60);
 return {year:stems[cycle%10]+branches[cycle%12],month:stems[(2*(cycle%5)+2+monthIndex)%10]+branches[(2+monthIndex)%12]};
}
function yearMonthPillars(stamp,time) {
 const start=stamp-9*3600000;
 const minute=time?Number(time.slice(0,2))*60+Number(time.slice(3)):0;
 const margin=3*3600000;
 const early=solarSeason(start+minute*60000-margin);
 const late=solarSeason(start+(time?minute:1439)*60000+margin);
 return {year:early.year===late.year?early.year:'',month:early.month===late.month?early.month:''};
}
const elementColors={목:'#92c79d',화:'#fc8265',토:'#eab564',금:'#d2d1dc',수:'#87c8d3'};
const colorNames={목:'풀잎 초록',화:'산호빛 빨강',토:'꿀빛 노랑',금:'은빛 회색',수:'물빛 파랑'};
const shapes=['동글이','새싹','물방울','네모','조약돌'];
const moods=['방긋','윙크','깜짝','눈웃음','시크'];
function pickLook(){return {shape:Math.floor(Math.random()*shapes.length),mood:Math.floor(Math.random()*moods.length),color:''};}
function lookOf(p){
 let seed=2166136261;for(const ch of p.id)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
 const a=p.look||{};
 return {shape:Number.isInteger(a.shape)&&a.shape>=0&&a.shape<shapes.length?a.shape:seed%shapes.length,
 mood:Number.isInteger(a.mood)&&a.mood>=0&&a.mood<moods.length?a.mood:Math.floor(seed/17)%moods.length,
 color:typeof a.color==='string'&&/^#[0-9a-f]{6}$/i.test(a.color)?a.color:''};
}
const roles={
 갑:['먼저 판을 펴는 기획자','좋은 생각이 들면 일단 첫 삽부터 떠요.','작게 한 번 해볼까?'],
 을:['틈새를 잘 찾는 정원사','막힌 길을 보면 그 옆에 난 샛길부터 살펴요.','이쪽으로 돌아가 보면 어때?'],
 병:['리액션이 빠른 응원단장','좋아하는 게 나오면 표정에 자막이 떠요.','오, 나 지금 진짜 신났어!'],
 정:['작은 기색을 읽는 등불지기','다들 웃고 있을 때 살짝 조용해진 사람을 챙겨요.','아까 그 얘기, 좀 더 듣고 싶어.'],
 무:['흔들릴 때 중심 잡는 캠프장','계획이 꼬여도 다 같이 잠깐 쉬어 갈 자리를 만들어요.','우선 앉자. 어디서부터 풀까?'],
 기:['실속을 챙기는 도시락 담당','큰 응원 한마디 대신 필요한 걸 미리 챙겨 둬요.','혹시 몰라서 하나 더 가져왔어.'],
 경:['핵심을 콕 짚는 편집자','이야기가 길어질 때 중요한 한 줄을 골라내요.','딱 한 가지만 먼저 정해보자.'],
 신:['디테일을 줍는 수집가','평소와 조금 달라진 단어나 표정을 금세 줍곤 해요.','방금 그 표현, 되게 좋았어.'],
 임:['다른 길도 보는 탐험가','답이 하나로 모일 때 다른 가능성을 슬쩍 꺼내요.','잠깐, 거꾸로 보면 어떨까?'],
 계:['여운을 듣는 라디오 DJ','대화가 끝난 뒤에도 마음에 걸린 한마디를 다시 틀어 봐요.','그때 말한 거, 이런 뜻이었어?']
};
const rhythm={
 목:'다음에 함께 해볼 일을 꺼낼 때 신이 나는 설정이에요.',화:'마음에 들면 한 박자 빠르게 반응하는 설정이에요.',
 토:'결정하기 전에 앞뒤 사정을 한 번 챙기는 설정이에요.',금:'표현이 애매하면 한 단어만 딱 집어 되묻는 설정이에요.',수:'조금 기다렸다가 생각을 들려주는 설정이에요.'
};
const branchElements=['수','토','목','목','토','화','화','토','금','금','토','수'];
function characterRole(ch){const [title,summary,line]=roles[ch.day[0]];return {title,summary,line,tempo:rhythm[branchElements[branches.indexOf(ch.day[1])]]};}
const pins={stem:{갑:'甲',신:'辛'},branch:{묘:'卯',오:'午',신:'申'}};
const pillarOrder=[['year','연주'],['month','월주'],['day','일주'],['hour','시주']];
function needleReading(ch){
 const hits=[],missing=[];let seen=0;
 for(const [key,label] of pillarOrder){
   const pillar=ch[key];if(!pillar){missing.push(label);continue;}seen+=2;
   for(const [index,map] of [pins.stem,pins.branch].entries()){
     const han=map[pillar[index]];if(han)hits.push({key,label,position:index?'지지':'천간',letter:pillar[index],han});
   }
 }
 return {hits,seen,missing};
}
const needleVoices={
 '甲':['시작점을 콕 짚는 눈','이야기가 산으로 갈 때 첫 단추를 찾아주는 역할이에요.','우리 처음에 뭘 하려고 했지?'],
 '辛':['디테일을 콕 집는 눈','한 끗 차이를 알아보고 짧은 말로 표시해 두는 역할이에요.','방금 바꾼 단어, 그게 더 좋아.'],
 '卯':['작은 기색을 읽는 눈','대답하기 직전의 잠깐 멈춤도 대화의 일부로 읽는 역할이에요.','지금 생각 중이야? 더 기다릴게.'],
 '午':['반응이 빠른 한마디','떠오른 것을 바로 말해서 장면의 온도를 바꾸는 역할이에요.','오, 이 부분 눈에 띈다!'],
 '申':['어긋난 조각을 맞추는 눈','다들 지나친 차이를 발견하고 질문 하나를 보태는 역할이에요.','여기만 조금 다른데, 의도한 거야?']
};
function leadPin(reading){return reading.hits.find(h=>h.key==='day')||reading.hits[0];}
function needleVoice(ch,reading){const hit=leadPin(reading);if(hit)return needleVoices[hit.han];const r=characterRole(ch);return [r.title,r.summary,r.line];}
function needleSummary(ch,r){if(r.hits.length){const lead=leadPin(r);const title=needleVoices[lead.han][0];return lead.han+'에서 떠올린 역할은 ‘'+title+'’'+josa(title,'이에요/예요')+'.';}return (r.missing.length?'확인한 기둥에서는':'네 기둥에서는')+' 현침살 글자가 보이지 않아요. 이 장면은 ‘'+characterRole(ch).title+'’'+josa(characterRole(ch).title,'으로/로')+' 읽어봐요.';}
function pairReading(myChart,theirChart){
 const m=needleReading(myChart),f=needleReading(theirChart);
 const myLead=leadPin(m),theirLead=leadPin(f);
 let caption;
 if(myLead&&theirLead)caption=myLead.han===theirLead.han?'같은 곳에 시선이 닿는 둘':'서로 다른 디테일을 줍는 둘';
 else if(myLead||theirLead)caption='한쪽이 콕 짚으면, 다른 쪽은 어떻게 들을까?';
 else caption='같은 문장에 달아보는 서로의 자막';
 const myRole=needleVoice(myChart,m),theirRole=needleVoice(theirChart,f);
 const exchange=myRole[2]===theirRole[2]?'같은 대사가 나왔네요. 서로 먼저 물어볼 차례를 양보하다가 동시에 입을 열지도요.':
 myLead&&theirLead?'두 사람 모두 눈에 띄는 부분을 말해보는 장면이에요. 어디가 먼저 눈에 들어왔는지 짚어주면, 지적처럼 들렸던 말도 관심으로 들릴 수 있어요.':
   theirLead?'상대의 짧은 지적이 귀에 남았다면 “어떤 점이 눈에 띄었어?” 하고 물어봐요. 칭찬을 줄여 말한 장면일 수도 있어요.':
   myLead?'내가 먼저 차이를 짚을 때는 마음에 든 부분도 같이 꺼내봐요. 상대가 내 의도를 덜 짐작해도 돼요.':
   '서로 다른 대사를 한 줄씩 읽어봐요. 먼저 떠올린 게 질문인지, 응원인지에서 이 장면의 분위기가 달라져요.';
 return {caption,myRole,theirRole,exchange};
}

const elementHabits={
 목:['새 가지','처음 만난 자리에서 “다음에는 뭐 해볼까?” 하고 말을 건네요.','계획부터 꺼내면 상대는 벌써 참석하기로 한 줄 알 수도 있어요.'],
 화:['불씨','반가운 사람을 보면 목소리부터 한 톤 올라가요.','내가 신나서 빨리 답하면 상대는 자기 말이 끝난 줄 알 수도 있어요.'],
 토:['흙길','오랜만에 만난 사람에게 지난번에 하던 일이 어찌 됐는지 물어요.','챙겨서 또 물은 일을 상대는 재촉으로 들을 수도 있어요.'],
 금:['작은 종','설명이 길어지면 머릿속에 마지막 한 문장을 남겨요.','정성껏 고른 짧은 대답이 상대 귀에는 무심하게 들릴 수도 있어요.'],
 수:['물결','헤어지고 돌아가는 길에 아까의 표정을 문득 떠올려요.','속으로 오래 곱씹은 말을 상대는 처음 듣는다는 걸 잊기 쉬워요.']
};
function chartPortrait(chart){
 const {counts,total}=elementCounts(chart);
 const peak=Math.max(...Object.values(counts));
 const leaders=elements.filter(element=>counts[element]===peak);
 return {habit:elementHabits[chart.element],counts,total,leaders,peak};
}

// Each card is authored. The element of the period sets a theme relative
// to the character's day stem. The day's branch supplies the small prompt.
const periodThemes=[
 {day:['말이 겹치는 날','둘이 동시에 “나도!” 하고 입을 열면, 이번엔 뒷이야기를 먼저 들어봐요.'],
  month:['함께 쓰는 달력','혼자 해오던 일 하나에 동행을 구해봐요. 같은 걸 좋아해도 각자 기다리던 순간은 다를 수 있어요.']},
 {day:['꺼내면 자라는 한마디','속으로만 해둔 칭찬이 있나요? 오늘은 마음에 들었던 딱 한 장면을 골라 건네봐요.'],
  month:['초안을 보여주는 달','아직 끝내지 못한 작은 일을 한 사람에게 살짝 보여줘요. 어느 부분에서 눈이 반짝이는지 지켜보는 재미가 있어요.']},
 {day:['정할 수 있는 한 가지','“아무거나”가 두 번 오가면 원하는 것 하나만 꺼내봐요. 메뉴든 만나는 시간이든 좋아요.'],
  month:['약속의 크기를 줄이는 달','계속 미뤄온 약속이 떠오르면 반나절 대신 커피 한 잔을 제안해봐요. 둘 다 기꺼이 낼 수 있는 시간이 얼마인지 들어봐요.']},
 {day:['쉼표를 챙기는 날','뜻밖의 부탁에 바로 답하기 어렵다면 “언제까지 알려주면 돼?” 하고 한 박자 벌어봐요.'],
  month:['내 속도를 알려주는 달','누군가와 보폭이 안 맞는다면 이번 달에 편한 연락 시간 하나를 먼저 말해봐요. 기다리는 쪽에도 실마리가 생겨요.']},
 {day:['도움을 받아보는 날','누가 한 손 보태면 “괜찮아”가 나오기 전에 잠깐 멈춰봐요. 오늘은 한 가지쯤 부탁해도 괜찮겠죠.'],
  month:['안부를 돌려주는 달','지난번에 나를 챙겨준 사람을 떠올려봐요. 고마웠던 그때 이야기를 꺼내면 의외의 뒷이야기를 들을지도 몰라요.']}
];
const dailyPrompts=[
 '잠들기 전 떠오른 안부 하나를 적어두기','말없이 도와준 일 하나를 찾아 고맙다고 하기',
 '먼저 가보고 싶던 곳 하나를 꺼내보기','말 없던 사람에게 조용히 차례 건네기',
 '약속 하나의 시간과 장소를 또렷이 정해보기','보내려던 답장을 소리 내서 한 번 읽기',
 '마음에 든 순간에 바로 한마디 하기','함께 쓰는 자리 하나를 살짝 정리하기',
 '늘 쓰는 인사말을 한 번 바꿔보기','좋았던 이유를 한 단어 더 붙여보기',
 '나중에 보자던 사람에게 가능한 날 하나 건네기','오늘 오래 남은 말을 한 줄 적어두기'
];
function periodReading(chart,period,now=new Date()){
 const korea=new Date(now.getTime()+9*3600000);
 const iso=korea.toISOString();
 const stamp=Date.UTC(korea.getUTCFullYear(),korea.getUTCMonth(),korea.getUTCDate());
 const index=dayCycleIndex(stamp);
 const monthly=period==='month';
 const pillar=monthly?yearMonthPillars(stamp,iso.slice(11,16)).month:stems[index%10]+branches[index%12];
 const monthText=korea.getUTCFullYear()+'년 '+(korea.getUTCMonth()+1)+'월';
 const dateText=monthly?monthText:monthText+' '+korea.getUTCDate()+'일';
 if(!pillar)return {dateText,pillar,title:'절기가 넘어가는 중',story:'이달의 글자가 바뀌는 무렵이에요. 두 기운이 만나는 동안은 월간 카드를 잠시 접어둘게요. 오늘의 운세는 지금도 볼 수 있어요.'};
 const visiting=Math.floor(stems.indexOf(pillar[0])/2);
 const offset=mod(visiting-elements.indexOf(chart.element),5);
 const [title,story]=periodThemes[offset][monthly?'month':'day'];
 const basis='일간 '+chart.day[0]+'('+chart.element+') · '+(monthly?'지금의 월주 ':'오늘의 일주 ')+pillar+'('+elements[visiting]+')';
 return {dateText,pillar,title,story,basis,prompt:monthly?'':dailyPrompts[index%12]};
}
