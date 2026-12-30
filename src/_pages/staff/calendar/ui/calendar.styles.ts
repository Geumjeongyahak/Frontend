import styled from "styled-components";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";

export const Main = styled.main`
  min-height: calc(100vh - ${layout.headerHeight});
  background-color: ${colors.white};
`;

export const Stage = styled.div`
  display: flex;
  width: 100%;
  max-width: 80rem;
  min-height: calc(100vh - ${layout.headerHeight});
  margin: 0 auto;
  background-color: ${colors.white};

  @media (min-width: 120rem) {
    max-width: 120rem;
    min-height: calc(100vh - 7.1875rem);
  }

  @media (max-width: ${layout.breakpointTablet}) {
    flex-direction: column;
  }
`;

export const Content = styled.section`
  flex: 1;
  min-width: 0;
  padding: 2.1875rem 3.3125rem 3rem 3.125rem;

  @media (min-width: 120rem) {
    padding: 3.5rem 4.6875rem 5rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    padding: ${spacing.space32} ${spacing.space20} ${spacing.space40};
  }
`;

export const HeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.space24};
  margin-bottom: 1.4375rem;

  @media (min-width: 120rem) {
    margin-bottom: 1.75rem;
  }

  @media (max-width: ${layout.breakpointMobile}) {
    flex-direction: column;
    align-items: stretch;
  }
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

export const AddButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${spacing.space8};
  min-height: 2.6875rem;
  padding: 0.8125rem ${spacing.space20};
  border: 1px solid ${colors.point};
  border-radius: ${radii.radius15};
  background-color: ${colors.white};
  color: ${colors.point};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background-color: ${colors.pointSoft};
  }

  &:focus-visible {
    outline: 2px solid ${colors.point};
    outline-offset: 3px;
  }
`;

export const CalendarPanel = styled.section`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.9375rem;
  width: 100%;
  min-height: 41.875rem;
  padding: ${spacing.space20};
  border: 1px solid #d9d9d9;
  border-radius: ${radii.radius20};
  background-color: ${colors.white};

  @media (min-width: 120rem) {
    min-height: 90.375rem;
    gap: 1.25rem;
    padding: 1.875rem;
    border-radius: ${radii.radius30};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    overflow-x: auto;
  }
`;

export const CalendarLoadingOverlay = styled.div`
  position: absolute;
  top: ${spacing.space20};
  right: ${spacing.space20};
  z-index: 2;
  pointer-events: none;

  @media (min-width: 120rem) {
    top: 1.875rem;
    right: 1.875rem;
  }
`;

export const CalendarLoadingBadge = styled.p`
  margin: 0;
  padding: 0.5rem 0.75rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius12};
  background-color: rgba(255, 255, 255, 0.92);
  color: ${colors.muted};
  font-size: ${typography.fontSize13};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  box-shadow: 0 0.5rem 1rem rgba(0, 0, 0, 0.06);
`;

export const MonthHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${spacing.space12};
  padding: ${spacing.space12} 0;
`;

export const MonthButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.875rem;
  height: 1.875rem;
  border: 0;
  background-color: transparent;
  color: #000000;
  cursor: pointer;

  &:hover {
    color: ${colors.point};
  }

  &:focus-visible {
    outline: 2px solid ${colors.point};
    outline-offset: 2px;
  }
`;

export const MonthText = styled.h2`
  display: inline-flex;
  align-items: baseline;
  justify-content: center;
  gap: ${spacing.space8};
  min-width: 5.5rem;
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize20};
  font-weight: 400;
  line-height: ${typography.lineHeight130};
`;

export const YearText = styled.span`
  color: #777777;
  font-size: ${typography.fontSize13};
  font-weight: 500;
`;

export const WeekHeader = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.4375rem;
  min-width: 42rem;
`;

export const WeekDay = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.625rem 0;
  color: #b3b3b3;
  font-size: ${typography.fontSize14};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
`;

export const DateGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  grid-auto-rows: 11rem;
  gap: 0.4375rem;
  min-width: 42rem;
`;

export const DateCell = styled.button<{
  $isCurrentMonth: boolean;
  $isToday: boolean;
}>`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space8};
  min-width: 0;
  min-height: 0;
  padding: 0.5rem;
  border: ${({ $isToday }) => ($isToday ? `2px solid ${colors.point}` : "2px solid transparent")};
  border-radius: 0.625rem;
  background-color: ${({ $isCurrentMonth }) =>
    $isCurrentMonth ? colors.background : colors.white};
  color: inherit;
  text-align: left;
  cursor: pointer;

  &:hover {
    border-color: ${colors.point};
    background-color: #fbfdf9;
  }

  &:focus-visible {
    outline: 2px solid ${colors.point};
    outline-offset: 2px;
  }
`;

export const DayNumber = styled.span<{ $isCurrentMonth: boolean }>`
  color: ${({ $isCurrentMonth }) => ($isCurrentMonth ? "#7b7b7b" : "#dbdbdb")};
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight130};
`;

export const EventStack = styled.span`
  display: flex;
  flex-direction: column;
  gap: 0.1875rem;
  margin-top: auto;
`;

export const EventChip = styled.span`
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-width: 0;
  min-height: 1.1875rem;
  padding: 0.1875rem 0.3125rem;
  border: 1px solid ${colors.white};
  background-color: #343434;
  color: ${colors.white};
  font-size: 0.6875rem;
  font-weight: 500;
  line-height: ${typography.lineHeight130};
`;

export const EventIcon = styled.span`
  flex: 0 0 auto;
  font-size: 0.75rem;
  line-height: 1;
`;

