import styled from "styled-components";
import { colors, radii, spacing, typography } from "@fsd/shared/config";
import type { DISPLAY_PERIODS } from "@fsd/widgets/learning/weekly-schedule";

const DEFAULT_PERIOD_COLORS: Record<(typeof DISPLAY_PERIODS)[number], string> = {
  1: colors.noticeSoft,
  2: "#e7e9ff",
  3: "#e6f6ea",
};

const PERIOD_COLOR_TEXT: Record<(typeof DISPLAY_PERIODS)[number], string> = {
  1: "#9d2e28",
  2: "#3c48c7",
  3: "#26964a",
};

type PeriodNumber = (typeof DISPLAY_PERIODS)[number];

export const NavigatorCard = styled.section`
  display: grid;
  gap: ${spacing.space12};
  padding: 1.25rem;
  border-radius: 1.5rem;
  background: ${colors.white};
  box-shadow: 0 0.75rem 2rem rgba(0, 0, 0, 0.06);
`;

export const TableStack = styled.div`
  display: grid;
  gap: ${spacing.space16};
`;

export const HeaderTopRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.space12};
`;

export const HeaderCopy = styled.div`
  display: grid;
  gap: ${spacing.space4};
`;

export const HeaderBottomRow = styled.div`
  display: flex;
  justify-content: center;
`;

export const PanelTitle = styled.h2`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize18};
  font-weight: 800;
`;

export const Description = styled.p`
  margin: 0;
  color: #66725f;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
`;

export const WeekNavigator = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space8};
`;

export const WeekArrowButton = styled.button`
  border: 0;
  background: transparent;
  padding: 0;
  color: #8a8a8a;
  font-size: ${typography.fontSize16};
  font-weight: 900;
`;

export const WeekNavigatorLabel = styled.button`
  border: 0;
  background: transparent;
  padding: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 800;
`;

export const DatePickerWrap = styled.span`
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
`;

export const CalendarButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.875rem;
  height: 1.875rem;
  border: 1px solid #d7ddd3;
  border-radius: 0.625rem;
  background: #fbfcfa;
  color: ${colors.point};
`;

export const HiddenDateInput = styled.input`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  pointer-events: none; /* 마우스: showPicker 흐름 유지 */

  @media (pointer: coarse), (hover: none) {
    pointer-events: auto; /* 터치: 날짜 input이 탭을 직접 받음 */
    z-index: 1;
    font-size: 16px; /* iOS 포커스 시 자동 확대 방지 */
  }
`;

export const TableBlock = styled.section`
  display: grid;
  gap: ${spacing.space8};
  padding: 1.25rem;
  border-radius: 1.5rem;
  background: ${colors.white};
  box-shadow: 0 0.75rem 2rem rgba(0, 0, 0, 0.06);
`;

export const TableTitle = styled.h2`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize16};
  font-weight: 800;
`;

export const TableScroll = styled.div`
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: ${spacing.space4};
`;

export const ScheduleGrid = styled.div<{ $columns: number }>`
  display: grid;
  grid-template-columns: 6.75rem repeat(${({ $columns }) => $columns - 1}, 8.25rem);
  width: max-content;
  border: 1px solid #d9dfd5;
  border-radius: 1rem;
  overflow: hidden;
`;

export const RowFragment = styled.div`
  display: contents;
`;

const BaseCell = styled.div`
  min-width: 0;
  border-top: 1px solid #d9dfd5;
  border-left: 1px solid #d9dfd5;
`;

export const HeaderCell = styled(BaseCell)`
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.125rem;
  min-height: 3rem;
  padding: ${spacing.space8};
  background: #f4f8ef;
  border-top: 0;

  &:first-child {
    border-left: 0;
  }
`;

export const HeaderDay = styled.span`
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 800;
`;

export const HeaderDate = styled.span`
  color: #72806a;
  font-size: ${typography.fontSize13};
  font-weight: 700;
