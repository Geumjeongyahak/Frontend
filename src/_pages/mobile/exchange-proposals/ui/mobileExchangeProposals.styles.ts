import styled from "styled-components";
import { colors, radii, spacing, typography } from "@fsd/shared/config";

export const StatePanel = styled.section`
  display: grid;
  gap: ${spacing.space12};
  padding: 1.5rem;
  border-radius: 1.5rem;
  background: ${colors.white};
  box-shadow: 0 0.75rem 2rem rgba(0, 0, 0, 0.06);
`;

export const LoadingPanel = styled(StatePanel)`
  justify-items: center;
  align-content: center;
  min-height: 16rem;
`;

export const LoadingText = styled.p`
  color: #66725f;
  font-size: ${typography.fontSize14};
  font-weight: 700;
  line-height: ${typography.lineHeight150};
`;

export const StateTitle = styled.h2`
  color: ${colors.text};
  font-size: ${typography.fontSize18};
  font-weight: 800;
`;

export const StateDescription = styled.p`
  color: #66725f;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
`;

export const Panel = styled.section`
  display: grid;
  gap: ${spacing.space16};
  padding: 1.5rem;
  border-radius: 1.5rem;
  background: ${colors.white};
  box-shadow: 0 0.75rem 2rem rgba(0, 0, 0, 0.06);
`;

export const PanelTitle = styled.h2`
  color: ${colors.text};
  font-size: ${typography.fontSize18};
  font-weight: 800;
`;

export const Form = styled.form`
  display: grid;
  gap: ${spacing.space16};
`;

export const FieldGroup = styled.div`
  display: grid;
  gap: ${spacing.space8};
`;

export const FieldLabel = styled.label`
  color: ${colors.text};
  font-size: ${typography.fontSize13};
  font-weight: 700;
`;

const fieldStyle = `
  width: 100%;
  min-height: 3rem;
  padding: 0 1rem;
  border: 1px solid #d7ddd3;
  border-radius: ${radii.radius15};
  background: #fbfcfa;
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  outline: none;

  &:focus {
    border-color: ${colors.point};
    box-shadow: 0 0 0 0.1875rem rgba(136, 205, 90, 0.16);
  }
`;

export const ReadOnlyInput = styled.input`
  ${fieldStyle}
  color: #61705b;
`;

export const Select = styled.select`
  ${fieldStyle}
  appearance: none;
`;

const DateInput = styled.input`
  ${fieldStyle}
  cursor: pointer;
`;

export const DateFieldRow = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: ${spacing.space8};
`;

export const DateDisplayInput = styled.input`
  ${fieldStyle}
  cursor: pointer;
`;

export const HiddenNativeDateInput = styled.input`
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

export const CalendarButton = styled.button`
  position: absolute;
  right: 1rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border: 0;
  padding: 0;
  background: transparent;
  color: ${colors.point};
  cursor: pointer;
`;

export const TextArea = styled.textarea`
  width: 100%;
  min-height: 8rem;
  padding: 0.875rem 1rem;
  border: 1px solid #d7ddd3;
  border-radius: ${radii.radius15};
  background: #fbfcfa;
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  outline: none;
  resize: vertical;

  &:focus {
    border-color: ${colors.point};
    box-shadow: 0 0 0 0.1875rem rgba(136, 205, 90, 0.16);
  }
`;

export const PrimaryButton = styled.button`
  min-height: 3.125rem;
  border: 0;
  border-radius: ${radii.radius999};
  background: linear-gradient(90deg, #87c25c 0%, #5fc077 100%);
  color: ${colors.white};
  font-size: ${typography.fontSize16};
  font-weight: 800;

  &:disabled {
    opacity: 0.55;
  }
`;

export const EmptyText = styled.p`
  color: #72806a;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  text-align: center;
  padding: ${spacing.space20} 0;
`;

export const DetailGrid = styled.div`
  display: grid;
  gap: ${spacing.space12};
  grid-template-columns: repeat(2, minmax(0, 1fr));
`;

export const DetailField = styled.div`
  display: grid;
  gap: ${spacing.space4};
`;

export const DetailLabel = styled.span`
  color: #72806a;
  font-size: ${typography.fontSize13};
  font-weight: 700;
`;

export const DetailValue = styled.span`
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  word-break: keep-all;
`;

export const DetailStatusText = styled.span<{ $status?: string }>`
  color: ${({ $status }) =>
    $status === "APPROVED" || $status === "COMPLETED"
      ? "#4f8f27"
      : $status === "REJECTED" || $status === "EXPIRED" || $status === "CANCELLED"
        ? colors.notice
        : "#7c866f"};
  font-size: ${typography.fontSize14};
  font-weight: 700;
  line-height: ${typography.lineHeight150};
`;

export const DetailBlock = styled.div`
  display: grid;
  gap: ${spacing.space4};
`;

export const DetailBody = styled.p`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  white-space: pre-wrap;
`;

export const ProposalList = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const ProposalCard = styled.article`
  display: grid;
  gap: ${spacing.space12};
  padding: 1rem;
  border: 1px solid #e4e8e1;
  border-radius: 1rem;
  background: #fcfdfb;
`;

export const ProposalDate = styled.span`
  color: #80907a;
  font-size: ${typography.fontSize13};
  font-weight: 600;
`;

export const ProposalMetaGrid = styled.div`
  display: grid;
  gap: ${spacing.space12};
  grid-template-columns: repeat(2, minmax(0, 1fr));
`;

export const ProposalMetaField = styled.div`
  display: grid;
  gap: ${spacing.space4};
`;

export const ProposalEditForm = styled.form`
  display: grid;
  gap: ${spacing.space12};
`;

export const ProposalFooter = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const ProposalActionRow = styled.div`
  display: grid;
  gap: ${spacing.space8};
  grid-template-columns: repeat(2, minmax(0, 1fr));
`;

export const ProposalManageActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${spacing.space8};
`;

export const SecondaryButton = styled.button`
  min-height: 3.125rem;
  border: 1px solid #d7ddd3;
  border-radius: ${radii.radius999};
  background: ${colors.white};
  color: ${colors.text};
  font-size: ${typography.fontSize16};
  font-weight: 700;
`;

export const ManageButton = styled.button<{ $tone: "edit" | "delete" }>`
  min-width: 4.5rem;
  min-height: 2.375rem;
  border: 1px solid
    ${({ $tone }) => ($tone === "edit" ? "rgba(135, 194, 92, 0.35)" : "rgba(232, 108, 93, 0.28)")};
  border-radius: ${radii.radius999};
  padding: 0 ${spacing.space12};
  background: ${({ $tone }) => ($tone === "edit" ? "#f3f9ed" : "#fff3f1")};
  color: ${({ $tone }) => ($tone === "edit" ? colors.point : "#d05b4d")};
  font-size: ${typography.fontSize13};
  font-weight: 800;
`;

export const AcceptButton = styled(PrimaryButton)`
  min-height: 2.875rem;
`;
