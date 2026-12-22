# 21math · 하을·가을 첫 5-1 연산 — 1단원. 자연수의 혼합 계산

초3~초4 남매 **하을·가을**이 처음 배우는 2022 개정 초등 **5-1 1단원. 자연수의 혼합 계산**
개념 강의 샘플입니다. `/m3-review/`(중3 복습)의 구조(AI 음성 + 자동 슬라이드 4장 + 빠른 개념 찾기 +
개념 다시 보기 + 소크라테스 힌트/반문 + 딱 떨어지는 기본 문제·퀴즈)를 그대로 이어받아,
**색감·말투·문제를 초등 저·중학년 눈높이(밝고 따뜻한 민트/크림/코랄, Jua 느낌의 둥근 제목, 이야기→원리→규칙→예제→함정)**
에 맞게 다시 쓴 독립 폴더입니다. 모든 설명·예제·문제·음성 대본은 `21math 이원수학`이 새로 쓴 자체 콘텐츠입니다.

- 성취기준: `[6수01-01]` 덧셈, 뺄셈, 곱셈, 나눗셈의 혼합 계산에서 계산하는 순서를 알고, 혼합 계산을 할 수 있다.
- **`git commit` / `git push` 는 하지 않았습니다.** 사용자 확인 후 배포 예정.

## 파일 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 뼈대 (상단바 · 히어로 · 5-1 로드맵 배지 · 빠른 개념 찾아보기 · 강의 목록 · 강의 화면 · 개념 찾기 시트) |
| `review.css` | 밝고 아기자기한 초등 친화 테마(크림 배경 · 민트 칠판 · 코랄 포인트) + 복습 전용 부품 |
| `data-unit01.js` | `1단원 자연수의 혼합 계산` 5강 데이터 (`window.REVIEW_THEMES`에 push · 강마다 `audio` 슬라이드·대본 포함) |
| `app.js` | 목록·로드맵·개념 카드·대표 예제·퀴즈·AI 음성 플레이어·검색 색인·기록 로직 (`m3-review` 구조를 초등용으로 조정) |
| `audio/lec01.mp3` ~ `lec05.mp3` | 강별 AI 음성 설명 (`ko-kr-assistant-3`, 약 1분 6초~1분 18초, 5개 합계 약 2.7MB) |
| `README.md` | 이 문서 |

### 1단원 5강 한눈에

| 강 | 제목 | 핵심 규칙 | 대표 예제 | 확인 퀴즈 정답 (객관식 2 · 숫자 1) |
| --- | --- | --- | --- | --- |
| 1강 | 덧셈과 뺄셈이 섞인 식 | 앞에서부터 차례대로 | `52 − 18 + 7 = 41` | ② 앞(왼쪽)에서부터 · ③ 37 · `34` (45 − 17 + 6) |
| 2강 | 곱셈과 나눗셈이 섞인 식 | 앞에서부터 차례대로 | `72 ÷ 4 × 3 = 54` | ③ 앞에서부터 차례대로 · ② 8 · `24` (36 ÷ 6 × 4) |
| 3강 | 곱셈·나눗셈과 덧셈·뺄셈이 섞인 식 | 곱셈·나눗셈이 먼저 | `20 + 6 × 5 = 50` | ③ 30 · ② 50 · `40` (12 + 4 × 7) |
| 4강 | 괄호가 있는 식 — 괄호가 대장! | 괄호 안이 제일 먼저 | `(15 + 9) ÷ 6 = 4` | ③ 괄호 안 · ① 6 · `3` ((23 − 8) ÷ 5) |
| 5강 | 혼합 계산 종합 — 함정 탈출! | 괄호 → 곱·나 → 덧·뺄 3단계 | `24 + 12 ÷ (6 − 2) = 27` | ① 20 · ② 27 · `28` ((2 + 3 × 4) × 2) |

