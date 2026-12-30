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

# P0-07 · 통합 검사와 미검증 목록 대조

#268과 #273 이후 통합 브랜치의 검사 결과를 원본과 대조한다. 진행 기록, 검증 목록과 단계 보고서를 갱신한다. 서비스 코드와 검사 기준은 변경하지 않는다.

#278 병합 시점까지의 검증 자료를 대조했다. 지정 커밋의 작업 기록이 있는 경우만 통과와 실패로 기록한다. 근거가 없는 항목과 일부 수준만 확인한 항목은 미검증으로 남긴다. 총괄 직접 수행, 모델·사용량 미확인, 전환 없음.
