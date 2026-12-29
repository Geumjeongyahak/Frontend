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

# P0-07 · 기존 원본 검증과 판정 근거 대조

#286·288 통합 후 검증 목록과 실제 검사를 대조했다. 결과와 입력 설명만 정리하고 기대값, 기준 이미지 및 서비스는 유지한다.

- [잘못된 글 번호](P0-05-boundaries.md)로 확인한 404와 변경 요청 부재는 D03·D04·D05·E01의 잘못된 글 표시 차단 근거로도 사용했다. 로그인 전 경로 처리만 검증했다.
- [관리자 경로](P0-05-staff-routes.md)의 R39와 R54는 문자 입력 시 조회 오류 또는 빈 제안 화면과 쓰기 요청 부재를 확인했다. R39의 NaN 요청과 400 응답은 원본 동작이다. 다른 번호나 역할로 확대 해석하지 않는다.
- [지원서](P0-05-testing-library.md)에서 미입력 답변 한 개만 보충한 후 나머지 필드도 이전 값과 동일한지 요청 본문 전체를 대조했다. A06 경계 동작만 통과다. 실제 저장과 관리자 조회는 판정하지 않았다.
- [공개 화면](P0-06-public.md) 최초 측정 66b8229와 재빌드한 bc8e908에서 동일 Chromium 145.0.7632.6으로 7경로 × 4너비를 비교했다. 28건 모두 기준 PNG 해시가 일치했다. 기준 대비 변경 픽셀과 재촬영 변경 픽셀은 모두 0개다. 다른 검사와 동시 실행해 시간 차이를 성능 개선으로 판정하지 않는다.

검증 목록은 PASS 37건, 원본 FAIL 1건, NOT RUN 133건이다. check-routes로 64경로·35업무·171시나리오의 연결을 확인했다. 실행 횟수와 통과한 시나리오 수는 다르다. 정책 v1에서 Luna High에 원본 대조를 요청하고 총괄이 본문과 증거를 대조했다. 실제 모델과 사용량은 미확인이다.
