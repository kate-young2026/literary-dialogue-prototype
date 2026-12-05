// Only reviewed prompts reach students. The model selects IDs, never prose.
export const prompts = [
  '자료에서 이 생각과 연결할 수 있는 부분은 무엇인가요?',
  '이 주제를 다른 관점에서 바라보면 어떤 생각이 드나요?',
  '다른 가능성을 가정한다면 어떤 결과를 생각할 수 있을까요?',
  '지금 생각에 반대하는 입장은 어떤 근거를 들 수 있을까요?',
  '앞서 이야기한 내용과 비교하면 생각이 어떻게 달라졌나요?',
  '자료에서 더 자세히 살펴보고 싶은 표현은 무엇인가요?',
  '이 주제를 다르게 해석할 가능성은 무엇일까요?',
  '생각을 설명하기 위해 어떤 자료가 더 필요할까요?',
  '이 문제에서 중요하게 생각하는 가치는 무엇인가요?',
  '지금까지 나눈 관점 중 더 탐색하고 싶은 것은 무엇인가요?',
  '자료를 읽으며 궁금해진 점은 무엇인가요?',
  '생각의 근거가 되는 표현을 어디에서 찾을 수 있을까요?',
  '가능한 여러 관점 중에서 어떤 관점이 가장 궁금한가요?',
  '자료에서 인상 깊은 부분을 하나 골라 이야기해 볼까요?',
  '그 부분을 고른 이유는 무엇인가요?',
  '생각을 바꿀 만한 다른 근거가 있을까요?',
  '질문을 더 살펴보기 위해 무엇부터 확인하면 좋을까요?',
  '자료에서 찾은 근거와 자신의 해석을 어떻게 구분할 수 있을까요?',
  '아직 판단하기 어려운 부분은 무엇인가요?',
  '지금까지의 생각을 뒷받침할 표현은 무엇인가요?'
];
const introductions={explore:'함께 생각해 봐요.',stuck:'천천히 생각해도 괜찮아요.',off_topic:'관심 있는 이야기를 들려줘서 고마워요. 수업 질문과도 연결해 볼게요.'};
export function safeChatReply(raw, material, previous, turn) {
  const used=new Set(previous.flatMap(text=>prompts.map((p,i)=>text.endsWith(p)?i:-1).filter(i=>i>=0)));
  let choice;
  try {choice=JSON.parse(raw);} catch {choice={};}
  const requested=Number.isInteger(choice.prompt_id)?choice.prompt_id-1:-1;
  const available=prompts.map((_,i)=>i).filter(i=>!used.has(i));
  const fallbackPool=available.length?available:prompts.map((_,i)=>i);
  const selected=requested>=0&&requested<prompts.length&&!used.has(requested)?requested:fallbackPool[(turn-1)%fallbackPool.length];
  const intro=Object.hasOwn(introductions,choice.mode)?introductions[choice.mode]:introductions.explore;
  return intro+' '+prompts[selected];
}
