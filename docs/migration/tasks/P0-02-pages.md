# P0-02 · 통합 이력과 게시 분리

40972fb의 [단계 지침](../phases/P0.md)과 [모델 정책](../model-routing.md), 계획서 부록 B의 이력 보존 및 복구 규칙을 적용한다. 필수 문서는 P0 기본 목록을 사용한다.

[브랜치 생성](https://github.com/Geumjeongyahak/Frontend/actions/runs/52575649771)과 [첫 병합](https://github.com/Geumjeongyahak/Frontend/actions/runs/52579174686)에서 record 성공 후 pages가 거부됐다. github-pages 환경은 dev만 허용한다. 배포 권한이나 브랜치 보호를 바꾸지 않고 게시 작업에만 동일한 브랜치 조건을 적용한다.

1. 통합 PR 병합 후 identify, browser, measure, record 결과와 quality-history의 실제 병합 SHA를 확인한다. migration/fsd의 pages 작업은 건너뛴다.
2. dev의 예약 실행은 매일 한국 시간 04시로 설정돼 있다. 공개 data/history-revision.txt와 quality-history HEAD가 다르면 기존 복구 절차가 게시한다. 예약 실행 시각은 지연될 수 있다.
3. 게시가 계속 실패하면 마지막 정상 공개 버전과 기록된 SHA를 비교한다. 권한이 있는 담당자는 dev의 Publish quality history에서 republish 옵션으로 기존 측정점만 재게시할 수 있다. 서비스 배포와 별개다.

검증 범위는 기존 이력 테스트, 조건 대조, PR 검사와 병합 후 실제 이력이다. 공개본 갱신은 해당 실행에서 확인할 때까지 미검증이다. 이후 dev 병합 전까지 기본 브랜치의 워크플로를 쓰는 이벤트는 기존 조건을 따를 수 있다.

총괄이 실패 로그와 환경 규칙을 대조하고 게시 조건을 수정했다. 상향 전환 없음. 실제 실행 모델과 사용량은 확인 불가다. 작업별 검증과 리뷰 결과는 PR에 연결한다.
