---
required_docs:
  - docs/migration/phases/P0.md
  - docs/architecture/testing-conventions.md
---

# P0-06 · 공개 화면 전후 비교

## 범위

P0-06 공개 화면 수집 결과 두 실행을 로컬 정적 보고서로 비교한다. 서비스와 대시보드, 공식 이력은 변경하지 않는다. 대상은 기존 수집기의 7개 경로와 4개 너비다. 인증 화면과 수집하지 않은 상태는 미검증으로 남는다.

## 사용

저장소 루트에서 실행한다. 두 ID는 `.quality-results/verification-public/` 아래 실행 폴더 이름이다.

```sh
node tools/quality/verification/compare.cjs BEFORE_RUN AFTER_RUN
node --test tools/quality/verification/test-compare.cjs
```

출력 경로의 `index.html`을 로컬에서 연다. 보고서와 PNG는 무시되는 `.quality-results/verification-public-comparisons/` 아래 새 폴더에 생성된다. 외부 전송이나 게시 기능은 없다.

## 판정

- 실행 ID, 커밋, 경로, 화면 크기, 이미지 해시와 PNG 형식을 검사한다. 브라우저·언어·시간대·시각이 다르면 비교 불가다. 한쪽이라도 파일이 없으면 미수집이다.
- 두 화면과 달라진 픽셀을 빨간색으로 표시한 PNG를 나란히 보여 준다. cold/warm 중앙값과 차이를 표시한다. 측정값이 없으면 미측정으로 표시한다.
- 픽셀 차이는 자동 합격 판정이 아니다. 폰트·운영체제 등 수집기에 기록되지 않은 환경 차이는 별도 확인이 필요하다. PNG는 수집기가 생성하는 비인터레이스 8비트 RGB/RGBA만 지원한다.
- P0의 화면 기준 확보와 테스트 규칙에 따라 누락·비호환·변경 픽셀을 합성 파일로 검증한다. 실제 수집 결과 비교는 로컬 자료에서만 수행한다.

Node 22.22.0에서 단위 테스트 3개가 통과했다. 기존 로컬 수집 두 건을 비교하여 23개 비교와 5개 미수집을 확인했다. 전체 수집 결과를 자기 자신과 비교한 경우 28개가 비교되었다. 생성 결과는 저장소에 포함하지 않았다.

#267의 파일 형식을 사용했다. Luna High에 구현을 요청했다. 실제 모델과 사용량 확인 불가, 전환 없음.
