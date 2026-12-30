import styled from "styled-components";
import { SectionCard, SectionTitle, SmallButton } from "@fsd/shared/ui/admin-controls";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";
import { PERIOD_COLOR_TEXT, type PeriodNumber } from "../model/lessonSchedulePresentation";

export const ScheduleCard = styled(SectionCard)`
  padding-top: 0;
`;

export const ScheduleStack = styled.div`
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: flex-start;
  gap: ${spacing.space20};
  overflow-x: auto;
`;

export const ScheduleContentArea = styled.div`
  min-width: 0;
  overflow: hidden;
  padding-top: ${spacing.space12};

  &:focus-visible {
    outline: 2px solid ${colors.point};
    outline-offset: 2px;
  }
`;

export const ScheduleHeaderRow = styled.div`
  min-height: calc(2.25rem + ${spacing.space32} + 1px);
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${spacing.space12};
  padding: ${spacing.space16} 0;
  border-bottom: 1px solid ${colors.border};
  background-color: ${colors.white};

  ${SectionTitle} {
    margin: 0;
  }
`;

export const MonthNav = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space4};
`;

export const MonthLabel = styled.span`
  min-width: 6.5rem;
  color: ${colors.text};
  font-size: ${typography.fontSize16};
  font-weight: 800;
  text-align: center;
`;

export const LegendSwatch = styled.span<{ $color: string }>`
  display: inline-block;
  width: 0.875rem;
  height: 0.875rem;
  border: 1px solid ${({ $color }) => $color};
  border-radius: ${radii.radius999};
  background-color: ${({ $color }) => $color};
`;

export const IconButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: ${radii.radius999};
  background-color: transparent;
  color: #64706c;
  cursor: pointer;
  line-height: 0;

  svg {
    display: block;
    width: 1.125rem;
    height: 1.125rem;
  }

  &:hover {
    background-color: #f6f8f7;
    color: #1f2b28;
  }

  &:focus-visible {
    outline: 2px solid ${colors.point};
    outline-offset: 2px;
  }
`;

export const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space4};
  margin-left: auto;
`;

export const PeriodChangeNotice = styled.p`
  margin: 0;
  padding: ${spacing.space8} ${spacing.space12};
  border-radius: 0.375rem;
  background-color: ${colors.noticeSoft};
  color: #9d2e28;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};
`;

export const TableBlock = styled.div`
  display: grid;
  gap: ${spacing.space8};
  flex: 0 0 auto;
`;

export const ScheduleTitle = styled.h3`
  margin: 0;
  color: #1f2b28;
  font-size: ${typography.fontSize16};
  font-weight: 900;
  line-height: 1.25rem;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize16};
  }
`;

export const TableScroll = styled.div`
  overflow-x: visible;
