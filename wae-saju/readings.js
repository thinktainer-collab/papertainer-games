'use strict';

// Offsets follow the cycle 목 → 화 → 토 → 금 → 수. Column 0 is equal polarity.
const tenGodNames=[
 ['비견','겁재'],['식신','상관'],['편재','정재'],['편관','정관'],['편인','정인']
];
function tenGod(dayStem,otherStem){
 const me=stems.indexOf(dayStem),other=stems.indexOf(otherStem);
 const group=mod(Math.floor(other/2)-Math.floor(me/2),5);
 return tenGodNames[group][(me+other)%2];
}
const godStories={
 비견:{title:'내 옆에 의자 하나 더',word:'동행',lead:'나와 보폭이 비슷한 사람을 떠올려봐요. 혼자 결정할 때는 쉬웠던 일도, 둘이 나란히 걸으면 서로 무엇을 중요하게 여기는지 보이거든요.',question:'같이 해도 각자 골랐으면 하는 한 가지는 뭘까?'},
 겁재:{title:'같은 걸 원할 때의 내 표정',word:'역할 나누기',lead:'둘이 동시에 “내가 할게”라고 했다면 꽤 재미있는 출발이에요. 둘 다 욕심나는 자리인지, 아무도 안 맡을까 봐 손을 든 건지에 따라 다음 말이 달라져요.',question:'내가 먼저 손든 건 하고 싶어서였을까, 비어 보여서였을까?'},
 식신:{title:'손에 익은 것을 건네는 해',word:'꾸준한 표현',lead:'설명은 서툴러도 손이 먼저 기억하는 일이 있죠. 매번 잘하려는 마음을 조금 덜고, 내가 즐겨 하는 일을 남도 맛볼 수 있을 만큼만 꺼내봐요.',question:'칭찬을 못 들어도 한 번 더 해보고 싶은 일은 뭘까?'},
 상관:{title:'내 식대로 고친 한 줄',word:'다르게 말하기',lead:'다들 그냥 쓰는 표현인데 나만 영 입에 안 붙는 말이 있을지도 몰라요. 고쳐 쓰고 싶은 그 지점에 내가 만들고 싶은 변화가 숨어 있을 수 있어요.',question:'“왜 이렇게 하지?” 다음에 어떤 제안을 붙여볼까?'},
 편재:{title:'뜻밖의 제안 앞에서',word:'기회 살피기',lead:'예정에 없던 초대가 오면 재미와 번거로움이 같이 따라와요. 당장 답하기 전에 무엇이 마음을 움직였는지 이름 붙여보면, 진짜 만나고 싶은 기회가 보일 수 있어요.',question:'이 제안에서 내가 놓치기 아까운 건 정확히 뭘까?'},
 정재:{title:'내가 지키고 싶은 몫',word:'살림의 기준',lead:'큰 행운보다 매주 되풀이되는 작은 선택을 눈여겨보는 해로 읽어요. 돈을 어디에 썼는지와 시간을 어디에 썼는지를 나란히 놓으면 꽤 다른 이야기가 보일지도요.',question:'쓰고 나서도 오래 기분이 좋은 것은 뭘까?'},
 편관:{title:'예고 없이 차례가 돌아오면',word:'우선순위',lead:'급한 부탁을 받으면 어디까지 내 몫인지 생각할 겨를도 없이 움직이곤 하죠. 이번에는 첫 답장에 “제일 급한 게 어느 부분이야?”를 넣는 장면을 상상해봐요.',question:'당장 할 일과 오늘 정하기만 할 일을 나누면 어떨까?'},
 정관:{title:'믿고 맡긴다는 말의 무게',word:'약속과 역할',lead:'“네가 맡아주면 좋겠어”라는 말이 칭찬처럼 들린 뒤 부담이 따라올 때가 있어요. 어떤 결과를 기대하는지 먼저 맞춰두면 믿음이 혼자 짊어질 짐으로 변하는 순간을 알아차릴 수 있어요.',question:'맡기 전에 서로 같은 그림을 보고 있는지 어떻게 알아볼까?'},
 편인:{title:'곁길에서 주운 단서',word:'관점 바꾸기',lead:'딴생각처럼 보였던 호기심이 오래된 질문을 풀어줄 때가 있어요. 올해는 엉뚱한 자료 한 장을 남겨두고, 언젠가 어디에 연결되는지 살펴보는 이야기예요.',question:'요즘 부탁받지도 않았는데 자꾸 찾아보게 되는 건 뭘까?'},
 정인:{title:'배워 둔 것이 편이 되는 해',word:'배움과 도움',lead:'예전에 누군가 건넨 조언이 한참 뒤에야 이해되는 순간이 있죠. 이제 이해한 부분을 내 말로 바꿔보면, 도움을 받던 내가 어느새 설명해주는 쪽에 서 있을지도 몰라요.',question:'지금 들으면 다르게 들릴 옛 조언이 있을까?'}
};
const annualTopics=[
 {work:'둘이 한 일을 한 사람이 발표하게 되는 순간을 떠올려봐요. 시작할 때 서로 끝까지 맡고 싶은 부분을 한 가지씩 고르면, 마무리할 때 공을 나누는 말도 자연스러워져요.',
  money:'함께 즐기는 데 쓴 돈과 나 혼자 아끼는 데 쓴 돈을 한 번 나란히 적어봐요. 누구 기준에 맞춰 지출할 때 유독 마음이 불편했는지 돌아볼 수 있어요.',
  home:'휴일에 다 같이 있고 싶다는 마음과 각자 쉬고 싶다는 마음이 한집에 있을 수 있어요. 같이 먹을 한 끼만 정하고 나머지 시간은 각자 고르는 장면을 떠올려봐요.',
  rhythm:'비교가 시작되는 순간을 살펴봐요. 남이 몇 번 했는지보다 내가 다시 하고 싶어진 때를 기록하면 리듬이 한결 선명해져요.'},
 {work:'머릿속에만 있는 아이디어라면 한 사람이 써볼 수 있는 크기로 꺼내봐요. “어때?”보다 “어디서 처음 멈췄어?”라고 물으면 다음에 고칠 곳이 또렷해져요.',
  money:'만들어 보고 싶은 일이 생기면 처음 한 번 해보는 비용과 매번 들어갈 비용을 다른 줄에 적어봐요. 어느 쪽이 부담스러운지 알아야 즐겁게 이어갈 크기도 보여요.',
  home:'고마움을 마음속으로 길게 생각했어도 가족에게 들린 건 “응” 한 음절일 수 있어요. 이번에는 어떤 행동이 좋았는지 장면 하나를 붙여줘요.',
  rhythm:'결과가 잘 나온 날에만 기록하면 쉬어야 했던 날이 사라져요. 즐겁게 손이 간 날과 멈추고 싶었던 날을 같이 남겨봐요.'},
 {work:'새 제안이 들어온 순간 누구와 무엇을 주고받게 되는지부터 그려봐요. 재미있어도 내가 계속 감당할 일이 모호하다면, 한 번만 함께 해보는 조건을 말해볼 수 있어요.',
  money:'생활비에서 반복되는 지출 하나를 골라 마지막으로 기꺼이 쓴 때를 떠올려봐요. 액수가 같아도 만족한 이유가 다르면 다음 선택의 기준도 달라져요.',
  home:'집에서 바꾸고 싶은 것이 겹치면 각자 가장 불편했던 순간 하나씩을 말해봐요. 같은 공간을 보면서도 한 사람은 동선을, 다른 사람은 함께 있는 시간을 떠올릴 수 있어요.',
  rhythm:'한 가지를 더 들이는 날에는 무엇 하나를 덜어도 좋은지 돌아봐요. 비어 있는 저녁 한 칸도 내가 아끼는 자원일 수 있어요.'},
 {work:'역할이 커지면 일을 잘하는 것과 모든 결정을 혼자 하는 것이 뒤섞이기 쉬워요. 내 판단이 필요한 때와 중간 공유만 받으면 되는 때를 동료와 미리 나눠봐요.',
  money:'같이 결정할 비용이 있다면 각자 걱정하는 항목을 먼저 꺼내봐요. 한 사람은 총액을, 다른 사람은 매달 빠져나갈 금액을 보고 있을 수 있어요.',
  home:'집안일을 한 사람이 오래 맡으면 다른 사람은 그 일의 시작점을 놓치기 쉬워요. 무엇을 했느냐와 함께 무엇을 미리 기억해야 했는지도 이야기해봐요.',
  rhythm:'달력에 약속을 하나 더 넣기 전, 앞뒤에 준비하고 돌아오는 시간까지 그려봐요. 이미 바쁜 주를 알아보는 작은 단서가 돼요.'},
 {work:'오래 써온 방법에서 한 군데만 골라 처음 배우는 사람에게 설명해봐요. 설명하다 말이 길어지는 부분이 바로 내가 새로 정리하고 싶은 지점일 수 있어요.',
  money:'배우고 싶은 것이 생기면 결제하기 전에 어디에 한 번 써볼지 떠올려봐요. 그 장면이 생생하면 어떤 자료나 도구가 필요한지도 고르기 쉬워져요.',
  home:'가까운 사람이 고민을 털어놓을 때는 내가 아는 답부터 꺼내기 쉬워요. “같이 방법을 찾을까, 오늘은 그냥 들어줄까?” 하고 필요한 도움을 먼저 물어봐요.',
  rhythm:'새로운 걸 많이 받아들인 날에는 가장 기억에 남은 한 줄만 적어봐요. 가져갈 것 하나를 고르는 일도 배움의 일부가 돼요.'}
];
const workHabits={
 비견:'옆자리 사람이 같은 문제를 어떻게 푸는지 보면 내 방식도 더 또렷해져요. 각자 초안을 만든 뒤 서로 바꿔 읽으면, 누가 먼저 답을 냈는지보다 어디서 생각이 갈렸는지가 보여요.',
 겁재:'“그건 내가 해볼래”라는 마음이 올라오면 무엇에 끌렸는지 들어봐요. 일을 빠르게 맡는 힘이 있는 만큼, 동료가 맡아보고 싶던 조각도 한 번 물어볼 수 있어요.',
 식신:'한 번 크게 보여주는 자리보다 몇 번이고 손보는 과정에 눈길이 갈 수 있어요. 전과 후를 한 장씩 남겨두면 남에게 내 수고를 설명할 말이 생겨요.',
 상관:'“늘 이렇게 해왔어”라는 말에 질문이 떠오르는 역할이에요. 바꿀 곳만 짚으면 듣는 사람이 움찔할 수 있으니 살리고 싶은 점을 먼저 골라봐요.',
 편재:'흩어진 재료와 사람을 보고 함께 만들 거리를 떠올리는 역할이에요. 제안을 넓히는 데 신이 난 날에는 누가 실제로 어느 부분을 맡을지도 마지막에 적어봐요.',
 정재:'누락된 준비물이나 반복되는 비용을 먼저 알아차리는 역할이에요. 세세히 적은 목록을 건넬 때는 상대가 가장 먼저 봐야 할 한 줄도 표시해줘요.',
 편관:'시간이 부족하면 어디부터 손댈지 재빨리 고르는 역할이에요. 다급한 표정 때문에 동료까지 서두른다면, 지금 급한 이유를 한 문장으로 들려줘요.',
 정관:'약속한 기준을 오래 기억하는 역할이에요. 처음 배우는 사람이 같은 기준을 알고 있다고 짐작하기 쉬우니, 실제로 만족했던 예시 하나를 같이 보여줘요.',
 편인:'서로 상관없어 보이는 자료에서 공통점을 발견하는 역할이에요. 결론이 엉뚱하게 들리는 순간에는 처음 단서와 마지막 생각 사이의 한 칸을 들려줘요.',
 정인:'도움을 받아 익힌 내용을 남도 배울 수 있는 말로 다시 정리하는 역할이에요. 설명을 하기 전에 상대가 어디까지 해봤는지 물으면 이미 아는 부분을 건너뛸 수 있어요.'
};
const seasonCues={
 봄:'막 시작한 모임에서 누가 먼저 말을 꺼낼지 기다리는 순간',여름:'여럿의 아이디어가 한꺼번에 쏟아지는 순간',
 가을:'흩어져 있던 의견을 한 문장으로 정리해야 하는 순간',겨울:'대화가 끊긴 뒤 한 박자 늦게 속마음이 나오는 순간'
};
function birthSeason(chart){
 if(!chart.month)return '';
 const index=branches.indexOf(chart.month[1]);
 return ['봄','여름','가을','겨울'][Math.floor(mod(index-2,12)/3)];
}
function deepPortrait(chart){
 const role=characterRole(chart),dayStem=chart.day[0];
 const season=birthSeason(chart);
 const monthGod=chart.month?tenGod(dayStem,chart.month[0]):'';
 const element=branchElements[branches.indexOf(chart.day[1])];
 const privateLines={
  목:'내일 할 일을 제안했는데 상대는 오늘 일을 더 얘기하고 싶었을 수 있어요. 다음 계획으로 넘어가기 전에 “아까 하던 얘기, 더 있어?” 하고 한 번 돌아봐요.',
  화:'첫 반응이 강하면 나중에 마음이 바뀌어도 처음 표정만 기억될 수 있어요. 시간이 지나 든 생각을 한 줄 더 건네면 대화가 이어져요.',
  토:'정성껏 앞뒤를 챙기는 사이 상대는 대답을 기다렸을 수 있어요. “잠깐 정리하고 있어”라는 짧은 예고도 친절하게 들려요.',
  금:'한 단어를 정확히 짚으려 했는데 상대는 그 단어만 평가받는 느낌일 수 있어요. 그 말이 왜 귀에 남았는지도 덧붙여봐요.',
  수:'속으로 여러 번 이어간 대화라도 상대가 들은 건 마지막 한마디예요. 생각이 어디서 시작됐는지를 한 문장만 먼저 들려줘요.'
 };
 return [
  {label:'타고난 기질',heading:role.title,paragraphs:[
   chart.day+'일주의 '+dayStem+'에서 빌려온 대사는 “'+role.line+'”예요. '+role.summary,
   season?'태어난 달의 지지 '+chart.month[1]+josa(chart.month[1],'은/는')+' 명리의 계절로 '+season+'에 들어요. 이 캐릭터를 '+seasonCues[season]+'에 놓아보면 그 대사가 어떻게 들릴까요?':'태어난 달이 절기 경계에 걸려 있어요. 여기서는 확실히 읽을 수 있는 일주의 대사에서 시작해요.']},
  {label:'일과 배움',heading:monthGod?'일할 때 꺼내는 카드 · '+monthGod:'일하는 나를 떠올리는 질문',paragraphs:monthGod?[
   '일간 '+dayStem+josa(dayStem,'과/와')+' 월간 '+chart.month[0]+'의 관계를 '+monthGod+josa(monthGod,'이라고/라고')+' 불러요. 이 풀이에서 가져온 단어는 ‘'+godStories[monthGod].word+'’'+josa(godStories[monthGod].word,'이에요/예요')+'.',
   workHabits[monthGod]]:[
   '월간을 확정하기 어려워요. 대신 평소에 손이 먼저 가는 일을 하나 떠올려봐요. 누가 시켜서 한 일과 끝난 뒤에도 다시 떠오른 일은 같았나요?',role.summary]},
  {label:'가까운 관계',heading:'내 대사는 상대 귀에 어떻게 들릴까?',paragraphs:[
   '일주의 두 번째 글자 '+chart.day[1]+'에서 '+element+'의 대화 리듬을 빌렸어요. '+role.tempo,
   privateLines[element]]}
 ];
}
const monthPrompts=[
 '새해 약속 중 지금도 기대되는 것 하나를 골라봐요.','기다리던 답장이 있다면 어떤 말을 듣고 싶은지 적어봐요.',
 '처음 만나는 사람에게 내가 자주 맡는 역할을 소개해봐요.','손이 잘 안 가는 일을 같이 시작할 사람을 떠올려봐요.',
 '고마웠던 사람에게 어떤 순간이 고마웠는지 말해봐요.','상반기에 해 본 일 중 한 번 더 해보고 싶은 일을 골라봐요.',
 '휴일 하루를 어떻게 보내고 싶은지 각자 한 문장씩 써봐요.','늘 가는 길에서 한 번쯤 들르고 싶던 곳을 정해봐요.',
 '미뤄둔 약속 하나를 이번 달 달력에 올려봐요.','올해 들은 칭찬 중 아직 기억나는 말을 꺼내봐요.',
 '마무리하고 싶은 일 하나에서 마지막 한 동작을 정해봐요.','한 해 동안 내 편이 되어준 사람에게 한 장면을 들려줘요.'
];
function nextKoreanYear(now=new Date()){
 return new Date(now.getTime()+9*3600000).getUTCFullYear()+1;
}
function yearTheme(chart,year){
 // July lies well inside the saju year that starts at 입춘.
 const pillar=solarSeason(Date.UTC(year,6,15,3)).year;
 const god=tenGod(chart.day[0],pillar[0]);
 return {year,pillar,god,...godStories[god]};
}
function annualReading(chart,year){
 const theme=yearTheme(chart,year);
 const group=tenGodNames.findIndex(pair=>pair.includes(theme.god));
 const topics=annualTopics[group];
 const monthGod=chart.month?tenGod(chart.day[0],chart.month[0]):'';
 const workNote=monthGod?(monthGod===theme.god
  ? '태어난 달의 천간에서도 '+monthGod+josa(monthGod,'이/가')+' 나와요. 평소 손에 익은 방식을 내년의 낯선 일에 한 번 써보는 장면으로 읽을 수 있어요.'
  : '태어난 달에서 가져온 단어는 ‘'+godStories[monthGod].word+'’, 내년의 단어는 ‘'+theme.word+'’'+josa(theme.word,'이에요/예요')+'. 익숙한 방식으로 시작하더라도 두 번째 단어를 떠올리면 어떤 선택이 달라질까요?'):'';
 const homeElement=branchElements[branches.indexOf(chart.day[1])];
 const yearElement=branchElements[branches.indexOf(theme.pillar[1])];
 const yearVoice={
  목:'다음엔 뭐 해볼까?',화:'방금 그거 좋았어!',토:'우리 일단 앉아서 얘기할까?',
  금:'딱 한 가지만 먼저 정할까?',수:'잠깐, 네 생각도 더 듣고 싶어.'
 };
 const homeNote='일지 '+chart.day[1]+'('+homeElement+')'+josa(homeElement,'과/와')+' 내년의 지지 '+theme.pillar[1]+'('+yearElement+')'+josa(yearElement,'을/를')+' 대사로 옮겨봤어요. '+
  (homeElement===yearElement?'둘의 첫 대사가 겹치네요. “'+yearVoice[homeElement]+'” 같은 말을 하고도 떠올린 장면은 어디가 다를까요?':
  '내 입에 익은 “'+yearVoice[homeElement]+'” 옆에 “'+yearVoice[yearElement]+'”를 놓아보면 대화가 어디로 이어질까요?');
 const months=monthPrompts.map((prompt,index)=>{
  // A Gregorian month may contain two solar months. Show a clearly labeled sample.
  const {month}=solarSeason(Date.UTC(year,index,15,3));
  const god=tenGod(chart.day[0],month[0]);
  return {number:index+1,pillar:month,god,word:godStories[god].word,question:godStories[god].question,prompt};
 });
 return {theme,topics,workNote,homeNote,months,years:Array.from({length:5},(_,index)=>yearTheme(chart,year+index))};
}
