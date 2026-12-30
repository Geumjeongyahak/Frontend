---
required_docs:
  - docs/migration/phases/P0.md
  - docs/architecture/testing-conventions.md
---

# P0-02 · 격리 역할 검증

## 범위

기존 브라우저 검사에서 ADMIN과 GUEST 외에 MANAGER와 VOLUNTEER의 로그인과 접근 범위를 확인한다. 서비스 코드와 백엔드 운영 설정은 변경하지 않는다.

## 적용과 검증

- 백엔드 `dc1f48003764a26f3fe2ac5cbca865990228073d`의 `scripts/browser-e2e/compose.yml`과 `src/test/java/browser/BrowserServer.java`를 사용한다. Docker의 프로젝트·서비스, 포트 바인딩, DB tmpfs, 내부 네트워크, API 실행 명령과 프로필을 확인한다.
- 고정 루프백 주소에 직접 연결한다. 리다이렉트와 프록시는 사용하지 않는다. 기존 관리자와 방문자의 로그인, 합성 학생 조회와 방문자 거부를 확인한 뒤 관리자 API로 임의의 `example.test` 계정을 생성한다.
- 각 역할로 다시 로그인해 본인 정보의 역할, 학생 조회 성공, 사용자 목록 접근 거부를 확인한다. 근거는 `StudentController`의 교원 이상 조회 규칙과 `UserAdminController`의 관리자 또는 별도 권한 조회 규칙이다. 부서와 추가 권한은 부여하지 않는다.
- `npx playwright test --config=tools/quality/browser/playwright.config.ts`는 기존 브라우저 검사와 새 역할 검사를 함께 실행한다. 새 계정은 격리 DB에만 남으며 스택 종료 시 tmpfs와 함께 사라진다.
- 실행 결과와 미실행 사유는 PR에 기록한다. 프로젝트 모델 정책은 [모델 배정 정책](../model-routing.md)을 따른다.

## 실행 기록

- 기준 843a38c의 P0 지침과 테스트 규칙을 적용했다. guides에 Luna High 구현을 요청하고 총괄이 실제 Compose 작업 경로와 마운트를 대조했다. 상향 전환 없음. 실제 모델과 사용량은 확인 불가다.
- Windows, Node 22.22.0, 격리된 BE dc1f480에서 새 tmpfs로 초기화했다. 최초 관리자·방문자 스모크 확인 후 Playwright 3건이 21.1초에 모두 통과했다. 추가한 두 역할은 본인 정보 조회로 생성 결과를 재확인했다. 기존 역할 테스트 및 시각 검증 조건은 유지한다. 이 결과는 나머지 업무별 저장 검증을 포함하지 않는다.
