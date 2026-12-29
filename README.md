# Arcane Vivarium

> 작은 마법 비바리움에서 시작해 하나의 세계를 창조하는 게임.

## 작업 트랙 선택

| 작업 | 시작 위치 |
|---|---|
| **지속 기획·시뮬레이션 연구** — 인크리멘털 경제, 의뢰, 배치/감상, 서사 및 논리 검증 | [기획 연구실](planning/README.md) · [Forest Island 비교 기준선](planning/design/BASELINE.md) · [검증 큐](planning/QUEUE.md) · [벤치마크 corpus/수급 자동화](planning/benchmarks/README.md) · [Codex 꾸준 모드 프롬프트](planning/CODEX.md) |
| **Phase 1 제품 구현** — 기존 Living Jar의 편집과 감상 검증 | 아래 Phase 1 계약 및 구현 프롬프트 |

기획 연구는 별도의 작업 브랜치/worktree에서 진행한다. 기존 3D 엔진, 렌더링, 에셋, 정적 배포와 Phase 1 구현 계약을 수정하는 작업이 아니다. 기획 연구의 채택 결과는 자동으로 제품 구현에 반영하지 않는다.

## Phase 1 — The First Garden

한 병에서 이끼·작은 돌·어린 고사리를 놓고 옮기고 다시 감상한다. 첫 배치 후 스스로 또 꾸미는지 확인한다. 기존 슬라임과 투어는 유지하며 장기 플레이 방식은 열어 둔다.

2026-12-27 · Phase 0 종료. Phase 1 개발 명세와 참조 모델을 준비했다. 이 브랜치에는 기획과 검증 도구가 있다. 원본 앱 소스의 위치와 재현 빌드는 [인계 목록](docs/PHASE-0-CLOSEOUT.md)에서 추적한다. [Living Jar 공개 데모](https://living-jar-production.up.railway.app/)는 Phase 0 버전이다.

| 먼저 읽을 문서 | 내용 |
|---|---|
| [Codex 구현 프롬프트](docs/PHASE-1-CODEX.md) | 기존 Living Jar 개발 작업 공간에서 구현을 시작할 때 사용 |
| [플레이 규칙](docs/PHASE-1.md) | 첫 1분, 편집 범위, 보류 사항, 완료 기준 |
| [개발 명세](docs/PHASE-1-IMPLEMENTATION.md) | 상태·명령, 입력, 렌더링, 시계와 구현 순서 |
| [사용자 시나리오와 인수 테스트](docs/PHASE-1-ACCEPTANCE.md) | 자동 검사와 브라우저 검수 절차, 판정 방법 |
| [결과 양식](spec/phase1/results.md) | 제품 검증 시 복사해 채울 기록표 |
| [AGENTS.md](AGENTS.md) | 개발 인계 지침 |

Node 22.12 이상에서 아래 명령으로 기획의 규칙 검사를 실행한다. 추가 의존성은 없다.

```sh
node --test spec/phase1/contract.test.mjs
```

제품 코드에 같은 검사를 연결하는 방법과 배포 메시로 배치 영역을 다시 확인하는 명령은 [인수 테스트](docs/PHASE-1-ACCEPTANCE.md)에 있다.

## 이전 단계와 장기 방향

[Phase 0](docs/PHASE-0.md)와 [당시 헌법](docs/CONSTITUTION.md)은 단일 실시간 3D 장면을 만들 때의 기록이다. [아트 디렉션](docs/ART-DIRECTION.md)과 [레퍼런스](docs/REFERENCES.md)는 소재·구도·검증의 배경을 제공한다.

판타지 생물을 생태학적으로 해석하고 고객 의뢰에 맞춰 비바리움을 제작·육성·납품하는 마법 공방을 탐색한다. 마나, 변이 거래, 세계 창조와 엔딩 이후 샌드박스는 장기 후보다. [로드맵](docs/ROADMAP.md)과 [서사](docs/NARRATIVE.md)의 구상은 Phase 1 범위에 포함되지 않는다.