`;

export const ClassroomCell = styled(BaseCell)`
  display: grid;
  align-content: center;
  justify-items: center;
  gap: ${spacing.space4};
  min-height: 6.5rem;
  padding: ${spacing.space8};
  background: #f4f8ef;
  text-align: center;
  border-left: 0;
`;

export const ClassroomName = styled.span`
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 800;
  word-break: keep-all;
`;

export const ClassroomTypeText = styled.span`
  color: #72806a;
  font-size: ${typography.fontSize13};
  font-weight: 700;
`;

export const ScheduleCellButton = styled.button<{
  $status?: "EXCHANGED" | "SUBSTITUTED" | "CANCELLED" | "ABSENT" | "ATTENDED" | "CHECKED_OUT";
}>`
  display: grid;
  align-content: start;
  gap: ${spacing.space4};
  min-height: 6.5rem;
  padding: ${spacing.space8};
  border: 0;
  border-top: 1px solid #d9dfd5;
  border-left: 1px solid #d9dfd5;
  background-color: ${({ $status }) => {
    if ($status === "EXCHANGED") return "#f4efff";
    if ($status === "SUBSTITUTED") return "#fff8dc";
    if ($status === "CANCELLED") return "#fff4f3";
    if ($status === "ABSENT") return "#fff4f3";
    if ($status === "ATTENDED") return "#eef9e6";
    if ($status === "CHECKED_OUT") return "#fff1f6";
    return colors.white;
  }};
  text-align: left;
`;

export const TeacherRow = styled.div`
  position: relative;
  min-height: 1.5rem;
`;

export const StatusPill = styled.span<{
  $status: "EXCHANGED" | "SUBSTITUTED" | "CANCELLED" | "ABSENT" | "ATTENDED" | "CHECKED_OUT";
}>`
  position: absolute;
  top: 44%;
  left: -2%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  min-height: 1.125rem;
  border: 1px solid
    ${({ $status }) =>
      $status === "EXCHANGED"
        ? "#d7cafc"
        : $status === "SUBSTITUTED"
          ? "#eadb86"
          : $status === "ATTENDED"
            ? "#b7df9d"
            : $status === "CHECKED_OUT"
              ? "#f0b7cd"
              : "#f3b8b2"};
  border-radius: ${radii.radius999};
  background-color: ${({ $status }) =>
    $status === "EXCHANGED"
      ? "#eee7ff"
      : $status === "SUBSTITUTED"
        ? "#fff4b5"
        : $status === "ATTENDED"
          ? "#edf8e4"
          : $status === "CHECKED_OUT"
            ? "#fde8f1"
            : "#fde4e2"};
  padding: 0 ${spacing.space8};
  color: ${({ $status }) =>
    $status === "EXCHANGED"
      ? "#6846c9"
      : $status === "SUBSTITUTED"
        ? "#9e7a00"
        : $status === "ATTENDED"
          ? "#3e8f2a"
          : $status === "CHECKED_OUT"
            ? "#c64f83"
            : colors.notice};
  font-size: 0.6875rem;
  font-weight: 900;
`;

export const TeacherName = styled.p<{ $assigned: boolean }>`
  margin: 0;
  padding-top: 0.15rem;
  color: ${({ $assigned }) => ($assigned ? colors.text : colors.muted)};
  font-size: ${typography.fontSize13};
  font-weight: ${({ $assigned }) => ($assigned ? 800 : 700)};
  line-height: ${typography.lineHeight130};
  text-align: center;
  word-break: keep-all;
`;

export const ExchangeDateText = styled.p`
  position: absolute;
  top: 50%;
  right: 0;
  transform: translateY(-50%);
  margin: 0;
  color: ${colors.notice};
  font-size: 0.6875rem;
  font-weight: 800;
`;

export const PeriodList = styled.div`
  display: grid;
  gap: 0.1875rem;
`;

export const PeriodItem = styled.div`
  display: grid;
  grid-template-columns: 2.6rem minmax(0, 1fr);
  gap: ${spacing.space4};
  align-items: center;
  min-height: 1.4rem;