- 모든 예제·퀴즈의 계산은 **자연수로 딱 떨어지고** 정답은 100 이하입니다. (130·120 같은 수는 "틀린 방법"을 보여 주는 반례에만 등장)
- 강마다 **ASK(질문) → CORE(원리·규칙) → TRAP(함정)** 개념 카드 3장, 대표 예제 힌트 4단계, 확인 퀴즈 3문항(객관식 2 + 숫자 입력 1), 총 15문항.
- AI 음성 대본은 `speech` CLI(`--voice ko-kr-assistant-3`)로 만들었고, 대본 글은 `/workspace/work/g5-1-scripts/lec01.txt`~`lec05.txt`에 있습니다.
  대본에는 수식 기호(`+ − × ÷ ( ) =`)와 아라비아 숫자(브랜드 `21math` 제외)를 쓰지 않고 사람이 말하듯 한글로 풀어 썼습니다.

## 기능

- **🎧 AI 음성 + 슬라이드 듣기**: 강 맨 위(STEP 1 위) `AUDIO` 카드.
  - 재생/일시정지, 시킹 가능한 진행 바, 현재/전체 시각, 배속(1.0x / 1.25x / 1.5x).
  - 음성 진행률에 맞춰 요점 슬라이드 4장(질문 → 핵심 → 예제 → 함정)이 자동 전환되고,
    도트·이전/다음 버튼으로 수동 전환도 가능합니다(수동 전환 후 6초간 자동 전환 잠시 멈춤).
  - `대본 보기/접기`(`<details>`)로 음성 대본을 글로도 읽을 수 있습니다.
  - `context`(`이어지는 길`): 강마다 이전 강 → 오늘 강 → 다음 강/단원으로 이어지는 길을 보여 줍니다.
  - 홈 강의 목록 카드에 `🎧 1:08` 같은 음성 길이 배지가 표시됩니다.
- **초등 5-1 전체 연산 로드맵 배지**: 홈 히어로 아래에
  `1단원 자연수의 혼합 계산(지금)` → `2단원 약수와 배수` → `4단원 약분과 통분` → `5단원 분수의 덧셈과 뺄셈` 4단계를 표시합니다.
  데이터는 `data-unit01.js`의 `roadmap` 배열이고 `app.js`의 `renderRoadmap()`이 그립니다.
- **빠른 개념 찾아보기**: 홈 인라인 카드 + 강의 중 상단 `개념 찾기` 시트(모달).
  키워드 입력(공백으로 여러 단어 AND 검색) 또는 추천 태그 9개 클릭 → 관련 강·개념 카드 목록 →
  누르면 해당 강의 해당 개념 카드를 바로 펼쳐 이동합니다.
- **STEP 1 핵심 개념**: `ASK → CORE → TRAP` 카드 3장. 접힌 소크라테스 발문(`details.ask`)과 오개념 함정 카드.
- **STEP 2 대표 예제**: `개념 다시 보기` 버튼 + 단계별 `힌트 N 보기` 버튼(4단계). 각 힌트에도 연결된 개념 카드로 돌아가는 링크.
- **STEP 3 확인 퀴즈**: 강마다 3문항(객관식 2 + 숫자 입력 1, 총 15문항).
  - 문항마다 `개념 다시 보기` 버튼, `힌트 보기`(반문 힌트 + 개념 링크).
  - 오답이면 정답을 바로 보여 주지 않고, 보기별 오개념 반문(`miss`)·힌트와 `개념 카드 다시 보기`·`다시 풀기`만 제공합니다.
    두 번째 오답에는 개념 카드 재확인 안내를 더합니다.
  - 정답이면 해설(`why`)과 정답을 확인시켜 줍니다.
  - 숫자 입력 키패드는 자연수 정답에 맞춰 `1~9 · ⌫ · 0 · 확인` 12키(음수 키 없음)입니다.
- **진행도 저장(localStorage)**: `g51.lec.c{id}`, `g51.lec.q{id}`, `g51.theme` (다른 앱의 `m3r.*`·`g3.lec.*`와 섞이지 않습니다).

## 학습 기록(구글 시트) — 지금은 꺼 둠