export const EventTitle = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const MoreEvents = styled.span`
  color: #666666;
  font-size: 0.6875rem;
  font-weight: 600;
  line-height: ${typography.lineHeight130};
`;

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: ${spacing.space20};
  background-color: rgba(0, 0, 0, 0.32);
`;

export const ScheduleDialog = styled.div`
  width: min(34rem, 100%);
  max-height: calc(100vh - 4rem);
  overflow-y: auto;
  border: 1px solid #d9d9d9;
  border-radius: ${radii.radius20};
  background-color: ${colors.white};
  box-shadow: 0 1.5rem 3rem rgba(0, 0, 0, 0.18);
`;

export const CreateDialog = styled(ScheduleDialog)``;

export const DialogHeader = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.space16};
  padding: ${spacing.space24};
  border-bottom: 1px solid #eeeeee;
  background-color: ${colors.background};

  @media (max-width: ${layout.breakpointMobile}) {
    padding: ${spacing.space24} ${spacing.space20} ${spacing.space16};
  }
`;

export const DialogHeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space12};
`;

export const DialogTitle = styled.h2`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize20};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
`;

export const TextActionButton = styled.button`
  border: 0;
  background-color: transparent;
  color: ${colors.point};
  font-size: ${typography.fontSize16};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  cursor: pointer;
`;

export const CloseButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 50%;
  background-color: ${colors.white};
  color: #333333;
  cursor: pointer;
`;

export const DialogBody = styled.div`
  display: grid;
  gap: ${spacing.space12};
  padding: ${spacing.space24};

  @media (max-width: ${layout.breakpointMobile}) {
    padding: ${spacing.space20};
  }
`;

export const DetailList = styled.div`
  display: grid;
  gap: ${spacing.space16};
`;

export const DetailItem = styled.article`
  position: relative;
  display: grid;
  gap: ${spacing.space8};
  padding: ${spacing.space16};
  border-radius: ${radii.radius15};
  background-color: ${colors.background};
`;

export const DetailActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${spacing.space12};
`;

export const ActionLink = styled.button`
  padding: 0;
  border: 0;
  background: transparent;
  color: #767676;
  font-size: ${typography.fontSize18};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  text-decoration: underline;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

export const DeleteLink = styled(ActionLink)`
  color: ${colors.notice};
`;

export const DetailEmoji = styled.span`
  font-size: 1.75rem;
  line-height: 1;
`;

export const DetailDate = styled.p`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize16};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
`;

export const DetailTime = styled.p`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize16};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
`;

export const DetailTitle = styled.h3`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize20};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
`;

export const DetailDescription = styled.p`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize16};
  font-weight: 400;
  line-height: ${typography.lineHeight150};
  white-space: pre-wrap;
`;

export const EmptyState = styled.p`
  margin: 0;
  padding: ${spacing.space40} ${spacing.space24};
  color: #777777;
  font-size: ${typography.fontSize16};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  text-align: center;
`;

export const InlineAddButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 3rem;
  border: 1px dashed ${colors.border};
  border-radius: ${radii.radius15};
  background-color: ${colors.white};
  color: ${colors.point};
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

export const EditorCard = styled.article`
  position: relative;
  display: grid;
  gap: ${spacing.space12};
  padding: ${spacing.space16};
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius15};
  background-color: ${colors.white};
`;

export const EditorEmojiRow = styled.div`
  display: flex;
  align-items: center;
`;

export const EditorEmojiButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
`;

export const EditorEmoji = styled.span`
  font-size: 1.75rem;
  line-height: 1;
`;

export const EditorHeaderRow = styled.div`
  position: relative;
`;

export const TimeRow = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${spacing.space12};

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

export const PeriodGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${spacing.space12};
  width: 100%;
  flex: 1;

  @media (max-width: ${layout.breakpointMobile}) {
    width: 100%;
    grid-template-columns: 1fr;
  }
`;

export const CreatePeriodRow = styled.div`
  width: 100%;
`;

export const EditorField = styled.label`
  display: grid;
  gap: ${spacing.space8};
  width: 100%;
`;

export const EditorLabel = styled.span`
  color: #666666;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
`;

export const EditorInput = styled.input`
  width: 100%;
  min-height: 2.75rem;
  padding: 0.75rem 0.875rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius12};
  background-color: ${colors.white};
  color: #000000;
  font-size: ${typography.fontSize16};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
`;

export const EditorTextarea = styled.textarea`
  width: 100%;
  min-height: 6rem;
  padding: 0.875rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius12};
  background-color: ${colors.white};
  color: #000000;
  font-size: ${typography.fontSize16};
  font-weight: 400;
  line-height: ${typography.lineHeight150};
  resize: vertical;
`;

export const EmojiPickerWrap = styled.div`
  position: absolute;
  top: 0;
  right: 0;
`;

export const CreateEmojiPickerWrap = styled.div`
  position: relative;
  align-self: flex-start;
`;

export const EmojiPickerPanel = styled.div`
  position: absolute;
  top: 0;
  right: 0;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.375rem;
  width: 14rem;
  padding: 0.75rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius15};
  background-color: ${colors.white};
  box-shadow: 0 1rem 2rem rgba(0, 0, 0, 0.12);
`;

export const EmojiOption = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 2.25rem;
  border: 0;
  border-radius: ${radii.radius12};
  background-color: ${colors.background};
  font-size: 1.25rem;
  cursor: pointer;
`;

export const EditorActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${spacing.space12};
`;
