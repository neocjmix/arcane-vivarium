# H00 — 레퍼런스 corpus 연구와 수급 자동화

2026-12-30 · 기획 연구 전용. **실제 게임 수급·분석의 완료 보고서가 아니다.** 원본 엔진이나 제품 구현이 아니라 게임 설계의 근거를 확보한다.

## 범위와 우선순위

[기계 판독용 카탈로그](catalog.json)가 공식 목록이다. 12/27 조사 노트 `arcane-vivarium-benchmark.md` (20개), [H00](../QUEUE.md), [기존 제작 레퍼런스](../../docs/REFERENCES.md), [장기 로드맵](../../docs/ROADMAP.md), 이후 대화의 후보를 합쳤다. 원래 20종 전부 포함(출처 태그 `note-2026-12-27`). 중복 통합, 정식판/Classic/후속작이 다른 경우 구분. 총 60개 항목 중 Dungeon Meshi는 비게임 서사 참고, 동명 후보 2건은 식별 보류. [Forest Island](../evidence/forest-island.md)는 B0 일상적 플레이 기준점이지 경제·서사·의뢰·편집의 유일한 근거가 아니다.

- P0: 먼저 비교할 인크리멘털 경제/저부담 진행/프레스티지/서사. P1: 인접한 핵심 가설. P2: 비교·반례(공간 퍼즐, 운영, 퍼즐 보상 등). P3: 장기 후보/미출시/식별 대기.
- `verified: true`는 공식 배포/소개 페이지가 확인됐다는 뜻일 뿐 설치, 소유권, 이용 약관, 판본 또는 실행 가능성을 보장하지 않는다. `status`는 증거 진행 상태로 초기에는 Forest Island만 partial, 이전 문헌 관찰은 실기 계측 완료로 승격하지 않는다.
- 리스트 순서와 priority는 연구 전략이며 게임 순위가 아니다. 동일 ID의 복수 경로는 판본별 증거를 혼합하지 않는다. 아래 표는 초기 스냅샷으로, 변경 시 catalog 기준 갱신한다.

## 수급·분석 방식

| 경로 | 연구 모드 | 자동/수동 경계 |
|---|---|---|
| 공개 소스 | White-box: 공식 소스의 라이선스·commit, 추상 상태 전이/경제·해금/회차/서사 구조 검토 | 읽기·검색·분석 자동화. 라이선스 확인, 원작 복제/제품 재사용 금지. 소스가 공개됐다는 이유로 모든 에셋의 라이선스가 같다고 가정하지 않음. |
| 공식 웹 | Black-box: 깨끗한 로컬 브라우저 프로필, DOM/화면/OCR, 적법한 일반 UI 행동·시간 관측 | 에이전트가 직접 실행. 원본 웹 코드의 공개 라이선스 가정 금지. 계정/결제/광고/온라인 경쟁 자동조작 금지. |
| Android | Play 공식 설치 후 Black-box 우선. 분석 허용이 확인된 설치 APK만 ADB/REA read-only 정적 분석 옵션 | 설치·로그인·유료 구매·권한은 사용자. 설치 이후 APK base/split 목록·수집·해시와 증거 정리 자동화. UI Automator/화면 관찰은 별도 runner. |
| Steam/공식 PC | 보유한 본편, 무료판·데모·프롤로그 정상 실행. 화면/OCR·시간 계측, 공식 패치/매뉴얼 | 설치/가격·라이선스·지원 OS/GUI 확인 후 실행. 빌드마다 구분. 승인 없는 결제·DRM 우회 금지. |
| 콘솔/iOS | 공식 기기 정상 플레이/공개 플레이 영상·공식 설명 | 사용자가 제공하는 허용된 화면 관찰 중심. 기기·계정 접근 불가 시 desk research. IPA/ROM 수급 불필요. |
| 공식 자료/미출시/불명 | 공식 설명·개발자 문서·패치, 보조 플레이 자료 | 분석 불가/미출시/동명 후보는 blocker. 실제 성장 수치나 시장 성과 추정 금지. |

## 실행

```sh
node planning/benchmarks/bench.mjs validate
node planning/benchmarks/bench.mjs plan
node planning/benchmarks/bench.mjs plan forest-island
node planning/benchmarks/bench.mjs doctor
node --test planning/benchmarks/bench.test.mjs
```

