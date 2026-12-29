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

# P0-05 · 시간표 복사와 일지 검사의 순서 독립성

#255와 #261·264의 Playwright 검사가 같은 분반을 사용한다. tools/quality/browser/copy.pw.ts에서 복사 대상과 무관한 다른 기간의 데이터가 있더라도 보존 여부를 검사한다. 같은 기간의 기존 데이터는 여전히 거부한다. 서비스 소스와 테스트 판정 기준은 유지한다.

독립 DB 한 개에서 journal → mobile → copy 순서로 초기화 없이 실행해 3/3 통과했다. 409 직후 전체 목록을 대조하고 재시도 후 기존 항목과 신규 항목 수를 검증했다. 브라우저 테스트의 엄격한 타입 검사도 통과했다. 원본 화면과 요청 구현에는 변경이 없다. 오케스트레이터 직접 수행, 모델 라우팅은 공통 기록을 따른다.
