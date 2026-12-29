---
required_docs:
  - docs/migration/phases/P0.md
  - docs/architecture/testing-conventions.md
---

# P0-05 · Testing Library 교사 신청 경계

## 범위

A06 교원 모집의 신청서 필수 답변과 제출 요청을 실제 화면에서 확인한다. 기존 테스트와 서비스 코드는 유지한다. 인증 세션과 시간표·신청 API는 합성 데이터와 MSW로 대체한다.

P0의 기능 회귀 기준과 테스트 규칙에 따라 화면의 접근 가능한 레이블과 버튼을 사용한다. `AGENTS.md`, `CONTRIBUTING.md`, 이관 안내·모델 배정 정책과 아키텍처 문서를 확인했다.

## 의존성

공식 [React Testing Library 설치 안내](https://testing-library.com/docs/react-testing-library/intro/)와 [설정 안내](https://testing-library.com/docs/react-testing-library/setup/) 및 설치된 README를 확인했다. 개발 의존성으로 `@testing-library/react@16.3.3`과 필수 peer인 `@testing-library/dom@10.4.2`를 추가했다. 설치된 React 19.2.4와 React DOM 19.2.4는 React 패키지의 peer 범위에 들어간다. 두 패키지의 Node 최소 버전은 18이며 프로젝트는 22.22.0을 사용한다.

잠금 파일에는 두 패키지와 필요한 전이 의존성만 추가했다. 기존 패키지 항목의 버전은 바뀌지 않았다. 별도 사용자 이벤트·매처 패키지는 추가하지 않았다.

## 검증

`npm test -- components/apply/TeacherApplyFormPage.required.test.tsx`에서 필수 답변을 비웠을 때 제출 요청이 없고, 완성 후 정확한 값으로 한 번 제출해 상태 화면으로 이동하는지 확인한다. 브라우저별 유효성 및 실제 서버 저장 결과는 이 jsdom/MSW 테스트의 검증 범위 밖이다.