공식 Android 설치 후, 소유하거나 분석 권한을 확보하고 해당 기기에서 정상적으로 읽을 수 있는 앱만 대상으로 한다. USB 디버깅·연결 승인은 사용자 단계. 장치 serial과 ID 지정, 라이선스·기기 권한을 확인한 이후에만 실행:

```sh
adb devices -l
node planning/benchmarks/bench.mjs acquire forest-island --serial SERIAL --authorized
```

`--authorized`는 권한을 스스로 만들지 않는 사용자 확인 표시다. 최초 설치·계정 로그인/유료 구매, DRM/보호 접근, 루팅, 앱 내부 사유 저장소 읽기, 임의 설치/재서명은 자동화 대상이 아니다. 앱의 약관 및 권한이 모호하면 관찰 모드로 대체한다. 모든 raw 산출물은 checkout 바깥의 개인 캐시(`BENCH_CACHE_DIR` 등)에 저장. 기획 브랜치에는 추상 규칙, 출처, 요약 계측치, 증거 수준, 비식별·필요 최소 기술 메타데이터만 commit한다. 제3자 APK 공유 사이트·비공식 재패키징은 수급 경로로 쓰지 않는다.

### REA: 별도 선택형 분석 어댑터

- [공식 REA 설치](https://rea.tools/get-started/) · [FAQ](https://rea.tools/faq/) · [ADB 수집 가이드](https://github.com/morluto/rea/blob/main/docs/guides/android/adb-device-analysis.md) · [Android 분석 가이드](https://github.com/morluto/rea/blob/main/docs/guides/android/android-analysis.md) · [Aegis 사례](https://rea.tools/showcase/aegis/).
- [Google Play AVD](https://developer.android.com/studio/run/managing-avds) · [ADB](https://developer.android.com/tools/adb) · [App Bundle](https://developer.android.com/guide/app-bundle/app-bundle-format) · [Play Asset Delivery](https://developer.android.com/guide/playcore/asset-delivery) · [APK signer](https://developer.android.com/tools/apksigner) · [Unity IL2CPP](https://docs.unity3d.com/kr/current/Manual/il2cpp-introduction.html).
- 개인 맥/실기/Google Play 포함 AVD를 후보로 둔다. Android 기기/ABI/OS 호환성과 개발자 옵션은 실기에서 확인. 일반 Codex cloud runner에 ADB·Steam/GUI·REA가 있다고 가정하지 않는다. 로그인/초기 설치는 사용자에게만 맡긴다.
- 설치된 버전 및 공식 문서 기준으로 REA와 provider(JDK 17+ / JADX, apktool 또는 필요시 별도 네이티브 도구)의 환경 검사를 수행한다. 자동으로 패키지를 내려받거나 설치하지 않는다. 필요하면 승인 후 버전을 고정하여 설치/설정한다. 예: `npx rea-agents@PINNED_VERSION doctor --client codex --json`, `npx rea-agents@PINNED_VERSION setup --client codex` (PINNED_VERSION을 검증된 버전으로 치환). REA 공개 사례는 특정 Android 앱만 입증하며 모든 게임 분석 성공을 보장하지 않는다.
- REA의 `inspect-adb-client`, `list-adb-devices`, `inspect-adb-package SERIAL PACKAGE`, `pull-adb-package SERIAL PACKAGE --output-directory PRIVATE_CACHE`도 공식 ADB 어댑터다. 기본 CLI는 Node+공식 ADB만 사용하는 fallback으로 환경을 단순화한다. 필요시 동일 승인·격리·메타데이터 계약으로 REA adapter를 선택한다.
- 정상 설치본에서 `pm path`가 반환한 base+split 전체를 수집하고 SHA256 inventory를 작성한다. `apksigner verify --print-certs`는 서명 검증이며 공식 출처 보증과 별개. APK 파일별로 `rea inspect-android-package PATH --format json --full-output` 또는 승인한 REA MCP를 사용하여 실제 coverage를 기록한다. split 병합·재서명 금지, missing split/asset pack/DEX/네이티브/런타임은 partial. REA JADX는 split 세트 전체를 병합 분석하지 않는다.
- 엔진을 먼저 검증(DEX, Mono, IL2CPP, native 등의 증거)하고 추상 상태/전이·경제/이벤트의 관측 가능 범위만 분석. native·암호화·동적 다운로드·server authoritative 규칙은 불완전할 수 있다. 보호된 데이터 접근이나 계정/네트워크 요청의 변조/반복 실행은 금지. raw 코드·바이너리·캡처·사용자 데이터·비밀은 repo/외부 공유/AI 제공자 전송 금지. REA가 로컬 실행이어도 모델에 전송될 내용과 권한을 점검하며, 필요한 메커니즘 요약만 제공한다.
- REA 명령과 로컬 앱 분석은 이 커밋에서 실행하지 않았다. CLI는 수급·계획 편의 도구이며 REA/GUI 종합 실행 결과가 아니다. 다음 Codex 작업은 [전용 프롬프트](CODEX.md)대로 runner를 실제 연결하고 우선 자동화 병목을 줄인다.

## 수집에서 검증까지

1. **Discover / plan** — ID/priority/가설 축, 공식 링크·라이선스·판본·지원 OS 확인. 접근 비용이 가장 낮은 경로 선택. 같은 게임에서 여러 판본은 별도 build/run.
2. **Acquire / fingerprint** — 가능 대상은 먼저 공식 웹/소스/데모를 사용. source는 공식 repo 고정 SHA & LICENSE, 실행/정적 대상의 신뢰성 검토; 앱은 정상 installed package, full split 세트, 해시·버전·플랫폼/ABI·locale·수집일·도구 버전. 미수급은 blocked reason. 소프트웨어 설치/구매를 요구하는 항목을 1개 요청 목록으로 묶는다.
3. **Inspect / observe** — 라이선스·권한이 확인된 소스/수급물 정적 검토, 공식 설명, 평범한 테스트 플레이. 기본 관찰창: 첫 10분/30분(실제 경과), 첫 자동화/해금/리셋/의뢰, 정상 8/24h 복귀. 같은 계정에서 조건을 바꾸되 상충하는 계측은 별도 실행; 시간 자체를 조작하지 않는다. 브라우저/Android UI 접근성(특히 Unity canvas) 한계를 기록하고 필요시 OCR, 허용된 캡처 및 사람이 보조. 입력 자동화는 정상 로컬/싱글플레이 범위, 사전 정의된 행동/상한, 예상치 못한 팝업 즉시 중지. 온라인 PVP, 광고, 결제, 로그인, 봇 제한을 우회하지 않는다.
4. **Normalize** — [증거 카드 양식](EVIDENCE-TEMPLATE.md)으로 비교 가능한 규칙 및 관측 근거를 요약. 모든 수치에 단위·판본·근거/표본·측정 조건과 E0~E3. 직접 측정되지 않은 공식은 UNKNOWN 또는 별도 가설. 시장 성공도 별도 출처. 추정/실험용 가정 혼용 금지.
5. **Validate / apply** — 다른 게임과 비교(Forest B0 + 해당 축), 차별화가 추가할 가치, 잃을 기존 가치, 우리 독립 모델의 가설/테스트 연결. 별도 H01~H07 모델 실험은 corpus가 차단되어도 독립적으로 진행한다.
6. **Checkpoint** — 한 게임·한 판본·한 세션의 재현 절차, 요약 결과, 실패/coverage, 다음 행동을 기록. 같은 판본·해시·분석 설정이면 중복 실행을 피하고, 장애는 bounded retry 후 fallback. 우선 공용 축 1~2개씩 병렬화. 장기 대기 작업은 기록하고 다른 작업 진행. 비용·설치/로그인 승인, 수집 경로와 blocker는 보고만 하고 무한 반복하지 않는다.

## 전체 카탈로그 (초기 스냅샷)

### 공개 소스 (3)

| 작품 | 우선 | 경로 (앞쪽 우선) | 검증 축 |
|---|---:|---|---|
| A Dark Room | 0 | [소스·공개](https://github.com/doublespeakgames/adarkroom) · [웹·무료](https://adarkroom.doublespeakgames.com/) | narrative, idle, unlock |
| Antimatter Dimensions | 0 | [소스·공개](https://github.com/IvarK/AntimatterDimensionsSourceCode) · [Android·무료](https://play.google.com/store/apps/details?id=kajfosz.antimatterdimensions) | economy, prestige, automation, unlock |
| Candy Box 2 | 1 | [소스·공개](https://candybox2.github.io/source_code.html) · [웹·무료](https://candybox2.github.io/) | economy, narrative, unlock |

### 공식 웹 (데모·원형 포함) (7)

| 작품 | 우선 | 경로 (앞쪽 우선) | 검증 축 |
|---|---:|---|---|
| Cookie Clicker | 0 | [웹·무료](https://orteil.dashnet.org/cookieclicker/) · [Steam·유료](https://store.steampowered.com/app/1454400/) | economy, prestige, automation |
| Magic Research | 0 | [웹·데모](https://mcolotto.github.io/magic-research-demo/) · [Android·데모](https://play.google.com/store/apps/details?id=com.mcolotto.magicresearch) · [Android·유료](https://play.google.com/store/apps/details?id=com.mcolotto.magicresearchfull) · [iOS·유료](https://apps.apple.com/app/id1671272877) | economy, unlock, narrative, reset |
| SPACEPLAN | 0 | [웹·원형](https://jhollands.co.uk/spaceplan/) · [Android·유료](https://play.google.com/store/apps/details?id=com.devolver.spaceplan) · [iOS·유료](https://apps.apple.com/app/id1200864554) · [자료/다운로드·공개](https://www.devolverdigital.com/games/spaceplan) | economy, narrative, objective |
| Magic Research 2 | 1 | [웹·데모](https://mcolotto.github.io/magic-research-demo/magic-research-2/) · [Android·데모](https://play.google.com/store/apps/details?id=com.mcolotto.magicresearchtwodemo) · [Android·유료](https://play.google.com/store/apps/details?id=com.mcolotto.magicresearchtwo) · [iOS·유료](https://apps.apple.com/app/id6478566840) | economy, unlock, narrative, reset |
| Universal Paperclips | 1 | [웹·무료](https://decisionproblem.com/paperclips/index2.html) | economy, automation, narrative |
| Kittens Game | 3 | [웹·무료](https://kittensgame.com/web/) | economy, unlock, automation |
| Super Planet Life | 3 | [웹·무료](https://www.planetlife.space/mobile) · [자료/다운로드·공개](https://www.northplay.co/project/planet-life) | economy, narrative, unlock |

### Android 공식 설치 (17)

| 작품 | 우선 | 경로 (앞쪽 우선) | 검증 축 |
|---|---:|---|---|
| AbyssRium (original) | 0 | [Android·무료](https://play.google.com/store/apps/details?id=com.idleif.abyssrium) · [iOS·무료](https://apps.apple.com/app/id1068366937) | cozy, economy, collection, view |
| Forest Island | 0 | [Android·무료](https://play.google.com/store/apps/details?id=com.Nanali.ForestIsland) · [iOS·무료](https://apps.apple.com/app/id1581726035) | cozy, economy, idle, collection, placement |
| Grimoire Incremental | 0 | [Android·무료](https://play.google.com/store/apps/details?id=com.dragonmegaliths.grimoire) · [iOS·무료](https://apps.apple.com/app/id1618966147) · [자료/다운로드·공개](https://dragonmegaliths.com/games/grimoire) | economy, unlock, narrative |
| Idle Planet Miner | 0 | [Android·무료](https://play.google.com/store/apps/details?id=com.TironiumTech.IdlePlanetMiner) · [iOS·무료](https://apps.apple.com/app/id1441880123) | economy, prestige, unlock |
| Terrarium: Garden Idle | 0 | [Android·무료](https://play.google.com/store/apps/details?id=sk.phx.terrarium) · [iOS·무료](https://apps.apple.com/app/id1401837582) | cozy, economy, idle, collection |
| AbyssRium The Classic | 1 | [Android·무료](https://play.google.com/store/apps/details?id=com.wemadeconnect.abyssclassic) · [iOS·무료](https://apps.apple.com/app/id6476528044) | cozy, economy, collection, view |
| Egg, Inc. | 1 | [Android·무료](https://play.google.com/store/apps/details?id=com.auxbrain.egginc) · [iOS·무료](https://apps.apple.com/app/id993492744) | economy, automation, prestige |
| Good Pizza, Great Pizza | 1 | [Android·무료](https://play.google.com/store/apps/details?id=com.tapblaze.pizzabusiness) · [Steam·유료](https://store.steampowered.com/app/770810/) · [자료/다운로드·공개](https://www.goodpizzagreatpizza.com/press/) | orders, economy, automation, narrative |
| Hay Day | 1 | [Android·무료](https://play.google.com/store/apps/details?id=com.supercell.hayday) · [자료/다운로드·공개](https://support.supercell.com/hay-day/ko/articles/edit-mode.html) | economy, orders, automation, placement |
| Travel Town | 1 | [Android·무료](https://play.google.com/store/apps/details?id=io.randomco.travel) · [자료/다운로드·공개](https://support.traveltowngame.com/hc/en-us/articles/4833678076434-What-are-Orders-in-Travel-Town) | merge, orders, economy |
| Fishdom | 2 | [Android·무료](https://play.google.com/store/apps/details?id=com.playrix.fishdomdd.gplay) · [자료/다운로드·공개](https://playrix.helpshift.com/hc/en/4-fishdom/faq/16092-aquariums-and-beauty/) | puzzle, collection, economy, placement |
| Gardenscapes | 2 | [Android·무료](https://play.google.com/store/apps/details?id=com.playrix.gardenscapes) · [자료/다운로드·공개](https://playrix.helpshift.com/hc/en/5-gardenscapes/faq/15571-about-the-game-how-to-play-gardenscapes/) | puzzle, narrative, restoration |
| Pocket Frogs | 2 | [Android·무료](https://play.google.com/store/apps/details?id=com.nimblebit.pocketfrogs) | collection, mutation, breeding, economy |
| Fish Farm 3 | 3 | [Android·무료](https://play.google.com/store/apps/details?id=com.bitbros.android.fishfarm3.googleplay) | collection, breeding, economy, ecology |
| Idle Iktah | 3 | [Android·무료](https://play.google.com/store/apps/details?id=games.grounded.idleiktah) · [자료/다운로드·공개](https://grounded.games/idle_iktah.html) | economy, automation, crafting, narrative |
| Planet Evolution | 3 | [Android·무료](https://play.google.com/store/apps/details?id=com.leekandribsgames.planetevolution) | economy, idle, unlock |
| Save The Earth Idle & Clicker | 3 | [Android·무료](https://play.google.com/store/apps/details?id=com.NIVO.SavingEarth) | economy, idle, unlock |

### Steam (무료·유료·데모·미출시) (29)

| 작품 | 우선 | 경로 (앞쪽 우선) | 검증 축 |
|---|---:|---|---|
| Cell to Singularity | 0 | [Steam·무료](https://store.steampowered.com/app/977400/) · [Android·무료](https://play.google.com/store/apps/details?id=com.computerlunch.evolution) · [iOS·무료](https://apps.apple.com/app/id1327555461) · [자료/다운로드·공개](https://celltosingularity.com/faq/) · [웹·미확인?](https://celltosingularity.com/play/index.html) | economy, prestige, unlock, collection |
| Insaniquarium Deluxe | 0 | [Steam·유료](https://store.steampowered.com/app/3320/) | economy, collection, automation, objective |
| Strange Horticulture | 0 | [Steam·유료](https://store.steampowered.com/app/1574580/) · [Android·유료](https://play.google.com/store/apps/details?id=com.pid.strangehorticulture) | orders, narrative, collection |
| AdVenture Capitalist | 1 | [Steam·무료](https://store.steampowered.com/app/346900/) | economy, automation, prestige |
| Aquarist | 1 | [Steam·데모](https://store.steampowered.com/app/1584660/) · [Steam·유료](https://store.steampowered.com/app/1430760/) | orders, ecology, economy |
| Aquarium Designer | 1 | [Steam·유료](https://store.steampowered.com/app/1339000/) | orders, ecology, placement |
| Cast n Chill | 1 | [Steam·유료](https://store.steampowered.com/app/3483740/) | cozy, economy, idle |
| Increlution | 1 | [Steam·유료](https://store.steampowered.com/app/1593350/) | economy, reset, automation |
| Potion Craft | 1 | [Steam·유료](https://store.steampowered.com/app/1210320/) | orders, crafting, economy |
| Rusty's Retirement | 1 | [Steam·유료](https://store.steampowered.com/app/2666510/) | cozy, economy, idle, automation |
| Shelldiver | 1 | [Steam·유료](https://store.steampowered.com/app/3862670/) | economy, unlock, cozy |
| Stardew Valley | 1 | [Steam·유료](https://store.steampowered.com/app/413150/) · [Android·유료](https://play.google.com/store/apps/details?id=com.chucklefish.stardewvalley) | economy, automation, narrative, collection |
| Terrarium Builder | 1 | [Steam·데모](https://store.steampowered.com/app/2208300/) · [Steam·유료](https://store.steampowered.com/app/2208300/) | placement, view |
| Terrarium Tycoon | 1 | [Steam·데모](https://store.steampowered.com/app/5502530/) · [Steam·유료](https://store.steampowered.com/app/5502530/) · [자료/다운로드·유료](https://mindengine.itch.io/terrarium-tycoon) | placement, orders, economy, ecology |
| Tiny Bookshop | 1 | [Steam·데모](https://store.steampowered.com/app/2133760/) · [Steam·유료](https://store.steampowered.com/app/2133760/) | placement, economy, narrative |
| Tiny Glade | 1 | [Steam·데모](https://store.steampowered.com/app/2198150/) · [Steam·유료](https://store.steampowered.com/app/2198150/) | placement, view |
| Tiny Pasture | 1 | [Steam·유료](https://store.steampowered.com/app/3167550/) | cozy, idle, collection |
| Cloud Gardens | 2 | [Steam·유료](https://store.steampowered.com/app/1372320/) | placement, ecology, puzzle |
| House Flipper | 2 | [Steam·유료](https://store.steampowered.com/app/613100/) | orders, placement, economy |
| Megaquarium | 2 | [Steam·유료](https://store.steampowered.com/app/600480/) | ecology, economy, automation |
| Planet Zoo | 2 | [Steam·유료](https://store.steampowered.com/app/703080/) | ecology, placement, automation |
| Slime Rancher | 2 | [Steam·데모](https://store.steampowered.com/app/433340/) · [Steam·유료](https://store.steampowered.com/app/433340/) | collection, ecology, economy |
| Spiritfarer | 2 | [Steam·유료](https://store.steampowered.com/app/972660/) | narrative, orders, economy |
| Terra Nil | 2 | [Steam·유료](https://store.steampowered.com/app/1593030/) · [자료/다운로드·원형](https://vfqd.itch.io/terra-nil) · [자료/다운로드·공개](https://www.terranil.com/) | ecology, placement, puzzle |
| Unpacking | 2 | [Steam·유료](https://store.steampowered.com/app/1135690/) | placement, narrative, view |
| Wilmot Works It Out | 2 | [Steam·유료](https://store.steampowered.com/app/2060590/) | puzzle, placement, narrative |
| Magic Exhibit | 3 | [Steam·미출시](https://store.steampowered.com/app/5248090/) | orders, ecology, economy |
| Moon Sweepers | 3 | [Steam·유료](https://store.steampowered.com/app/5335510/) | economy, automation, orders |
| Potato Please | 3 | [Steam·유료](https://store.steampowered.com/app/5266240/) | economy, automation, orders |

### 콘솔 (1)

| 작품 | 우선 | 경로 (앞쪽 우선) | 검증 축 |
|---|---:|---|---|
| Animal Crossing: New Horizons — Happy Home Paradise | 2 | [콘솔·유료](https://animalcrossing.nintendo.com/new-horizons/happy-home-paradise/) | placement, orders, view |

### 비게임/공식 자료 (1)

| 작품 | 우선 | 경로 (앞쪽 우선) | 검증 축 |
|---|---:|---|---|
| Dungeon Meshi (비게임 서사 레퍼런스) | 3 | [자료/다운로드·공개](https://delicious-in-dungeon.com/en/) | narrative, ecology |

### 식별 보류 (2)

| 작품 | 우선 | 경로 (앞쪽 우선) | 검증 축 |
|---|---:|---|---|
| Doodle God Idle / Grow Planet (제목 식별 필요) | 3 | 미확인: JoyBits Doodle God 공식 제품은 확인되지만 Idle/Grow Planet 표제와 일치 미확인; 후보를 서로 합치지 않음. | candidate |
| Idle World! | 3 | 미확인: Aviador/ InMobile의 Idle World(com.aviadorapps.idleuniverse)는 공식 확인되지만 Homa의 Idle World!와 동일한지 미확인; 원 후보 특정 후 추가. | candidate |