배포·승인 전 테스트 행이 쌓이지 않도록 `app.js`에서 **`RECORD_ENABLED = false`** 로 전송을 꺼 두었습니다.
`../assets/21math-record.js`는 불러오지만 `MathRecord.submit`을 부르지 않으므로 요청이 나가지 않고, 이름 입력 창도 뜨지 않습니다.
켤 때는 `app.js`의 `RECORD_ENABLED`만 `true`로 바꾸면 되고, payload는 아래 규격으로 준비돼 있습니다(`RECORD_META`).

```js
{ divider: 'g5-1', grade: '초5-1', app: '하을·가을 첫 5-1 연산', unit: 'g5-1 · 1단원 자연수의 혼합 계산 · 1강 · 덧셈과 뺄셈이 섞인 식',
  score: 3, total: 3, wrong: '없음' }
```

## 검증 (2026-12-22 실행 · 모두 통과)

검증 스크립트는 `/workspace/work/`에 있습니다(저장소 밖).

```bash
export LD_LIBRARY_PATH=/workspace/.cache/pw/root/usr/lib/x86_64-linux-gnu:/workspace/.cache/pw/root/lib/x86_64-linux-gnu:/workspace/.cache/pw/root/lib
python3 /workspace/work/verify_g5_1.py   # 독립 검산: 431 checks ALL PASS
python3 /workspace/work/test_g5_1.py     # Playwright 실동작: 238 checks ALL PASS
```

- `verify_g5_1.py` — 데이터 구조 + **Python 사칙연산 계산기로 모든 식을 따로 재계산**
  - 예제·퀴즈 정답과 해설의 등식 110개를 독립 재계산(불일치 0), 나눗셈은 딱 떨어지고 중간 결과는 0 이상의 자연수.
  - 오디오 5개 `ffprobe` 실제 길이(67.81 · 71.80 · 71.47 · 66.47 · 78.48초, 60~85초)와 메타 일치, 대본 400~550자,
    대본과 음성 파일(`/workspace/work/g5-1-scripts/lec0N.txt`) 일치, 한글 수 읽기 대조.
  - 추천 태그가 모두 개념 카드 keywords에 존재, 로드맵 4단계, `RECORD_ENABLED = false` 확인.
- `test_g5_1.py` — Playwright(Chromium)
  - 홈: 타이틀·부제·로드맵 배지·5강 목록·🎧 배지·빠른 개념 찾기(검색·태그·AND 검색·결과 없음·개념 카드 점프).
  - 강의: AI 음성 재생/일시정지·배속 3단계·시킹으로 슬라이드 전환·재생 중 경계(0.50) 넘으면 자동 전환·도트/이전/다음·대본 보기/접기.
  - STEP 1 접힌 발문, STEP 2 힌트 4단계와 개념 링크, STEP 3 퀴즈 정답/오답 반문/두 번째 오답 안내/다시 풀기/개념 카드 점프/완료 스탬프.
  - 5강까지 완료 후 진행도 5/5 · 저장 키 `g51.*` · **구글 시트 전송 0건**(`script.google.com` 가로채기 + 0건 확인).
  - 오디오 5개 모두 `206` 응답(시킹용 Range), duration 67.81~78.48초(> 30초), 콘솔 error 0 · pageerror 0.
  - `320px / 390px / 1024px` 가로 스크롤 0건, 상단 타이틀 잘림 0건, 로드맵·AI 음성 카드·모달 화면 폭에 맞음.
- 스크린샷(직접 열어 확인 완료):
  - `/workspace/browser/g5-1-mobile-home.png` (390 홈)
  - `/workspace/browser/g5-1-mobile-lec.png` (390 1강 · AI 음성 카드)
  - `/workspace/browser/g5-1-desktop.png` (1024 홈)
  - 보조: `g5-1-mobile-full.png`, `g5-1-mobile-finder.png`, `g5-1-mobile-audio-script.png`,
    `g5-1-mobile-step1.png`, `g5-1-mobile-step2.png`, `g5-1-mobile-step3.png`, `g5-1-modal-mobile.png`,
    `g5-1-desktop-full.png`, `g5-1-desktop-lecture.png`, `g5-1-dark-mobile.png`, `g5-1-dark-lec.png`, `g5-1-320-mobile-home.png`