`;

export const ScheduleGrid = styled.div<{ $columns: number }>`
  display: grid;
  grid-template-columns: 8.5rem repeat(${({ $columns }) => $columns - 1}, 10rem);
  width: max-content;
  max-width: none;
  border: 1px solid ${colors.borderStrong};
  border-radius: 0.25rem;
  overflow: hidden;

  @media (min-width: 120rem) {
    grid-template-columns: 10rem repeat(${({ $columns }) => $columns - 1}, 12rem);
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 8rem repeat(${({ $columns }) => $columns - 1}, 9.25rem);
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
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 3.25rem;
  padding: ${spacing.space12};
  background-color: ${colors.pointSoft};
  color: #111;
  font-size: ${typography.fontSize14};
  font-weight: 900;
  line-height: ${typography.lineHeight130};
  border-top: 0;

  &:first-child {
    border-left: 0;
  }

  @media (min-width: 120rem) {
    min-height: 5.5rem;
    font-size: ${typography.fontSize18};
  }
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

  @media (min-width: 120rem) {
    min-height: 8.75rem;
  }
`;

export const ClassroomName = styled.span`
  color: #111;
  font-size: ${typography.fontSize14};
  font-weight: 900;
  line-height: ${typography.lineHeight130};
  word-break: keep-all;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

export const ClassroomType = styled.span`
  color: #64706c;
  font-size: ${typography.fontSize13};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
`;

export const ScheduleCellButton = styled.button`
  display: grid;
  align-content: start;
  gap: ${spacing.space4};
  min-height: 7rem;
  padding: ${spacing.space8} ${spacing.space12};
  border: 0;
  border-top: 1px solid ${colors.borderStrong};
  border-left: 1px solid ${colors.borderStrong};
  background-color: ${colors.white};
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    background-color: #f3f8ef;
  }

  &:focus-visible {
    background-color: #f3f8ef;
    box-shadow: inset 0 0 0 1px ${colors.point};
    outline: none;
  }

  &:active {
    background-color: #f6f8f7;
  }

  @media (min-width: 120rem) {
    min-height: 8.75rem;
    padding: ${spacing.space12} ${spacing.space16};
  }
`;

export const TeacherName = styled.p<{ $assigned: boolean }>`
  margin: 0;
  color: ${({ $assigned }) => ($assigned ? "#111" : colors.muted)};
  font-size: ${typography.fontSize14};
  font-weight: ${({ $assigned }) => ($assigned ? 900 : 700)};
  line-height: ${typography.lineHeight130};
  text-align: center;
  word-break: keep-all;
`;

export const EmptyText = styled.p`
  margin: 0;
  color: ${colors.muted};
  font-size: ${typography.fontSize13};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
  text-align: center;
`;

export const PeriodList = styled.div`
  display: grid;
  gap: 0.125rem;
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

export const SubjectName = styled.span<{
  $backgroundColor: string;
  $empty: boolean;
  $period: number;
}>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  justify-self: end;
  box-sizing: border-box;
  width: 6rem;
  height: 1.25rem;
  padding: 0 ${spacing.space8};
  border-radius: ${radii.radius999};
  background-color: ${({ $backgroundColor }) => $backgroundColor};
  color: ${({ $empty, $period }) =>
    $empty ? "#7c8581" : (PERIOD_COLOR_TEXT[$period as PeriodNumber] ?? "#1f2b28")};
  font-size: ${typography.fontSize13};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
  text-align: center;

  @media (min-width: 120rem) {
    width: 7.2rem;
    height: 1.4rem;
  }
`;

export const SubjectNameText = styled.span`
  display: block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: ${spacing.space20};
  background-color: rgb(0 0 0 / 42%);
`;

export const ModalDialog = styled.div`
  display: grid;
  gap: ${spacing.space16};
  width: min(100%, 44rem);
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
  gap: ${spacing.space16};
`;

export const SettingsDetailHeader = styled(ModalHeader)`
  align-items: center;
`;

export const ModalTitle = styled.h3`
  margin: 0;
  color: #050505;
  font-size: ${typography.fontSize18};
  font-weight: 900;
  line-height: ${typography.lineHeight130};
`;

export const ModalDescription = styled.p`
  margin: ${spacing.space4} 0 0;
  color: #64706c;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};
`;

export const ModalBody = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const ScheduleSelect = styled.select`
  width: 100%;
  min-height: 2.375rem;
  border: 1px solid ${colors.border};
  border-radius: 0.375rem;
  padding: 0 2.5rem 0 ${spacing.space12};
  background-color: ${colors.white};
  background-image: url("data:image/svg+xml,%3Csvg width='16' height='16' viewBox='0 0 16 16' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4 6L8 10L12 6' stroke='%2364706C' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-position: right 0.875rem center;
  background-repeat: no-repeat;
  background-size: 1rem;
  color: #1f2b28;
  font-family: inherit;
  font-size: ${typography.fontSize14};
  appearance: none;
  outline: none;

  &:focus {
    border-color: ${colors.point};
  }

  &:disabled {
    opacity: 1;
    color: #64706c;
    background-color: ${colors.white};
  }
`;

export const DateFields = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${spacing.space12};

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

export const PeriodEditorList = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const PeriodEditor = styled.div`
  display: grid;
  gap: ${spacing.space8};
  padding: ${spacing.space12};
  border: 1px solid #e6e9e7;
  border-radius: ${radii.radius12};
  background-color: #fbfcfb;
`;

export const PeriodEditorTitle = styled.h4`
  margin: 0;
  color: #1f2b28;
  font-size: ${typography.fontSize14};
  font-weight: 900;
  line-height: ${typography.lineHeight130};
`;

export const TimeFields = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${spacing.space12};

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

export const ModalActions = styled.div`
  display: flex;
  justify-content: flex-end;
`;

export const LessonActionButton = styled.button.attrs<{ type?: "button" | "submit" | "reset" }>(
  ({ type }) => ({
    type: type ?? "button",
  }),
)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.25rem;
  border: 1px solid ${colors.point};
  border-radius: 0.375rem;
  background-color: ${colors.white};
  padding: 0 ${spacing.space16};
  color: ${colors.point};
  font-family: inherit;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease;

  &:not(:disabled):hover {
    background-color: ${colors.pointSoft};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const CellModalDialog = styled(ModalDialog)`
  overscroll-behavior-y: contain;
`;

export const ColorModalDialog = styled(ModalDialog)`
  width: min(100%, 25rem);
`;

export const CopyFailureList = styled.ul`
  margin: ${spacing.space8} 0 0;
  padding-left: ${spacing.space16};
  max-height: 12rem;
  overflow-y: auto;
`;

export const ColorSettingsList = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const ColorSettingRow = styled.label`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.space12};
  color: #1f2b28;
  font-size: ${typography.fontSize14};
  font-weight: 800;
`;

export const ColorSettingLabel = styled.span`
  display: flex;
  align-items: center;
  gap: ${spacing.space8};
`;

export const ColorInput = styled.input`
  width: 3.5rem;
  height: 2rem;
  padding: 0;
  border: 1px solid ${colors.border};
  border-radius: 0.375rem;
  background-color: ${colors.white};
  cursor: pointer;
`;

export const SettingsMenuButton = styled(SmallButton)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 3.5rem;
  padding: ${spacing.space16};
  gap: ${spacing.space16};
  text-align: left;

  svg {
    flex-shrink: 0;
  }

  &:focus-visible {
    outline: 2px solid ${colors.point};
    outline-offset: 2px;
  }
`;
