---
required_docs:
  - docs/migration/phases/P0.md
  - docs/architecture/overview.md
  - docs/architecture/fsd-conventions.md
  - docs/architecture/dependency-rules.md
  - docs/architecture/testing-conventions.md
---

# P0-04 · 대시보드 구조 이관 현황

## 범위와 근거

대시보드 Phase 25의 업무별 구조 조회를 기존 마이그레이션 화면에 추가한다. 기준은 `docs/migration/migration-map.json`의 legacy, targets, actual, status다. 서비스 코드와 실제 이관 상태는 변경하지 않는다. 기존 화면은 검증 시나리오를 계속 표시한다.

P0의 업무별 매핑 기준과 아키텍처 개요·FSD 규칙·의존성 규칙에 따라 원본 파일과 목표 모듈을 구분했다. 테스트 규칙에 따라 입력 검증과 렌더링을 별도로 확인한다. `AGENTS.md`, `CONTRIBUTING.md`, 이관 안내와 모델 배정 정책의 참조·검증 기록 규칙을 적용했다.

## 표시와 제한

- 업무를 선택하면 대표 원본, 예정 모듈, 기록된 실제 파일과 상태를 확인할 수 있다.
- planned는 미착수, in_progress는 이관 중, migrated는 이관 완료로 표시한다. 알 수 없는 상태와 없는 파일은 각각 미확인과 미기록으로 표시한다.
- 빌드 시 허용된 경로와 상태만 추출한다. 경로는 텍스트로 표시하며 외부 링크와 결정 사유는 공개하지 않는다.
- 표시된 상태는 지도에 기록된 값이다. 실제 파일 존재와 상태의 일치 여부는 `scripts/migration/check-map.cjs`로 별도 검사한다.

## 검증

뷰어 디렉터리에서 `npm test`로 25개 테스트가 통과했다. 신규 테스트는 위험 경로 제거, 미착수·미기록 표시, 원본 지도 35개 업무의 경로 보존을 확인한다. `npm run build`의 TypeScript 검사와 Vite 빌드도 통과했다. Vite는 기존 대형 번들 경고를 출력했다. 실제 이관 완료 여부와 브라우저 상호작용은 이 검사로 검증하지 않는다.

#256과 #257을 사용했다. Luna High에 구현을 요청했으며 실제 사용량과 모델은 확인 불가다. 전환 없음.

첫 CI에서 기존 브라우저 합성 데이터에 구조 정보가 빠져 2건이 실패했다. 구조 업무 선택과 미기록 경로 검증을 추가하고 시나리오 필터 검사의 범위를 분리했다. 로컬은 PLAYWRIGHT_CHROME=1로 마이그레이션 화면 브라우저 검사 3건 통과.