`;

export const PeriodBadge = styled.span`
  color: #72806a;
  font-size: ${typography.fontSize13};
  font-weight: 800;
`;

export const SubjectBlock = styled.span<{
  $status?: "EXCHANGED" | "SUBSTITUTED" | "CANCELLED" | "ABSENT" | "ATTENDED" | "CHECKED_OUT";
  $empty: boolean;
  $period: number;
}>`
  display: grid;
  align-items: center;
  justify-self: end;
  box-sizing: border-box;
  width: 4.8rem;
  min-height: 1.25rem;
  padding: 0 ${spacing.space8};
  border-radius: ${radii.radius999};
  background-color: ${({ $empty, $period }) =>
    $empty ? "#f1f3f2" : DEFAULT_PERIOD_COLORS[$period as PeriodNumber]};
  color: ${({ $empty, $period }) =>
    $empty ? "#7c8581" : (PERIOD_COLOR_TEXT[$period as PeriodNumber] ?? colors.text)};
  font-size: 0.75rem;
  font-weight: 800;
  text-align: center;
`;

export const SubjectNameText = styled.span`
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const StatePanel = styled.section`
  display: grid;
  justify-items: center;
  gap: ${spacing.space12};
  padding: 1.5rem;
  border-radius: 1.5rem;
  background: ${colors.white};
  box-shadow: 0 0.75rem 2rem rgba(0, 0, 0, 0.06);
  text-align: center;
`;

export const StateTitle = styled.h2`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize18};
  font-weight: 800;
`;

export const StateText = styled.p`
  margin: 0;
  color: #66725f;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  word-break: keep-all;
`;

export const PrimaryActionButton = styled.button`
  min-height: 3rem;
  padding: 0 1.25rem;
  border: 0;
  border-radius: ${radii.radius999};
  background: linear-gradient(90deg, #87c25c 0%, #5fc077 100%);
  color: ${colors.white};
  font-size: ${typography.fontSize16};
  font-weight: 800;
`;

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: end;
  justify-content: center;
  padding: 0 ${spacing.space16} ${spacing.space16};
  background: rgba(17, 17, 17, 0.4);
`;

export const ModalDialog = styled.div`
  width: min(100%, 30rem);
  display: grid;
  gap: ${spacing.space16};
  max-height: calc(100vh - 4rem);
  overflow-y: auto;
  padding: 1.25rem;
  border-radius: 1.5rem;
  background: ${colors.white};
  box-shadow: 0 -0.5rem 2rem rgba(0, 0, 0, 0.12);
`;

export const ModalHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.space12};
`;

export const ModalHeaderContent = styled.div`
  display: grid;
  gap: 0.125rem;
`;

export const ModalTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space8};
  flex-wrap: wrap;
  margin-bottom: 0.25rem;
`;

export const ModalTitle = styled.h2`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize18};
  font-weight: 800;
`;

export const ModalStatusPill = styled(StatusPill)`
  position: static;
  transform: none;
  flex: 0 0 auto;
`;

export const ModalDescription = styled.p`
  color: #72806a;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};
  margin-bottom: -0.25rem;
`;

export const CloseButton = styled.button`
  border: 0;
  background: transparent;
  padding: 0;
  color: #64706c;
  font-size: ${typography.fontSize14};
  font-weight: 700;
`;

export const ModalPeriodList = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const ModalPeriodCard = styled.div`
  display: grid;
  gap: ${spacing.space4};
  padding: ${spacing.space12};
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius12};
  background: #fcfcfc;
`;

export const ModalPeriodHeading = styled.h3`
  margin: 0;
  color: #72806a;
  font-size: ${typography.fontSize13};
  font-weight: 800;
`;

export const ModalPeriodSubject = styled.p`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize16};
  font-weight: 800;
`;

export const ModalPeriodTime = styled.p`
  margin: 0;
  color: #72806a;
  font-size: ${typography.fontSize13};
`;
