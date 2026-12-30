---
required_docs:
  - docs/migration/phases/P0.md
  - docs/architecture/testing-conventions.md
---

# P0-07 · PR 검증 요약

## 범위

대시보드 Phase 26의 PR별 상태 비교를 기존 Verify Frontend 작업의 GitHub 단계 요약에 추가한다. 서비스, 대시보드, 공식 측정 이력과 배포 설정은 변경하지 않는다.

P0의 업무·시나리오 연결 기준과 테스트 규칙의 실행 근거 구분을 적용했다. `AGENTS.md`, `CONTRIBUTING.md`, 이관 안내·모델 배정 정책과 아키텍처 개요·FSD·의존성 규칙을 확인했다. 기존 매트릭스는 읽기 전용으로 사용한다.

## 동작

- 일반 `pull_request`에서 기준 SHA와 PR head SHA의 매트릭스를 각각 Git으로 읽는다. 병합 커밋의 상태를 PR head로 표시하지 않는다.
- 상태별 수, 업무·경로 수, 신규·삭제·상태 변경과 미해결 수를 표시한다. 변경 항목과 미해결 항목은 최대 60개를 표시한다.
- PASS·FAIL의 커밋과 근거, NOT RUN의 사유와 재개 조건, N/A의 사유가 없으면 UNKNOWN으로 분류한다. 중복 ID, 누락 참조와 근거 누락도 별도로 센다. 근거 파일의 내용과 실행 진위는 이 요약만으로 검증하지 않는다.
- 매트릭스나 커밋을 읽을 수 없으면 미확인으로 표시한다. 기준이 없으면 신규·삭제·변경 수를 계산하지 않는다.
- 기존 읽기 권한의 PR 검증에서 보고 전용 단계로 실행한다. 실패는 병합을 차단하지 않는다. 외부 메시지, 권한 변경, 게시와 배포는 수행하지 않는다.

## 검증

`node --test scripts/migration/test-pr-report.cjs`에서 합성 변경, 누락 근거, 잘못된 참조와 매트릭스 부재를 검사한다. 로컬 Git의 두 커밋을 사용해 실제 매트릭스의 요약도 확인했다. GitHub Actions의 실제 PR 실행은 미검증이다.