## 다음 단원(2단원 약수와 배수 → 4단원 약분과 통분 → 5단원 분수의 덧셈과 뺄셈) 추가 방법

`app.js`는 `window.REVIEW_THEMES` 배열만 읽어 목록·검색 색인·태그·로드맵을 자동으로 만듭니다.
새 단원은 `data-unit02.js`를 같은 모양으로 만들어 `REVIEW_THEMES`에 push 하고,
`index.html`에 `<script src="data-unit02.js"></script>` 한 줄만 추가하면 됩니다.
단원이 2개 이상이면 홈 히어로 아래에 단원 탭(`#themeTabs`)이 자동으로 나타납니다(로드맵 `roadmap` 배열도 단원별로 갱신).

```js
window.REVIEW_THEMES = window.REVIEW_THEMES || [];
window.REVIEW_THEMES.push({
  id: 2, no: '2단원', name: '약수와 배수',
  eyebrow: '하을·가을 첫 5-1 연산 · 2단원',
  heroTitle: '약수와 <span class="hl">배수</span>', heroSub: '…', fx: '<span class="fx">…</span>',
  quickTags: ['약수', '배수', '공약수', '최대공약수', '공배수', '최소공배수'],
  roadmap: [ { no: '1단원', name: '자연수의 혼합 계산', state: 'done' }, { no: '2단원', name: '약수와 배수', state: 'now', tag: '지금' }, /* … */ ],
  lectures: [{
    id: 6, theme: 2, no: 1, title: '…', short: '…', tag: '…', intro: '…', keywords: ['…'],
    audio: { src: 'audio/lec06.mp3', sec: 70, voice: 'ko-kr-assistant-3', voiceLabel: 'AI 선생님 · 밝은 여성 목소리',
      context: '…', slides: [{ at: 0, tag: '질문', t: '…', lines: ['…'] }, /* 핵심 · 예제 · 함정 */], script: '…' },
    concepts: [{ k: 'ASK', t: '…', keywords: ['…'], h: '…' }, /* CORE · TRAP */],
    example: { q: '…', card: 1, hints: [{ t: '…', card: 1 }, /* … 4단계 */], concl: '…' },
    quiz: [
      { t: 'mc', q: '…', o: ['…', '…', '…', '…'], a: 0, card: 1, hint: '…', miss: { 1: '…', 2: '…', 3: '…' }, why: '…' },
      { t: 'pad', q: '…', a: '12', card: 1, hint: '…', why: '…' }
    ]
  }]
});
```

- `card`는 그 강 `concepts` 배열의 0-based 번호, `a`는 객관식 정답 보기 번호(0-based).
- 개념 카드 `keywords`와 강 `keywords`가 검색 색인의 재료입니다. `quickTags`의 태그는 어느 개념 카드의 `keywords`에든 들어 있어야 검색 결과가 비지 않습니다.
- 새 강의 음성은 `/workspace/work/g5-1-scripts/`처럼 대본 txt를 쓰고
  `speech --file <txt> --voice ko-kr-assistant-3 --out 21math-pages/g5-1/audio/lecNN.mp3`로 만든 뒤,
  `audio.src`·`sec`(실제 길이)와 홈 배지(자동 표시)를 맞춰 줍니다.

## 주의

- 아직 저장소에 commit/push하지 않은 **로컬 폴더**입니다. 배포 시 `/study/`·홈페이지의 5-1 링크 안내를 함께 갱신해야 합니다.
- `app.js`의 저장 키는 `g51.*`, 기록 구분자는 `g5-1`입니다. 배포 후 학습 기록을 켤지(그리고 `grade`를 `초5-1`로 둘지 `초3`으로 할지)는 사용자 확인이 필요합니다.
- 자동 테스트를 다시 돌릴 때는 구글 시트로 테스트 행이 가지 않도록 `script.google.com` 요청을 가로채며, 현재 `RECORD_ENABLED=false`라 전송 자체가 일어나지 않습니다.
