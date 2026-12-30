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
  padding: 2.3125rem 3.125rem 4rem;

  @media (min-width: 120rem) {
    padding: 3.5rem 4.6875rem 6rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    padding: ${spacing.space32} ${spacing.space20} ${spacing.space40};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    padding-inline: ${spacing.space16};
  }
`;

export const HeaderRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.space24};
  margin-bottom: 2.125rem;

  @media (min-width: 120rem) {
    margin-bottom: 3.1875rem;
  }

  @media (max-width: ${layout.breakpointMobile}) {
    flex-direction: column;
  }
`;

export const Title = styled.h1`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize20};
  font-weight: 600;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize32};
  }
`;

export const SubmitButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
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

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  &:not(:disabled):hover {
    background-color: ${colors.pointSoft};
  }

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

export const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space20};

  @media (min-width: 120rem) {
    gap: 1.875rem;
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

export const Label = styled.label`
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

export const inputBase = `
  min-width: 0;
  border: 1px solid #c0c0c0;
  background-color: ${colors.white};
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight130};
  outline: none;

  &::placeholder {
    color: #b1b1b1;
  }

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const Input = styled.input`
  ${inputBase}
  width: 100%;
  padding: 0.8125rem ${spacing.space12};

  @media (min-width: 120rem) {
    padding: ${spacing.space20};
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

export const FieldLabel = styled.label`
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  white-space: nowrap;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const InlineInput = styled.input`
  ${inputBase}
  padding: 0.8125rem ${spacing.space12};

  @media (min-width: 120rem) {
    padding: ${spacing.space20};
  }
`;

export const InlineSelect = styled.select`
  ${inputBase}
  appearance: none;
  padding: 0.8125rem ${spacing.space32} 0.8125rem ${spacing.space12};
  background-image: url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%23000000' stroke-width='1.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-position: right ${spacing.space12} center;
  background-repeat: no-repeat;

  @media (min-width: 120rem) {
    padding: ${spacing.space20} 3rem ${spacing.space20} ${spacing.space20};
    background-position: right ${spacing.space20} center;
  }
`;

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

export const ApprovalNumberInput = styled(InlineInput)`
  background-color: ${colors.background};
  color: #6f6f6f;

  &:read-only {
    cursor: default;
  }
`;

export const ApprovalNumberSelect = styled(InlineSelect)``;

export const PaymentTypeGroup = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${spacing.space8};
`;

export const PaymentTypeOption = styled.label`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.space8};
  min-height: 1rem;
  background-color: ${colors.white};
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  cursor: pointer;
  margin-right: 1rem;

  input {
    accent-color: ${colors.point};
  }

  @media (min-width: 120rem) {
    min-height: 2rem;
    font-size: ${typography.fontSize20};
    margin-right: 2rem;
  }
`;

export const VendorBalanceTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  border: 1px solid ${colors.muted};
  table-layout: fixed;

  th,
  td {
    width: 50%;
    padding: ${spacing.space12};
    border: 1px solid ${colors.muted};
    color: #000000;
    font-size: ${typography.fontSize14};
    line-height: ${typography.lineHeight130};
  }

  th {
    background-color: ${colors.background};
    font-weight: 600;
    text-align: left;
  }

  td {
    font-weight: 500;
    text-align: right;
  }

  @media (min-width: 120rem) {
    th,
    td {
      padding: ${spacing.space20};
      font-size: ${typography.fontSize20};
    }
  }
`;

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

export const SummaryTextarea = styled.textarea`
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

export const SummaryInput = styled.input`
  ${inputBase}
  width: 100%;
  min-height: auto;
  border: 0;
  padding: 0;
`;

export const SummarySelect = styled.select`
  ${inputBase}
  width: 100%;
  min-height: auto;
  border: 0;
  padding: 0;
  background: transparent;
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

  &::placeholder {
    color: ${colors.placeholder};
  }

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const ItemList = styled.div`
  display: flex;
  flex-direction: column;
  margin-top: -${spacing.space8};
`;

export const ItemBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space12};
  padding: ${spacing.space20} 0 ${spacing.space20};
  border-bottom: 1px solid #bcbcbc;

  &:first-child {
    padding-top: ${spacing.space8};
  }

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
    padding-top: ${spacing.space20};
    padding-bottom: 1.875rem;

    &:first-child {
      padding-top: ${spacing.space12};
    }
  }
`;

export const ItemFieldRow = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: ${spacing.space12};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

export const ItemLabel = styled(Label)`
  min-width: 4rem;
  white-space: nowrap;

  @media (min-width: 120rem) {
    min-width: 6.125rem;
  }
`;

export const ItemInput = styled(Input)`
  padding-inline: ${spacing.space20};

  @media (min-width: 120rem) {
    padding-inline: 1.875rem;
  }
`;

export const StatusMessage = styled.p`
  margin: 0;
  color: #da3a30;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight150};
`;

export const AddItemButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 2.125rem;
  border: 0;
  background-color: ${colors.background};
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  cursor: pointer;

  @media (min-width: 120rem) {
    min-height: 3.125rem;
    font-size: ${typography.fontSize20};
  }
`;

export const ItemActionRow = styled.div`
  display: flex;
  justify-content: flex-end;
`;

export const DeleteItemButton = styled(AddItemButton)`
  width: 9rem;
  min-height: 2.125rem;
  border-color: #e45a52;
  background-color: #fde4e2;
  color: #da3a30;

  @media (min-width: 120rem) {
    width: 12rem;
    min-height: 3.125rem;
    font-size: ${typography.fontSize20};
  }
`;

export const MiniDeleteButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 50%;
  background-color: ${colors.noticeSoft};
  color: ${colors.notice};
  cursor: pointer;

  @media (min-width: 120rem) {
    width: 3rem;
    height: 3rem;
  }
`;

export const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: ${spacing.space20};
  background-color: rgba(0, 0, 0, 0.4);
`;

export const ModalCard = styled.div`
  width: min(100%, 28rem);
  display: flex;
  flex-direction: column;
  gap: ${spacing.space16};
  border-radius: ${radii.radius20};
  background-color: ${colors.white};
  padding: ${spacing.space24};
  box-shadow: 0 1rem 2rem rgba(0, 0, 0, 0.16);
`;

export const ModalTitle = styled.h3`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize18};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
`;

export const ModalInput = styled.input`
  ${inputBase}
  width: 100%;
  padding: 0.8125rem ${spacing.space12};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

export const ModalActionRow = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${spacing.space12};
`;

export const ModalButton = styled.button<{ $variant?: "primary" }>`
  min-width: 5rem;
  min-height: 2.5rem;
  border: 1px solid ${({ $variant }) => ($variant === "primary" ? colors.point : colors.border)};
  border-radius: ${radii.radius12};
  background-color: ${({ $variant }) => ($variant === "primary" ? colors.point : colors.white)};
  color: ${({ $variant }) => ($variant === "primary" ? colors.white : colors.text)};
  font-size: ${typography.fontSize14};
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;
