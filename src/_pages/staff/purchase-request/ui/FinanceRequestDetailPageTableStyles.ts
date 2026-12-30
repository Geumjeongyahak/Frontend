import Link from "next/link";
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
  padding: 1.8125rem 3.125rem 4rem;

  @media (min-width: 120rem) {
    padding: 2.75rem 4.6875rem 6rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    padding: ${spacing.space32} ${spacing.space20} ${spacing.space40};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    padding-inline: ${spacing.space16};
  }
`;

export const Actions = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: ${spacing.space20};
  margin-bottom: 2.25rem;

  @media (min-width: 120rem) {
    gap: 1.875rem;
    margin-bottom: 3rem;
  }

  @media (max-width: ${layout.breakpointMobile}) {
    flex-wrap: wrap;
  }
`;

export const ActionGroup = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space20};

  @media (max-width: ${layout.breakpointMobile}) {
    flex-wrap: wrap;
  }
`;

export const ContentColumn = styled.article`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space20};

  @media (min-width: 120rem) {
    gap: 1.875rem;
  }
`;

export const DateBar = styled.div`
  display: flex;
  justify-content: flex-end;
  min-height: 2.6875rem;
  padding: 0.8125rem ${spacing.space12};
  border-bottom: 1px solid #a9a9a9;
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20};
    font-size: ${typography.fontSize20};
  }
`;

export const BaseAction = styled.button<{ $variant?: "default" | "danger" | "edit" }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.9375rem;
  min-height: 2.6875rem;
  border: 1px solid
    ${({ $variant }) =>
      $variant === "danger" ? colors.notice : $variant === "edit" ? colors.point : "transparent"};
  border-radius: ${radii.radius15};
  background-color: ${({ $variant }) =>
    $variant === "danger" || $variant === "edit" ? colors.white : colors.point};
  padding: 0.8125rem ${spacing.space20};
  color: ${({ $variant }) =>
    $variant === "danger" ? colors.notice : $variant === "edit" ? colors.point : colors.white};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  text-decoration: none;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    filter: saturate(0.7);
    cursor: not-allowed;
  }

  &:not(:disabled):hover {
    background-color: ${({ $variant }) =>
      $variant === "danger"
        ? colors.noticeSoft
        : $variant === "edit"
          ? colors.pointSoft
          : "#76bd49"};
  }

  @media (min-width: 120rem) {
    min-width: 5.9375rem;
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

export const ActionButton = styled(BaseAction)``;

export const ListButton = styled(Link)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.9375rem;
  min-height: 2.6875rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius15};
  background-color: ${colors.background};
  padding: 0.8125rem ${spacing.space20};
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  text-decoration: none;

  &:hover {
    filter: brightness(0.97);
  }

  @media (min-width: 120rem) {
    min-width: 5.9375rem;
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

export const CancelTopButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.9375rem;
  min-height: 2.6875rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius15};
  background-color: ${colors.background};
  padding: 0.8125rem ${spacing.space20};
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  cursor: pointer;

  &:hover {
    filter: brightness(0.97);
  }

  @media (min-width: 120rem) {
    min-width: 5.9375rem;
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

export const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space12};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
  }
`;

export const Label = styled.h2`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const SectionTitle = styled.h2`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const RequiredMarker = styled.span`
  margin-left: ${spacing.space4};
  color: ${colors.notice};
`;

export const RequiredFieldGuide = styled.p`
  margin: 0;
  color: ${colors.notice};
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

export const ReceiptSectionDescription = styled.p`
  margin: 0;
  color: ${colors.placeholder};
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

export const DetailSectionHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.space20};
`;

export const ReportEditTextButton = styled.button`
  border: 0;
  padding: 0;
  background: transparent;
  color: #b3b3b3;
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  text-decoration: underline;
  text-underline-offset: 0.125rem;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    color: ${colors.point};
  }

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const Field = styled.div`
  display: flex;
  align-items: center;
  min-height: 2.6875rem;
  min-width: 0;
  background-color: #f7f7f7;
  padding: 0.8125rem ${spacing.space12};
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight130};
  overflow-wrap: anywhere;

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20};
    font-size: ${typography.fontSize20};
  }
`;

export const InfoRow = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: ${spacing.space12};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

export const InlineLabel = styled.span`
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  white-space: nowrap;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const InlineField = styled(Field)``;

export const ApprovalNumberRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: ${spacing.space12};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

export const ApprovalNumberField = styled(Field)``;

export const ResponsiveTableWrap = styled.div`
  width: 100%;
  overflow-x: auto;
