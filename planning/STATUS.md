# 기획 연구 체크포인트

2026-12-30 (KST): 전체 벤치마크 corpus 수급·분석 구조와 로컬 CLI 준비. 기준 main: 42c396f652a4064be98048c1da71250c1abd6862.

- H00: [공식 수급 경로 카탈로그](benchmarks/catalog.json) 60개 항목, 104개 route (기존 20종 전부, 비게임 1, 추가 식별 대기 2 포함). [작업/분류 문서](benchmarks/README.md), [전용 Codex 목표](benchmarks/CODEX.md), [증거 카드 양식](benchmarks/EVIDENCE-TEMPLATE.md). H00 전체는 미완료이며 공식 링크 확인과 실제 수급·구동을 구분한다.
- 실행 `node planning/benchmarks/bench.mjs validate` (60/104 OK), `node --test planning/benchmarks/bench.test.mjs` (10/10 통과, mock ADB 포함), `node planning/benchmarks/bench.mjs doctor` (Node 24.24.0, Java runtime 21; adb/javac/apksigner/rea 미설치), plan dry-run 확인. 실제 APK 수급·REA·게임 구동은 미실행.
- 다음 H00: 접근 가능한 공식 공개 소스/웹/무료 데모와 직접 관찰 가능한 루트부터 실행, 설치/구매/실기/권한은 승인 요청 목록에 모으고 막히지 않은 게임을 계속 분석. H01의 headless B0 연구는 별도 병렬 진행. 사용자 기기 접속/연구 원본 취득·업로드 없음. 기존 제품 구현 트랙 변경 없음.

---

## 이전 체크포인트

2026-12-29 (KST): 사용자 요청에 따라 Forest Island를 일상 플레이의 1차 기준으로 선택했다. 이전 기준 커밋: 2e1ad2c68392b047d419a3d50f9a9620a8acb73c.

- H00 부분 진전: [Forest Island 실제 시스템 조사](evidence/forest-island.md)와 [비교 기준선 B0](design/BASELINE.md) 추가. 최신 앱 설명 및 변경 기록, 초기 실제 플레이 자료, 후속 이용자 보고를 구분했다.
- 현재 baseline: B0 = 비수익화, 지속 세계, 환경과 동물의 생산/재투자, 조기 자동화, 가시 이정표, 관찰/복귀. 다른 후보 게임은 보완 레퍼런스로 남긴다.
- H01 다음 실행: B0의 최소 headless 모델, 독립 규칙 테스트와 정책 스크립트/데이터/실험을 작성해 실제로 실행한다. 초기 10분, 1h, 10h와 저빈도 방문을 비교하고 가시 변화·필수 조작·정체·자동화 도달을 측정한다.
- H02 이후: B0 및 V-E의 적합한 비교군에 V-P/V-O/V-S/V-N을 하나씩 비교한다. 특히 Forest Island의 초기 기록에는 프레스티지가 없었으므로 의뢰 납품은 별도 보조 레퍼런스(Idle Planet Miner 등)를 확인하고 지속 세계 대비 검증한다.
- 증거의 한계: iOS 4.2.0 직접 계측 없음. 3.22에서 성장 시스템 개편이 공지되었다. 현행 생산 수치/가격/쿨다운/해금 수치, 정확한 배치 및 오프라인 규칙, 현행 프레스티지 유무는 미확인. 추정 수치를 실제 게임 관찰로 표기하지 않는다.
- 이번 변경은 기획 기준선 지정 및 문서 인계다. 경제 시뮬레이션, 서사 검사 및 기존 Phase 1 자동 테스트를 이번에 실행하지 않았다. 제품/렌더러/에셋/배포는 변경하지 않았다.
