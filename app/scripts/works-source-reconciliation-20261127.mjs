// 첨부 분석의 주장과 검토 사항을 별도 메타데이터로 보존한다. 원문 인용은 저장하지 않는다.
const sources={
 '관내분실':{publication_note:'2018년 수상작품집 수록; 최초 발표 연도는 별도 확인 필요. 『우리가 빛의 속도로 갈 수 없다면』(허블, 2019)에도 수록.',form_note:'SF 단편소설',people_note:'지민, 어머니 은하, 도서관 사서; 서술 시점의 정확한 범위는 원문 확인 필요.',plot_note:'분실된 마인드를 찾는 과정에서 어머니의 생애와 관계를 탐색한다. 마인드를 단순한 기억 데이터로 환원하는 해석과 의식 여부는 논쟁적이다.',terms:['마인드','관내분실','인덱스','기억','소외'],question:'기술 발전이 기억과 애도 방식에 어떤 변화를 가져올 수 있을까?',issues:['첨부 문서의 전지적/제한적 시점 병기는 원문 검토 필요.']},
 '산속에서':{publication_note:'『그 말이 잎을 물들였다』(1994) 수록으로 제시됨; 최초 발표 연도는 별도 확인 필요.',form_note:'현대시',people_note:'산속에서 밤을 맞은 경험을 돌아보는 화자.',plot_note:'어두운 산속에서 먼 불빛과 작은 지붕이 주는 위안을 인식하고 계속 걸어갈 힘을 생각한다. 연대는 해석이다.',terms:['불빛','어둠','길','기다림','연대'],question:'화자의 어두운 산속 경험이 불빛의 의미를 어떻게 바꾸는가?',issues:['첨부 질문의 인용 문장은 원문과의 일치를 확인하지 못해 직접 인용하지 않음.']},
 '연필로 쓰기':{publication_note:'시집 『연필로 쓰기』(영언문화사, 1984) 출간; 개별 작품의 최초 발표 연도는 별도 확인 필요.',form_note:'산문시',people_note:'연필로 쓰는 행위를 통해 삶을 성찰하는 화자.',plot_note:'지우고 고쳐 쓸 수 있는 연필의 성질을 용서와 사랑, 삶의 유한성에 관한 해석으로 연결한다.',terms:['연필','지우개','여백','겸허','성찰'],question:'연필로 쓰는 행위에 어떤 삶의 가치를 부여할 수 있을까?',issues:['첨부 문서의 만년필과의 구체적 대조는 확인한 작품 자료에서 확인되지 않아 사실로 단정하지 않음.']},
 '결혼':{publication_note:'1974년 작품으로 소개됨. 첨부 문서의 단막극 선집 발표 서지와 최초 발표는 별도 확인 필요.',form_note:'우화적 단막 희곡',people_note:'남자, 여자, 빌린 물건을 회수하는 하인.',plot_note:'남자가 물건을 빌려 여자와 만나고, 빌린 물건이 회수되는 과정에서 소유와 관계의 의미를 묻는다. 여자가 결혼을 받아들이는 결말은 전체 작품 해설에 근거하며 교과서 수록 범위는 미확인.',terms:['소유','대여','시간','진실','우화'],question:'대여한 소품이 회수되는 행위는 소유에 대한 어떤 생각을 드러낼까?',issues:['남자를 사기꾼이라고 단정하기보다 부자 행세라는 행동과 그에 대한 평가를 구분.']},
 '화단':{publication_note:'첨부 문서는 『무서록』(박문서관, 1941) 수록으로 제시함; 판본과 작품 최초 발표는 별도 확인 필요.',form_note:'현대 수필',people_note:'화단을 관찰하는 글쓴이와 화초를 가꾸는 노인.',plot_note:'인위적으로 가꾼 식물과 저절로 자란 봉선화의 대비를 통해 자연미를 성찰한다.',terms:['화단','화초','관조','순리','여백'],question:'글쓴이와 노인의 식물 가꾸기에 대한 관점을 비교하면 자연과 인간의 관계를 어떻게 생각할 수 있을까?',issues:['첨부 문서의 글쓴이가 자신의 성북동 집에서 화단을 가꾸었다는 설명은 확인한 작품 자료와 일치하지 않아 반영하지 않음.','사후 70년 경과 및 권리 소멸은 확인되지 않아 단정하지 않음.']},
 '광화문, 겨울, 불꽃, 나무':{publication_note:'국립국어원 자료는 2001년 1월 『현대 문학』 발표를 제시함. 첨부 문서의 2004년은 시집 수록 관련 서지로 제시되었으나 판본 확인 필요.',form_note:'서정 갈래 현대시',people_note:'겨울 저녁 광화문의 가로수를 관찰하는 화자.',plot_note:'전구로 장식된 겨울나무의 화려함과 밤의 풍경을 관찰하며 자연과 도시 문명의 관계를 성찰한다. 생태계 교란과 문명 비판은 해석이다.',terms:['불꽃 나무','이상한 광합성','교란','어둠','권력'],question:'밝게 장식된 겨울나무의 모습은 도시의 빛과 자연의 관계에 대해 어떤 생각을 하게 하는가?',issues:['첨부 문서의 봄에 관한 직접 인용은 확인한 작품 자료에서 확인되지 않아 수록하지 않음.']}
};
const base=new URL(process.env.SUPABASE_URL||'');if(base.protocol!=='https:'||base.hostname!=='mwaswnytzcoasriduqeo.supabase.co')throw Error('지정된 시험 DB만 허용');
const key=process.env.SUPABASE_SECRET_KEY;if(!key)throw Error('서버 키 필요');
const headers={apikey:key,...(key.startsWith('sb_secret_')?{}:{authorization:`Bearer ${key}`})};
async function request(path,options={}){const r=await fetch(base.origin+'/rest/v1/'+path,{...options,headers:{...headers,...options.headers},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('DB HTTP '+r.status);return r.json()}
const rows=await request('literary_works?select=id,title,content&order=id.asc&limit=1000');
for(const [title,details] of Object.entries(sources)){
 const matches=rows.filter(r=>r.title.replace(/\s/g,'')===title.replace(/\s/g,''));if(matches.length!==1)throw Error('작품 식별 실패: '+title);
 const row=matches[0],old=row.content||{};
 const content={...old,attachment_analysis:{document:'전체 6개 작품 미등록 항목 보완 및 구조화 정리.pdf',status:'첨부 분석 대조 기록; 교사 확인 전',checked_at:'2026-11-27',...details,rights_review:'첨부의 교육 목적 이용 허용 및 화단의 보호기간 만료 주장은 확인되지 않음. 화면 표시·저장·외부 AI 전송을 각각 학교 기준과 권리 상태에 따라 확인.'}};
 const saved=await request('literary_works?id=eq.'+row.id,{method:'PATCH',headers:{'content-type':'application/json',prefer:'return=representation'},body:JSON.stringify({content})});if(saved.length!==1)throw Error('저장 실패: '+title);console.log('대조 기록 저장:',title);
}
