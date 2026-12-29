# 아키텍처 개요

FSD는 책임별 Layer, 업무·화면별 Slice, 역할별 Segment로 코드를 구성한다. 목표 구조는 아래와 같다. 현재 라우트와 기존 `components/`, `api/`, `pwa/` 등의 코드는 이관 진행에 따라 함께 존재할 수 있다.

| 계층     | 책임                                    |
| -------- | --------------------------------------- |
| App      | 서비스 초기화, 전역 스타일, 공급자 설정 |
| Pages    | 완성된 화면과 화면 전용 로직            |
| Widgets  | 독립적인 복합 화면 영역                 |
| Features | 재사용되는 사용자 행동                  |
| Entities | 업무 데이터와 관련 규칙                 |
| Shared   | 업무와 무관한 UI와 기술 기반            |

목표 경로는 `src/_app`, `src/_pages`, `src/widgets`, `src/features`, `src/entities`, `src/shared`다. 루트 `app/`은 Next.js 라우팅을 담당한다. Processes 계층은 사용하지 않는다.

화면에서 시작해 독립 영역과 재사용 행동을 분리한다. 같은 업무 규칙은 책임을 가진 하위 계층에 둔다. PC와 모바일의 업무 규칙은 공유하되 화면 배치와 조작은 각 화면에서 관리할 수 있다.

상세 기준은 [FSD 규칙](fsd-conventions.md), [의존성 규칙](dependency-rules.md), [테스트 규칙](testing-conventions.md)을 참고한다.
