# Arcane Vivarium

> 작은 마법 비바리움에서 시작해 하나의 세계를 창조하는 게임.

## Status: Phase 0 closed · Phase 1 preparation

**Minimal Scope, Extreme Fidelity.**

첫 릴리즈는 게임 MVP가 아니다. 실사 매크로 사진에 가까운 미니어처 비바리움을 브라우저에서 실시간으로 렌더링하는 단일 장면의 비주얼 데모다. 평범한 유리병, 이끼, 흙, 바위, 작은 생물 하나에 집중한다.

Phase 0 종료(2026-12-27 사용자 선언). [공개 데모](https://living-jar-production.up.railway.app/)는 보존한다. 개발 원본 소스와 배포 기준선의 인계는 [Phase 0 closeout](docs/PHASE-0-CLOSEOUT.md)에 기록한다.

**다음 단계 제안: Phase 1 — The First Garden.** 기존 시각 품질을 유지하면서 작은 환경 편집과 슬라임의 가시적 반응으로 제작의 재미를 검증한다. 상세 범위와 헌법은 사용자 검토 전이며, Phase 1 구현은 아직 승인되지 않았다.

## Start here

| 문서 | 역할 |
|---|---|
| [AGENTS.md](AGENTS.md) | Codex 및 코딩 에이전트 작업 지침 |
| [Phase 1](docs/PHASE-1.md) | 다음 단계 제안: 가설, 헌법, 최소 범위, 완료 기준 |
| [Phase 0 closeout](docs/PHASE-0-CLOSEOUT.md) | 종료 기록 및 소스 인계 Gate 0 |
| [Constitution](docs/CONSTITUTION.md) | Phase 0의 역사적 구현 원칙 |
| [Phase 0](docs/PHASE-0.md) | 구현 범위, 순서, 완료 기준 |
| [Art direction](docs/ART-DIRECTION.md) | 오브젝트, 구도, 재질, 시각 검증 |
| [References](docs/REFERENCES.md) | fuzzwaa 제작 기법 및 원문 링크 |
| [Roadmap](docs/ROADMAP.md) | 비구속적 확장 가능성 |
| [Narrative](docs/NARRATIVE.md) | 비구속적 스토리 후보 |

Phase 0 문서들은 당시의 계약으로 보존한다. Phase 1은 승인 시 PHASE-1.md가 해당 단계 구현 계약이 된다. 로드맵 및 서사는 구현 요구사항이 아니다.

## Long-term concept

판타지 생물을 생태학적으로 해석하고, 고객 의뢰에 맞춰 비바리움을 제작·육성·납품하는 마법 공방 게임을 탐색한다. 마나와 마법, 생물 교배 및 변이 거래, 세계 창조와 엔딩 이후 샌드박스는 장기 후보이다. 각 챕터는 독립적인 가치와 중단 가능 지점을 갖도록 한다. 세부 기획은 향후 검증에 따라 수정한다.

## Implementation handoff

Codex는 AGENTS.md, Phase 0 closeout, Phase 1 제안을 먼저 읽는다. 우선 원본 소스 위치, 빌드/에셋 생성 절차와 공개 기준선을 정리한다. 사용자 승인 이후에만 Phase 1 스파이크를 별도 개발 브랜치에서 시작한다. 배포 전용 브랜치와 공개 Phase 0 URL을 변경하지 않는다.
