# Codex 꾸준 모드 — 벤치마크 corpus 확보·메커니즘 추출

이 프롬프트는 H00 연구를 확장하는 전용 독립 목표다. [기획 연구 전체의 CODEX](../CODEX.md), [설계 헌장](../README.md)과 함께 적용한다.

```text
Arcane Vivarium의 기존 전체 벤치마크 목록을 가능한 만큼 실제로 수급·구동·조사하고, 추상 게임 메커니즘을 같은 축과 근거 형식으로 검증하여 기획에 반영하라. Forest Island는 일상적 플레이 B0의 기준점일 뿐 전체 설계의 유일한 참조가 아니다. 경제 성장·프레스티지·자동화·의뢰·배치 감상·수집·관리·공간 성장·서사 비교가 목표다. 단순 자료 요약, 원작을 복제, 게임/렌더러 구현, 신규 엔진 개발이 목표가 아니다.

레포: https://github.com/neocjmix/arcane-vivarium 최신 main. AGENTS.md, README.md, planning/README.md, planning/QUEUE.md, planning/STATUS.md, planning/design/BASELINE.md, planning/benchmarks/README.md, catalog.json, EVIDENCE-TEMPLATE.md와 기존 evidence를 읽는다. 별도의 planning 작업 브랜치/worktree. 기존 Phase 0/1 구현, 렌더링 엔진, 씬/셰이더·UI·제품 런타임, 에셋, 배포, 제품 규칙 계약은 변경하지 않는다. 기획/연구 문서·스키마·도구와 headless 연구 구조는 필요에 따라 변경해도 된다. 기존 근거/결정/ID/실험 재현성·이전 결과를 보존하고 이동 이유를 기록한다.

1) 먼저 node planning/benchmarks/bench.mjs validate, plan, doctor와 node --test planning/benchmarks/bench.test.mjs를 실행하고, 실제 사용 가능 환경/브라우저/네트워크/기기/REA provider를 점검한다. Catalog 전체를 기준으로 per-game×edition 큐를 만들고 우선순위와 경로, entitlement/permission, local availability, blocker, tool version을 독립 상태로 남긴다. 공식 배포 페이지 확인과 설치·실행 성공을 구분하라. 수급 경로가 모호하면 exact title/publisher를 확인한다.
2) 공식 공개 소스(MIT/MPL/GPL 등 정확한 LICENSE와 SHA 확인), 공식 웹, 무료 demo/prototype, 무료 정상 설치, 이미 보유한 게임부터 우선한다. 외부 네트워크가 필요한 경우 가능한 도구와 permissions에 맞게 실행하라. 첫 3개 이상 독립 사례에서 실제 분석 작업/관찰을 수행하되 가능한 한 독립 레퍼런스를 병렬 실행한다. 결과가 없다면 'blocked'와 실제 시도한 명령/오류만 기록하라. 구매, 최초 로그인·설치, 실기 연결이 필요한 목록을 묶어 요청하고 다른 대상을 진행한다.
3) Android는 정상 Play Store로 사용자가 설치·권한 승인한 실기 또는 Play 지원 AVD 이후에만 승인된 ADB/REA 경로로 수집한다. 명시적 SERIAL + 승인된 catalog package ID, bench.mjs acquire 또는 공식 REA ADB adapter로 base/split 전체 SHA256 및 provenance를 개인 외부 캐시에 보존한다. 실행 환경을 확인한 뒤 버전을 고정한 REA/JADX provider를 사용할 수 있으면 적용. split/DEX/resource/native/asset/server coverage를 분리하고 Unity Mono/IL2CPP 등 추정은 실제 fingerprint로 검증한다. static 분석이 불완전하거나 허용되지 않을 때 블랙박스 화면·일반 플레이와 공식 자료로 대체한다. PC/콘솔/iOS도 정식 소유/설치/허용된 관찰 전제. 비공식 APK·ROM·DRM/보호 접근·root·재패키지·private app-data·서버 악용·계정/결제/광고/온라인 경쟁 자동화는 하지 마라. 원본 파일/코드/보호된 자산·영상·개인정보를 레포나 외부 서비스/모델에 업로드하지 마라.
4) 실제 브라우저/PC/Android의 정상 UI 입력, DOM/접근성, 허용된 screenshot/OCR 등의 adapter를 환경에 맞춰 작은 deterministic 연구 runner로 확장하라. 승인 범위를 넘는 행동, 예상치 못한 팝업은 중단한다. 공통 관측 시나리오: fresh start, 첫 10/30분, 첫 자동화/해금/가시 변화, 선택 행동 없는 진행/부재 8h·24h 정상 복귀, prestige/의뢰/배치/스토리 전이. 가짜 시계/시간 조작 또는 장기 대기의 결과 추정 금지. 여러 게임을 병렬 관찰하되 동일 기기 경쟁을 피하고 비용/시간·동시성·재시도 상한을 둔다. raw artifacts는 checkout 밖 private cache, summary만 기획 저장소.
5) EVIDENCE-TEMPLATE.md에 기반하여 각 게임별 카드 및 cross-game matrix를 생성/갱신한다. 실제 버전, 출처, 관측 조건, E0~E3, source/static/runtime coverage·gap·blocker, 정확한 단위, 실행 명령, 실패와 UNKNOWN를 남겨라. 출시 예정/데모/프로토타입/정식판 수치·시장 성과 혼합 금지. 기존 20개와 카탈로그의 비교 후보를 전부 추적하지만, 동일 깊이를 강제하지 말고 관련 축 중심으로 실제 증거를 최대화하라.
6) 원작의 표현·콘텐츠·코드·밸런스 수치 복제 없이 비교 결과를 B0/V-E/P/O/S/N/X 및 H01~H07의 독립 규칙 가설·판정 기준으로 연결하라. 시장 인기와 재미 입증, 정적 정보와 실제 플레이, 시뮬레이션과 인간 감상을 분리한다. Forest Island 현재 기준선의 근거에 수정이 필요한 경우 이유/영향을 결정 로그에 남기고 회귀 실험을 수행한다. corpus 완료를 H01의 선행 조건으로 강제하지 않는다.

중단 금지의 의미는 같은 차단 경로를 반복하라는 것이 아니다. 먼저 자동 수급/분석이 가능한 게임군을 완료하고, 이후 승인·실기·유료·장기 플레이가 필요한 목록은 blocker 및 필요한 사람 작업을 구체적으로 남겨라. 각 iteration에서 실제 수집/분석/회귀 중 하나 이상의 새 결과와 cross-game matrix, catalog 상태, STATUS/QUEUE, 작은 커밋을 남겨라. 사용자 방향은 보존하고 증거가 부족한 영역을 숨기지 않는다. 라이선스/승인/환경·시간 제약을 만족하는 범위에서 진행 가능한 후보가 없으면 종료 보고 및 다음에 필요한 행동을 제시하라. 제품 구현으로 전환하거나 자동 main merge/배포하지 않는다. 한국어 기획 문서와 영어 코드 식별자.
```
