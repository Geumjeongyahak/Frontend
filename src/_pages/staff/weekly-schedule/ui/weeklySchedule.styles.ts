import styled from "styled-components";
import { DISPLAY_PERIODS } from "@fsd/widgets/learning/weekly-schedule";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";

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

export const PageSection = styled.section`
  min-height: calc(100vh - ${layout.headerHeight});
  padding: 2.1875rem 3.125rem 3rem;
  background-color: ${colors.white};

  @media (min-width: 120rem) {
    min-height: calc(100vh - 7.1875rem);
    padding: 3.5rem 4.6875rem 4rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    padding: ${spacing.space32} ${spacing.space20} ${spacing.space40};
  }
`;

export const HeaderRow = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: ${spacing.space24};
  margin-bottom: ${spacing.space16};
  border-bottom: 1px solid ${colors.border};

  @media (max-width: ${layout.breakpointMobile}) {
    flex-direction: column;
    align-items: flex-start;
  }
`;

export const HeaderCopy = styled.div`
  display: grid;
  gap: ${spacing.space8};
`;

export const Title = styled.h1`
  margin: 0;
  color: #000000;
  font-size: 1.625rem;
  font-weight: 600;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: 2.5rem;
  }
`;

export const Description = styled.p`
  margin: 0;
  color: #64706c;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
`;

export const ScheduleShell = styled.div`
  display: grid;
  gap: ${spacing.space8};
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
  color: #b8b8b8;
  font-family: inherit;
  font-size: ${typography.fontSize16};
  font-weight: 900;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    color: #7f7f7f;
    outline: none;
  }
`;

export const WeekNavigatorLabel = styled.button`
  border: 0;
  background: transparent;
  padding: 0;
  color: #303030;
  font-family: inherit;
  font-size: ${typography.fontSize14};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
  cursor: pointer;

  &:hover,
  &:focus-visible {
    color: #111111;
    outline: none;
  }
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
  width: 1.625rem;
  height: 1.625rem;
  border-radius: 0.375rem;
  background-color: ${colors.white};
  color: #7f7f7f;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    border-color: #bdbdbd;
    color: #404040;
    outline: none;
  }

  .calendar-icon {
    width: 20px;
    height: 20px;
    margin-bottom: 0.9px;
  }

  @media (min-width: 120rem) {
    .calendar-icon {
      width: 22px;
      height: 22px;
      margin-bottom: 3px;
    }
  }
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

export const StateText = styled.p`
  margin: 0;
  padding: ${spacing.space24};
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius12};
  color: ${colors.muted};
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
`;

export const ScheduleStack = styled.div`
  overflow-x: auto;
  overflow-y: hidden;
`;

export const ScheduleContentTrack = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${spacing.space20};
  width: max-content;
`;

export const TableBlock = styled.div`
  display: grid;
  gap: ${spacing.space8};
  flex: 0 0 auto;
`;

export const ScheduleTitle = styled.h2`
  margin: 0;
  color: #1f2b28;
  font-size: ${typography.fontSize16};
  font-weight: 900;
  line-height: 1.25rem;
`;

export const TableScroll = styled.div`
  overflow-x: visible;
`;

export const ScheduleGrid = styled.div<{ $columns: number }>`
  display: grid;
  grid-template-columns: 8.5rem repeat(${({ $columns }) => $columns - 1}, 10.5rem);
  width: max-content;
  border: 1px solid ${colors.borderStrong};
  border-radius: 0.25rem;
  overflow: hidden;

  @media (min-width: 120rem) {
    grid-template-columns: 10rem repeat(${({ $columns }) => $columns - 1}, 12.5rem);
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 8rem repeat(${({ $columns }) => $columns - 1}, 9.75rem);
  }
`;

export const RowFragment = styled.div`
  display: contents;
`;

export const BaseCell = styled.div`
  min-width: 0;
  border-top: 1px solid ${colors.borderStrong};
  border-left: 1px solid ${colors.borderStrong};
`;

export const HeaderCell = styled(BaseCell)`
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.125rem;
  min-height: 3.25rem;
  padding: ${spacing.space8} ${spacing.space12};
  background-color: ${colors.pointSoft};
  color: #111;
  line-height: ${typography.lineHeight130};
  border-top: 0;

  &:first-child {
    border-left: 0;
  }
`;

export const HeaderDay = styled.span`
  font-size: ${typography.fontSize14};
  font-weight: 900;
`;

export const HeaderDate = styled.span`
  color: #64706c;
  font-size: 0.6875rem;
  font-weight: 700;
`;

export const ClassroomCell = styled(BaseCell)`
  display: grid;
  align-content: center;
  justify-items: center;
  gap: ${spacing.space4};
  min-height: 7rem;
  padding: ${spacing.space12};
  background-color: ${colors.pointSoft};
  text-align: center;
  border-left: 0;
`;

export const ClassroomName = styled.span`
  color: #111;
  font-size: ${typography.fontSize14};
  font-weight: 900;
  line-height: ${typography.lineHeight130};
  word-break: keep-all;
`;

export const ClassroomType = styled.span`
  color: #64706c;
  font-size: ${typography.fontSize13};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
