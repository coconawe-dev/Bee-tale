# 🐝💛 Bee-tale

따뜻한 2D 픽셀아트 언더테일 스타일 웹 게임. (HTML5 Canvas + Web Audio API, 외부 에셋 없음)

- 라이브: https://coconawe-dev.github.io/Bee-tale/
- 아이패드(iPadOS Safari) · 스마트폰 · PC 지원 (가상 D-Pad / Z / X / 메뉴 버튼, 핀치·더블탭 줌 방지)

## 스토리

- **오프닝**: 포탈로 빨려 들어간 아이가 눈을 뜨며 시작의 꽃밭에서 게임이 시작됩니다.
- **간고등어 튜토리얼**: 첫 몬스터 「간고등어」가 FIGHT / ACT / ITEM / MERCY 와 하트 탄막 피하기를 알려 줍니다.
  - FIGHT 로 처치하면 **🩸 몰살모드 (genocide)**, MERCY 로 살려 주면 **💛 불살모드 (pacifist)** 로 루트가 확정됩니다. (HUD 에 표시)
- **몹1 4종**: 프록("개굴개굴.") · 날파리("위잉위잉.") · 아이스 고블린("얼려버리기전에 가라…") · 파이어 고블린("스테이크가 되고싶어?") — 자비로 살려 주면 모두 **"고마워"**.
- **중간보스 대방어**: "뭘봐" — 3단계 ACT(인사·비늘 칭찬·노래)로 자비 또는 격파.
- **마지막 복도 최종 보스 (루트 분기)**
  - 💛 **불살모드 — Bee**: "왜 인간이 여기에 있지? 인간은 다죽어야해… 이제 마지막이야… **인간**!(빨간 글씨)" — 4종 스킬(위아래 독침 / 마구 독침 / 큰 독침 박자 / 작은 꿀벌 빔). **죽일 수 없고**(FIGHT 무효) MERCY 로만 살려 줄 수 있습니다. 자비 대사: "인간 헉헉 역시 넌 강하구나 헉 헉 그래 너가 날이겼다 이제 지나가라".
  - 🩸 **몰살모드 — 간고등어,대방어 사용자**: 6종 스킬(사방 간고등어 / 대방어 시계바늘 / 하늘에서 간고등어 / 1대1 간고등어 대결 / 대방어 꼬리 스윕 / 간고등어 미사일). 처치 대사: "헉 이게 무슨 하… 그래 모두 미안해 내가 너무약해서 정말 미안해…".

## 조작

- PC: 방향키/WASD, `Z`/Enter 확인, `X`/Shift/Esc 취소, `C`/Tab 메뉴, `M` 음소거
- 모바일/아이패드: 가상 D-Pad + `Z`(확인) / `X`(취소) / `메뉴` 버튼

## 구조

- `index.html`, `styles.css` — 캔버스 + 터치 UI
- `src/config.js` — 적·아이템·밸런스 데이터 / `src/story.js` — 오프닝·대사·엔딩
- `src/maps.js` — 5개 구역(시작의 꽃밭 → 꿀빛 회랑 → 벌집 마을 → 바깥 회랑 → 마지막 복도)
- `src/battle.js`, `src/patterns.js` — 턴제 전투 상태 머신 + 탄막 패턴 24종
- `src/sprites.js`, `src/render.js` — 절차적 픽셀아트 스프라이트와 렌더러
- `src/audio.js` — 8비트 칩튠 BGM 7트랙 + 효과음
- `src/save.js`, `src/world.js`, `src/text.js`, `src/touchguard.js` — 세이브, 충돌, 강조 텍스트, 줌 방지
- `tests/smoke.mjs` — Node 스모크 테스트 / `qa/*.mjs` — 헤드리스 Chromium QA

## 실행

```bash
python3 -m http.server 8080   # 로컬 서버
node tests/smoke.mjs          # 스모크 테스트
bash qa/run.sh qa/boot.mjs    # 부트/튜토리얼 QA
bash qa/run.sh qa/mobile.mjs  # 모바일/아이패드 QA
bash qa/run.sh qa/story.mjs   # 불살/몰살 양 루트 QA
bash qa/run.sh qa/boss.mjs    # 보스 스킬/스프라이트 시각 QA
```
