// 교사 검토 전 분석 초안. 시험 프로젝트만 허용하며 기존 content의 다른 키를 보존한다.
import { missingWorkFields } from '../lib/work-completeness.mjs';
const viewer='https://ibook.vivasam.com/CBS_iBook/936/contents/index.html';
const rights='원문 미수록. 화면 표시·저장·외부 AI 전송의 권리 및 학교 이용 조건을 각각 교사가 확인하기 전에는 원문을 사용하지 않음.';
const card=(title,detail)=>({title,detail});
const records=[
{title:'관내분실',author:'김초엽',cards:null,characters:['지민: 어머니의 마인드를 찾는 딸','은하: 지민의 어머니; 마인드를 통해 이전 삶을 다시 살펴볼 대상'],events:['지민이 도서관에서 어머니의 마인드를 찾는 과정을 따라간다.','어머니의 삶과 모녀 관계에 대한 이해의 변화를 검토한다.'],settings:['마인드를 보관하는 미래의 도서관; 마인드의 자아와 의식 여부는 논쟁적인 설정'],keywords:['마인드','관내분실','기억','관계','이해'],questions:['지민이 자료를 통해 새로 알게 되는 사실은 무엇이며 그 사실은 어머니를 이해하는 방식에 어떤 영향을 줄까?','마인드를 어떻게 해석할 수 있을까? 근거와 가정을 구별해 보자.'],source:'https://www.yes24.com/Product/Goods/74261416',location:'『우리가 빛의 속도로 갈 수 없다면』(허블, 2019) 수록 목록; 교과서 쪽 미확인'},
{title:'산속에서',author:'나희덕',genre:'서정 갈래',form:'현대시',cards:[card('상황','화자는 어두운 산속에서 경험한 어려움을 돌아본다.'),card('표현','산과 어둠, 먼 불빛의 이미지가 시적 상황을 드러낸다.'),card('생각할 거리','불빛이 걷는 이에게 주는 의미를 근거를 들어 해석한다.')],characters:['산속에서 밤을 맞은 경험을 성찰하는 화자'],events:['낯선 어둠 속에서 작은 불빛과 지붕의 의미를 새롭게 인식한다.','먼 불빛이 길을 계속 걷게 하는 힘이 될 수 있음을 생각한다.'],settings:['밤의 산속과 멀리 보이는 불빛; 고립과 도움의 의미는 해석이다.'],keywords:['산','어둠','불빛','길','희망'],questions:['산의 크기와 작은 지붕의 대비는 어떤 효과를 낼까?','불빛의 역할을 자신의 경험과 연결하되 작품 속 근거로 설명해 보자.'],source:'https://ebook.gangnam.go.kr/opms/v2/book_detail.asp?eancode=B5550005012100',location:'시집 『그 말이 잎을 물들였다』 수록 목록; 교과서 쪽 미확인'},
{title:'연필로 쓰기',author:'정진규',genre:'서정 갈래',form:'산문시',cards:[card('소재','연필로 쓰고 지울 수 있다는 성질을 삶에 연결한다.'),card('표현','산문 형태와 반복되는 표현이 생각의 흐름과 리듬을 만든다.'),card('생각할 거리','고쳐 쓰기와 용서의 관계를 다양한 관점에서 살펴본다.')],characters:['삶과 타인에 대한 태도를 성찰하는 시적 화자'],events:['화자가 연필로 쓰고 지울 수 있는 삶을 생각한다.','서로의 잘못을 지우고 용서하고자 하는 바람을 드러낸다.'],settings:['글쓰기와 삶을 연결하는 사유의 상황; 구체적 장소는 단정하지 않음'],keywords:['연필','지움','고쳐 쓰기','용서','사랑'],questions:['연필의 지울 수 있는 성질은 삶에 관한 어떤 생각으로 이어질까?','같은 표현의 반복과 산문 형식이 의미 전달에 어떤 효과를 줄까?'],source:'https://www.culture.go.kr/portal/cltKnw/artCont/view.do?cdVal=H&knwldgClsfCd=H731&knwldgClsfSubCd=&knwldgSn=8603&menuNo=200022',location:'문화포털 정진규 항목: 시집과 산문시 경향; 교과서 쪽 미확인'},
{title:'결혼',author:'이강백',genre:'극 갈래',form:'단막 희곡',cards:[card('인물과 상황','남자는 빌린 물건을 이용해 여자와 만난다.'),card('무대 표현','소품과 제한된 시간은 상황의 변화를 무대에서 드러낸다.'),card('생각할 거리','소유와 관계를 둘러싼 서로 다른 해석을 비교한다.')],characters:['남자: 물건을 빌려 여자와 만나는 인물','여자: 남자와 만나는 인물','하인: 빌린 물건을 회수하는 인물'],events:['남자는 집과 물건을 빌려 여자 앞에서 부자 행세를 한다.','빌린 물건을 돌려주며 소유와 관계의 의미를 묻는다.'],settings:['빌린 집을 표현하는 무대와 제한된 대여 시간'],keywords:['대여','소유','시간','관계','우화'],questions:['소품이 회수되는 순서와 무대 효과는 극의 갈등을 어떻게 드러낼까?','남자의 행동을 어떤 서로 다른 관점으로 평가할 수 있을까?'],source:'https://www.newstomato.com/ReadNews.aspx/ReadNews.aspx?no=761345',location:'작품 및 공연 소개; 교과서 쪽과 수록 범위 미확인'},
{title:'화단',author:'이태준',genre:'교술 갈래',form:'현대 수필',cards:[card('관찰','글쓴이는 노인의 화단과 그곳의 화초를 관찰한다.'),card('대조','인위적으로 가꾼 식물과 저절로 자라는 봉선화를 비교한다.'),card('생각할 거리','자연을 가꾸는 행위와 자연미에 대한 관점을 검토한다.')],characters:['글쓴이: 화단을 관찰하고 생각을 드러내는 사람','노인: 여러 화초를 공들여 가꾸는 사람'],events:['노인이 가꾼 화초를 보고 글쓴이가 자신의 느낌을 밝힌다.','인공적으로 꾸민 식물과 저절로 자란 봉선화의 아름다움을 대조한다.'],settings:['노인이 가꾸는 화단과 그 주변; 정확한 장소는 교과서 확인 필요'],keywords:['화단','봉선화','인공','자연미','대조'],questions:['노인과 글쓴이가 식물을 바라보는 관점은 어떻게 다를까?','대조되는 대상의 묘사는 글쓴이의 생각을 어떻게 드러낼까?'],source:'https://www.youtube.com/watch?v=eOkqn_XgqCA',location:'비상 공통국어1 작품 해설 영상 설명; 전체 영상 및 교과서 쪽 미확인'},
{title:'광화문, 겨울, 불꽃, 나무',author:'이문재',genre:'서정 갈래',form:'현대시',cards:[card('장면','겨울 저녁 광화문의 불 밝힌 가로수를 바라본다.'),card('표현','빛과 어둠의 대비, 의인화와 역설적 이미지로 장면을 형상화한다.'),card('생각할 거리','화려한 도시의 빛과 자연의 관계를 살펴본다.')],characters:['도시의 겨울나무를 관찰하는 시적 화자'],events:['전구를 단 가로수의 화려함을 바라본다.','밤에도 밝은 도시와 겨울나무를 연결하며 자연과 문명에 관한 생각을 드러낸다.'],settings:['겨울 저녁 광화문 네거리'],keywords:['광화문','겨울나무','불빛','어둠','교란'],questions:['화려한 빛의 이미지가 시의 후반부에서 어떻게 다르게 읽힐까?','「화단」과 비교해 자연을 바라보는 관점과 갈래별 표현을 설명해 보자.'],source:'https://k-knowledge.kr/srch/read.jsp?id=268723886',location:'국립국어원 우리말샘 자료: 시와 2001년 발표; 교과서 쪽 미확인',year:2001,period:'2000년대'},
{title:'길',author:'윤동주',genre:'서정 갈래',form:'현대시',cards:[card('상황','화자는 잃어버린 것을 찾으려 길을 나선다.'),card('표현','길과 담, 하늘 등의 이미지가 탐색과 성찰을 드러낸다.'),card('생각할 거리','잃은 것과 길의 의미를 작품을 근거로 해석한다.')],characters:['잃어버린 것을 찾으며 스스로를 성찰하는 화자'],events:['무엇인가를 잃은 화자가 길을 걷는다.','찾는 행위를 통해 자기 탐색의 의미를 생각한다.'],settings:['담과 길이 나타나는 시적 공간; 특정 장소로 단정하지 않음'],keywords:['길','상실','탐색','자아','성찰'],questions:['화자가 찾는 것의 의미를 어떻게 해석할 수 있을까?','길과 담의 이미지가 화자의 상황을 어떻게 표현할까?'],source:'https://www.jne.go.kr/upload/sse/na/bbs_374/ntt_5140465/doc_754d8648-12fb-451c-bf03-f554ce1ddcfd1742a8796b11681.pdf',location:'전남교육청 공통국어 자료의 「길」 해석; 비상 교과서 3단원, 쪽 미확인',unit:'3. 소통으로 엮는 삶'}
];
const base=new URL(process.env.SUPABASE_URL||'');
if(base.protocol!=='https:'||base.hostname!=='mwaswnytzcoasriduqeo.supabase.co')throw Error('지정된 시험 DB만 허용');
const key=process.env.SUPABASE_SECRET_KEY;if(!key)throw Error('서버 키 필요');
const headers={apikey:key,...(key.startsWith('sb_secret_')?{}:{authorization:`Bearer ${key}`})};
const request=async(path,options={})=>{const r=await fetch(base.origin+'/rest/v1/'+path,{...options,headers:{...headers,...options.headers},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(`DB HTTP ${r.status}`);return r.json()};
const rows=await request('literary_works?select=*&limit=1000');
const norm=x=>String(x||'').replace(/\s/g,'');
for(const item of records){
 const matches=rows.filter(r=>norm(r.title)===norm(item.title)&&norm(r.author)===norm(item.author));
 if(matches.length>1)throw Error(`중복 작품: ${item.title}`);
 const row=matches[0];const old=row?.content||{};
 const reference=old.textbook_reference||{book:'2022 개정 비상교육 공통국어1 (박영민)',unit:item.unit||'1. 네 가지 빛깔로 만나는 문학',kind:'본문',source:viewer,location:'교과서 쪽 미확인'};
 const content={...old,cards:old.cards||item.cards,characters:item.characters,events:item.events,settings:item.settings,keywords:item.keywords,questions:item.questions,evidence:[{source:item.source,location:item.location,checked_by:'AI 조사; 담당 교사 미확인',checked_at:'2026-11-27',status:'교육용 분석 초안; 교과서 발췌 범위 및 근거 교사 확인 필요'}],rights_note:rights,textbook_reference:reference,analysis_review:{status:'교사 검토 전 AI 초안',checked_by:'AI 조사; 담당 교사 미확인',checked_at:'2026-11-27',note:'사실·해석 및 수록 범위와 자료 이용 조건을 교사가 확인해야 함. 원문 인용 없음.'}};
 if(missingWorkFields(content).length)throw Error('필드 누락: '+item.title);
 const data={content,...(item.genre?{genre:item.genre}:{}),...(item.form?{form:item.form}:{}),...(item.year?{publication_year:item.year}:{}),...(item.period?{period:item.period}:{})};
 if(row){
  // 이미 분석이 등록된 항목을 덮어쓰지 않는다.
  if(['characters','events','settings','keywords','questions','evidence','rights_note'].some(k=>old[k]))throw Error('기존 분석 존재: '+item.title);
  const saved=await request('literary_works?id=eq.'+row.id,{method:'PATCH',headers:{'content-type':'application/json',prefer:'return=representation'},body:JSON.stringify(data)});
  if(saved.length!==1)throw Error('저장 확인 실패: '+item.title);
 }else{
  const saved=await request('literary_works',{method:'POST',headers:{'content-type':'application/json',prefer:'return=representation'},body:JSON.stringify({...data,title:item.title,author:item.author,category:'교과서 수록'})});
  if(saved.length!==1)throw Error('추가 확인 실패: '+item.title);
 }
 console.log('저장:',item.title);
}
