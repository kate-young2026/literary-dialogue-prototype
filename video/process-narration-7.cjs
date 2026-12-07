const {EdgeTTS}=require('node-edge-tts');
const line='GitHub 저장소에 작업을 누적하고, 커밋과 체크리스트로 변경 이력을 남겼습니다. GitHub Pages에는 정적 미리보기를 배포하고, 실제 서버 기능과 구분해 안내했습니다.';
(async()=>{await new EdgeTTS({voice:'ko-KR-SunHiNeural',lang:'ko-KR',rate:'-5%',timeout:60000}).ttsPromise(line,'public/process-narration-7.mp3');console.log('Generated 7');})().catch(e=>{console.error(e);process.exit(1)});
