const {EdgeTTS}=require('node-edge-tts');
const line='문학작품 속 인물과 대화하기 과정영상입니다.';
(async()=>{await new EdgeTTS({voice:'ko-KR-SunHiNeural',lang:'ko-KR',rate:'-5%',timeout:60000}).ttsPromise(line,'public/process-intro.mp3');console.log('intro generated');})().catch(e=>{console.error(e);process.exit(1)});
