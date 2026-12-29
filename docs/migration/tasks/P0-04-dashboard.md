---
required_docs:
  - AGENTS.md
  - CONTRIBUTING.md
  - docs/migration/README.md
  - docs/migration/model-routing.md
  - docs/migration/phases/P0.md
  - docs/architecture/overview.md
  - docs/architecture/testing-conventions.md
  - docs/architecture/fsd-conventions.md
  - docs/architecture/dependency-rules.md
---

# P0-04-dashboard · 마이그레이션 검증 조회

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 5.2, 6장과 대시보드 Phase 24를 참조했다.

## 범위

분석 정보에서 마이그레이션 검증 화면을 연다. 빌드 시점의 [검증 매트릭스](../verification-matrix.json)와 [진행 기록](../progress.json)을 읽어 서비스 기준, 조사 기준, 빌드 SHA와 진행 중 PR 및 마지막 기록된 병합을 표시한다. 현재 선택한 공식 측정점의 결과와 별도이며 기존 점수와 이력 계산은 변경하지 않는다.

업무, 역할, 상태 및 검색어로 시나리오를 조회하고 기대 결과, 검사 수준, 실행 근거, 재개 조건과 조사 기준 소스 링크를 확인할 수 있다. PASS·FAIL에 커밋과 허용된 근거 경로가 없거나 N/A에 사유가 없으면 미실행으로 분류하고 누락 사유를 표시한다. 허용된 경로만 링크하며 원본 입력과 초기 상태, 임의의 증거 문자열은 내보내지 않는다. 기대 결과와 사유 등 표시 문구는 저장소에서 공개 가능한 내용으로 관리해야 한다.

## 검증

- `npm ci --prefix tools/quality/viewer`
- `npm run build --prefix tools/quality/viewer`
- `npm test --prefix tools/quality/viewer` 22개 통과
- `npm run typecheck:tests --prefix tools/quality/viewer` 통과
- `npm run test:browser --prefix tools/quality/viewer -- e2e/migration.spec.ts` 로컬 Chrome과 합성 시나리오로 3개 통과

파일 누락, 잘못된 링크, 상태별 근거, 필터 초기화, 빈 결과, 키보드 및 모바일을 검사했다.

## 남은 범위

실제 역할별 기능·UI·API 실행 결과는 매트릭스의 근거가 준비되어야 확인할 수 있다. 전후 이미지와 차이 영역 비교는 이 화면에서 제공하지 않는다. 운영 배포와 실제 측정 이력 변경은 수행하지 않았다. 이 기록은 P0-04 전체 완료 판정이 아니다.

#252 및 #253 병합 후 d39fb9b에서 시작했다. Luna High에 구현과 검증을 요청했고 총괄이 표시 필드와 링크, 빌드 경계를 검토했다. 실제 모델 및 사용량은 확인 불가이며 전환은 없었다.
