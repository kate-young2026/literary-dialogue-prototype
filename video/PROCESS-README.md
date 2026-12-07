# 만든 과정 소개 영상

`process-narrated.mp4`는 2분 12초, 1920×1080, 1fps 정지 화면 중심의 자막·내레이션 영상입니다. 기존 `process.mp4`는 무음 버전입니다. `screenshots`에는 초기 커밋 `8f32f936`의 `index.html`과 현재 로컬 `app/index.html`과 `app/style.css`을 캡처한 화면이 있습니다. 두 화면은 각 장면에서 반복해 보여 주는 상단 비교이며, 모든 기능의 동작을 보여 주는 캡처는 아닙니다. 최신 화면은 스크립트를 실행하지 않은 정적 캡처입니다.

요청 자막은 `prompts.md`에 정리된 사용자 요청의 요약이며, 변경 이유와 검증 범위는 `CHECKLIST.md`를 따릅니다. 실제 AI 호출 성공이나 전체 수업 검증을 주장하지 않습니다.

```powershell
cd video
npm install
npx remotion render process.jsx Process process.mp4
```

기존 1분 트레일러의 소스는 `index.jsx`와 `style.css`에 그대로 있습니다.



내레이션은 트레일러와 같은 Microsoft ko-KR-SunHiNeural 음성으로 생성했습니다. 원고와 생성 코드는 `process-narration.cjs`, 생성된 음성은 `public/process-narration-1.mp3`부터 `process-narration-6.mp3`까지입니다. 다시 음성을 생성할 때는 원고가 Microsoft 음성 서비스에 전송됩니다.


## 2026-12-07 보완본

`process-revised.mp4`는 같은 여성 음성을 유지하면서 첫 화면, 작품 카드·평가 안내, 가정 질문·대화 입력, 작품 카드·요약 작성의 전후 화면을 비교합니다. 없는 기능은 기존 시안의 관련 화면과 새로 추가한 화면을 나란히 배치했습니다. 각 UI 이미지는 원래 HTML 영역을 분리해 캡처한 정적 화면이므로 실제 세션을 시연한 화면은 아닙니다. 마지막 장면의 API 경로와 테이블 이름은 현재 `app/server.mjs`와 `app/db/schema.sql`에서 발췌해 재구성한 코드 설명이며, 실시간 연결 성공 화면이 아닙니다. 별도 시험 기록은 `app/README.md`를 참고하세요. 화면 속 사용자 요청은 `prompts.md`의 요약이며 첫 장면 하단에는 해당 프로젝트의 디자인 관련 채팅에서 확인한 실제 요청 일부를 발췌했습니다.

## 최종본: 저장소·배포와 전환

`process-final.mp4`는 2분 52초입니다. 7개 본 장면은 각각 22초, 장면 사이의 6개 전환 화면은 각각 3초입니다. 마지막 장면은 커밋 `fe00e79`의 변경 이력과 `df28961`의 배포 안내를 바탕으로 정적 GitHub Pages와 Render 시험 서버를 구분합니다. 해당 자료는 당시의 기록이며 현재 서비스 가동 여부를 증명하지 않습니다. 음성 원고는 `process-narration-7.cjs`, 음성 파일은 `public/process-narration-7.mp3`입니다.