`;

export const ScheduleCellButton = styled.button<{
  $status?: "EXCHANGED" | "SUBSTITUTED" | "CANCELLED" | "ABSENT" | "ATTENDED" | "CHECKED_OUT";
}>`
  display: grid;
  align-content: start;
  gap: ${spacing.space4};
  min-height: 7rem;
  padding: ${spacing.space8} ${spacing.space12};
  border: 0;
  border-top: 1px solid ${colors.borderStrong};
  border-left: 1px solid ${colors.borderStrong};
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
  cursor: pointer;

  &:hover {
    background-color: ${({ $status }) => {
      if ($status === "EXCHANGED") return "#efe8ff";
      if ($status === "SUBSTITUTED") return "#fff2b8";
      if ($status === "CANCELLED") return "#ffeceb";
      if ($status === "ABSENT") return "#ffeceb";
      if ($status === "ATTENDED") return "#e4f6d9";
      if ($status === "CHECKED_OUT") return "#ffe6f0";
      return "#fbfcfb";
    }};
  }

  &:focus-visible {
    box-shadow: inset 0 0 0 1px ${colors.point};
    outline: none;
  }
`;

export const TeacherRow = styled.div`
  position: relative;
  min-height: 1.5rem;
`;

export const StatusPill = styled.span<{
  $status: "EXCHANGED" | "SUBSTITUTED" | "CANCELLED" | "ABSENT" | "ATTENDED" | "CHECKED_OUT";
}>`
  position: absolute;
  top: 50%;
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
  line-height: ${typography.lineHeight130};
`;

export const TeacherName = styled.p<{ $assigned: boolean }>`
  margin: 0;
  padding-top: 0.15rem;
  color: ${({ $assigned }) => ($assigned ? "#111" : colors.muted)};
  font-size: ${typography.fontSize14};
  font-weight: ${({ $assigned }) => ($assigned ? 900 : 700)};
  line-height: ${typography.lineHeight130};
  text-align: center;
  word-break: keep-all;
`;

export const EmptyText = styled.p`
  margin: 0;
  padding-top: 0.15rem;
  color: ${colors.muted};
  font-size: ${typography.fontSize14};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
  text-align: center;
`;

export const PeriodList = styled.div`
  display: grid;
  gap: 0.1875rem;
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
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize13};
  }
`;

export const PeriodItem = styled.div`
  display: grid;
  grid-template-columns: 3.25rem minmax(0, 1fr);
  gap: ${spacing.space8};
  align-items: center;
  min-height: 1.7rem;

  @media (min-width: 120rem) {
    min-height: 2rem;
  }
`;

export const PeriodBadge = styled.span`
  color: #64706c;
  font-size: ${typography.fontSize13};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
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
  width: 6.4rem;
  min-height: 1.25rem;
  padding: 0 ${spacing.space8};
  border-radius: ${radii.radius999};
  background-color: ${({ $empty, $period }) => {
    return $empty ? "#f1f3f2" : DEFAULT_PERIOD_COLORS[$period as PeriodNumber];
  }};
  color: ${({ $empty, $period }) => {
    return $empty ? "#7c8581" : (PERIOD_COLOR_TEXT[$period as PeriodNumber] ?? "#1f2b28");
  }};
  font-size: ${typography.fontSize13};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
  text-align: center;

  @media (min-width: 120rem) {
    width: 8.4rem;
    height: 1.4rem;
  }
`;

export const SubjectNameText = styled.span`
  display: block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: ${spacing.space20};
  background-color: rgb(0 0 0 / 42%);
`;

export const ModalDialog = styled.div`
  display: grid;
  gap: ${spacing.space16};
  width: min(100%, 31rem);
  max-height: calc(100vh - 2.5rem);
  overflow-y: auto;
  padding: ${spacing.space20};
  border-radius: ${radii.radius12};
  background-color: ${colors.white};
  box-shadow: 0 1.5rem 4rem rgb(0 0 0 / 18%);
`;

export const ModalHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.space12};
`;

export const ModalHeaderContent = styled.div`
  display: grid;
`;

export const ModalTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space8};
  flex-wrap: wrap;
  margin-bottom: 0.125rem;
`;

export const ModalTitle = styled.h2`
  margin: 0;
  color: #111111;
  font-size: ${typography.fontSize18};
  font-weight: 900;
  line-height: ${typography.lineHeight130};
`;

export const ModalStatusPill = styled(StatusPill)`
  position: static;
  transform: none;
  flex: 0 0 auto;
`;

export const ModalDescription = styled.p`
  color: #64706c;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};
  margin-bottom: -0.25rem;
`;

export const CloseButton = styled.button`
  border: 0;
  background: transparent;
  padding: 0;
  color: #64706c;
  font-family: inherit;
  font-size: ${typography.fontSize14};
  font-weight: 700;
  cursor: pointer;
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
  background-color: #fcfcfc;
`;

export const ModalPeriodHeading = styled.h3`
  margin: 0;
  color: #64706c;
  font-size: ${typography.fontSize13};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
`;

export const ModalPeriodSubject = styled.p`
  margin: 0;
  color: #111111;
  font-size: ${typography.fontSize16};
  font-weight: 900;
  line-height: ${typography.lineHeight130};
`;

export const ModalPeriodTime = styled.p`
  margin: 0;
  color: #64706c;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight130};
`;
