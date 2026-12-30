---
required_docs:
  - AGENTS.md
  - CONTRIBUTING.md
  - docs/migration/README.md
  - docs/migration/model-routing.md
  - docs/migration/phases/P0.md
  - docs/migration/reports/README.md
  - docs/architecture/testing-conventions.md
---

# P0-07 · 이관 전 기준선 매니페스트

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 대시보드 Phase 28을 위한 생성·검증 도구다. 기준선 승인이나 P0-07 완료 판정은 별도다.

## 생성과 검증

저장소 루트에서 Node와 Git으로 실행한다. 프런트엔드와 격리 백엔드 저장소에 지정 커밋의 Git 객체가 있어야 한다. 도구는 네트워크 접근을 차단하고 작업 트리 대신 `git show`로 파일을 읽는다.

```sh
node scripts/migration/baseline.cjs create --frontend . --backend ../fsd-backend --tools-commit <full-40-character-sha> --out <new-manifest.json>
node scripts/migration/baseline.cjs verify <manifest.json> --frontend . --backend ../fsd-backend --expected-sha256 <pinned-payload-digest>
node --test scripts/migration/test-baseline.cjs
```

생성 파일은 기존 파일을 덮어쓰지 않는다. `manifestSha256`은 해당 필드를 제외한 JSON의 압축 직렬화 바이트에 대한 SHA-256이다. 파일 자체의 해시와 다르다. 신뢰할 수 있는 리뷰 기록에 이 값을 별도로 고정해 검증한다. 외부에 고정된 값 없이 검증하면 다른 도구 커밋으로 새로 작성한 매니페스트의 교체까지 판별할 수 없다.

## 포함 내용

- 서비스 [원본](https://github.com/Geumjeongyahak/Frontend/commit/f91ea9b9aba255fe2451c38a3dacd2e613d5daca), [격리 백엔드](https://github.com/Geumjeongyahak/Backend/commit/dc1f48003764a26f3fe2ac5cbca865990228073d), 검증 도구의 전체 커밋과 트리 ID
- 원본 잠금 파일과 검증 도구 잠금 파일, 브라우저 테스트·설정, 격리 백엔드 실행 파일의 SHA-256
- 검증 목록의 상태별 건수와 상태·API·이관 매핑, 공개 화면 측정 JSON의 해시와 기록 수·리비전·경로
- 검증 도구 커밋에 고정한 작업·보고서 링크와 [원본 품질 근거](https://github.com/Geumjeongyahak/Frontend/blob/quality-history/branches/ef260e9aa3c673af240d17a2660480361a8e081d1ffeca2a5ed0e3219fc18567/reports/f91ea9b9aba255fe2451c38a3dacd2e613d5daca.json) 링크. 외부 품질 이력은 가져오지 않았다.

## 확인 결과

- 도구 커밋 `8e6c02e4c6f06691ea3d0b9e54a53f9eb881b00b`로 임시 파일을 생성하고 재검증했다. 상태는 PASS 22개, NOT RUN 149개, 공개 측정 28개, 브라우저 테스트 20개다. 임시 매니페스트의 페이로드 해시는 `2294bf921a1da4e4111cd128035879e2cece2124728fc0aa444186843d39382f`였다.
- 상태 건수를 바꾼 임시 사본은 검증이 실패했다. 합성 Git 저장소 테스트는 작업 트리 변경 무시, 해시·건수·링크 변조, 고정 해시 불일치와 커밋 불일치를 확인한다.
- 통합 커밋 `14e78a6bc5a5a129bdafed65b99d9821225d56ed`으로도 임시 생성과 고정 해시 재검증이 통과했다. PASS 22개, NOT RUN 149개, 공개 측정 28개, 브라우저 테스트 20개와 해시 대상 68개였다. 페이로드 해시는 `35805d0c08e624c70de0fc968687281f212d345607ed0db440fbeb528e54f930`이다. 최종 통합 커밋 고정은 별도다.
- 기존 상태와 측정 기록을 수집했다. 서버, 브라우저, 원격 품질 이력을 다시 실행하거나 검증한 결과는 아니다. 실제 기준선 파일은 이 작업에서 커밋하지 않았다.

## 모델 실행 기록

정책상 구현·테스트 요청은 GPT-6 Luna High, 문서 작성은 GPT-6 Luna Medium이다. 실제 실행 모델과 추론 수준, 사용량은 별도 실행 로그에서 확인할 수 없다. 모델 전환 요청은 없으며 정책 준수 여부는 확인 불가다.