`;

export const tableCellBase = `
  border: 1px solid ${colors.borderStrong};
  padding: ${spacing.space12};
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  vertical-align: middle;

  @media (min-width: 120rem) {
    padding: ${spacing.space20};
    font-size: ${typography.fontSize20};
  }
`;

export const SummaryTable = styled.table`
  width: 100%;
  min-width: 48rem;
  border-collapse: collapse;
  table-layout: fixed;
`;

export const SummaryLabelCell = styled.th`
  ${tableCellBase}
  width: 10rem;
  background-color: ${colors.background};
  font-weight: 600;
  text-align: center;
`;

export const SummaryValueCell = styled.td`
  ${tableCellBase}
  background-color: ${colors.white};
`;

export const SummaryWideCell = styled(SummaryValueCell)`
  min-height: 10rem;
`;

export const SummaryReadOnlyBlock = styled.pre`
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: 9rem;
  margin: 0;
  padding: 0;
  white-space: pre-wrap;
  word-break: break-word;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  font-family: inherit;

  @media (min-width: 120rem) {
    min-height: 12rem;
    font-size: ${typography.fontSize20};
  }
`;

export const SummaryTextareaInput = styled.textarea`
  width: 100%;
  min-height: 9rem;
  border: 0;
  resize: vertical;
  background-color: transparent;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  outline: none;

  @media (min-width: 120rem) {
    min-height: 12rem;
    font-size: ${typography.fontSize20};
  }
`;

export const SummaryCellInput = styled.input`
  width: 100%;
  border: 0;
  background-color: transparent;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const SummaryCellSelect = styled.select`
  width: 100%;
  border: 0;
  background-color: transparent;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const BudgetTable = styled.table`
  width: 100%;
  min-width: 58rem;
  border-collapse: collapse;
  table-layout: fixed;
`;

export const BudgetHeadCell = styled.th`
  ${tableCellBase}
  background-color: ${colors.background};
  font-weight: 600;
  text-align: center;
`;

export const BudgetBodyCell = styled.td`
  ${tableCellBase}
  text-align: center;
`;

export const BudgetTotalLabelCell = styled(BudgetBodyCell)`
  background-color: ${colors.background};
  font-weight: 600;
`;

export const BudgetTotalValueCell = styled(BudgetBodyCell)`
  font-weight: 600;
`;

export const BudgetInlineInput = styled.input`
  width: 100%;
  border: 0;
  background-color: transparent;
  text-align: center;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const BudgetInlineSelect = styled.select`
  width: 100%;
  border: 0;
  background-color: transparent;
  text-align: center;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const BudgetInlineValue = styled.span`
  display: block;
  width: 100%;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  text-align: center;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const ApprovalTable = styled.table`
  width: 100%;
  min-width: 46rem;
  border-collapse: collapse;
  table-layout: fixed;
`;

export const ApprovalTypeCell = styled.th`
  ${tableCellBase}
  width: 6rem;
  background-color: ${colors.background};
  font-weight: 600;
  text-align: center;
`;

export const ApprovalHeadCell = styled.th`
  ${tableCellBase}
  background-color: ${colors.background};
  font-weight: 600;
  text-align: center;
`;

export const ApprovalBodyCell = styled.td`
  ${tableCellBase}
  text-align: center;
`;

export const ApprovalEditableInput = styled.input`
  width: 100%;
  border: 0;
  background-color: transparent;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  text-align: center;
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const DetailTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  border: 1px solid ${colors.muted};
  color: #000000;
  table-layout: fixed;

  th,
  td {
    padding: ${spacing.space12};
    border: 1px solid ${colors.muted};
    font-size: ${typography.fontSize14};
    line-height: ${typography.lineHeight150};
    overflow-wrap: anywhere;
    vertical-align: middle;
  }

  th {
    background-color: ${colors.background};
    font-weight: 600;
    text-align: center;
  }

  td {
    font-weight: 400;
    text-align: center;
  }

  td:nth-child(4) {
    text-align: left;
  }

  th:nth-child(1),
  th:nth-child(2),
  th:nth-child(5),
  th:nth-child(6) {
    width: 8.25rem;
  }

  th:nth-child(3) {
    width: 6rem;
  }

  @media (min-width: 120rem) {
    th,
    td {
      padding: ${spacing.space20};
      font-size: ${typography.fontSize20};
    }

    th:nth-child(1),
    th:nth-child(2),
    th:nth-child(5),
    th:nth-child(6) {
      width: 12rem;
    }

    th:nth-child(3) {
      width: 8.25rem;
    }
  }
`;
