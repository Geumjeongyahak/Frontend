---
required_docs:
  - AGENTS.md
  - CONTRIBUTING.md
  - docs/migration/README.md
  - docs/migration/model-routing.md
  - docs/migration/phases/P3.md
  - docs/architecture/inspector.md
  - docs/architecture/overview.md
  - docs/architecture/fsd-conventions.md
  - docs/architecture/dependency-rules.md
  - docs/architecture/testing-conventions.md
---

# P3-03-view · Inspector 화면

계획서 8.5절과 부록 B에 따라 시간표 화면과 소스의 연결을 대시보드에 표시한다. 수집기는 별도 작업에서 담당한다. 화면, API, 인증 런타임과 배포 워크플로는 변경하지 않는다.

## 계획과 검증

수집 manifest의 SHA, 공개 상태, 이미지 해시와 영역 좌표를 검증한다. 공개 승인과 빌드 SHA가 확인된 자료만 화면에 연결한다. 영역 선택 시 소스의 커밋·라인과 업무·시나리오·API·상태·흐름 참조를 표시한다. 수집 자료가 없거나 불일치하면 미확인으로 표시한다. fixture로 유효·누락·불일치와 화면 렌더를 먼저 검사한다. 실제 공개 캡처 검증은 후속 작업이다.

모델 배정은 [정책](../model-routing.md)의 Worker·Tester GPT-6 Luna High다. 실제 실행 모델·추론 수준은 확인 불가다.

## 검증 결과

합성 Git 저장소로 승인·SHA·PNG 해시·크기·경로·소스 줄 범위와 지도 ID를 검사했다. 파일 수준 정적 import만 의존 관계로 표시하며 동적 호출은 증명하지 않는다. 선택 영역과 GitHub 줄 링크는 합성 데이터로 Chrome에서 확인했다. 실제 캡처 공개와 공식 병합 커밋의 화면 검증은 별도로 남는다.
