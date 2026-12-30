import styled from "styled-components";
import {
  FormGrid,
  List,
  SectionCard,
  SectionTitle,
  TextInput,
} from "@fsd/shared/ui/admin-controls";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";

export const UserListSection = styled(SectionCard)<{ $isPanelOpen: boolean }>`
  position: relative;
  display: grid;
  align-content: start;
  overflow: hidden;
  box-shadow: ${({ $isPanelOpen }) => ($isPanelOpen ? "inset 0 0 0 1px #e6e9e7" : "none")};
`;

export const UserListFrame = styled.div`
  position: relative;
  min-height: 22.35rem;
  border-radius: 0.5rem;

  @media (min-width: 120rem) {
    min-height: 22.5rem;
  }
`;

export const Pagination = styled.nav`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin-top: ${spacing.space16};
  font-size: ${typography.fontSize16};

  @media (min-width: 120rem) {
    gap: ${spacing.space16};
    margin-top: ${spacing.space28};
    font-size: ${typography.fontSize16};
  }
`;

export const PageArrowButton = styled.button`
  border: none;
  background: transparent;
  color: #666;
  font: inherit;
  cursor: pointer;

  &:disabled {
    opacity: 0.3;
    cursor: default;
  }
`;

export const PageNumberButton = styled.button<{ $isActive?: boolean }>`
  border: none;
  background: transparent;
  padding: 0;
  color: ${({ $isActive }) => ($isActive ? "#111" : "#9a9a9a")};
  font: inherit;
  font-size: ${typography.fontSize16};
  font-weight: ${({ $isActive }) => ($isActive ? 700 : 400)};
  cursor: pointer;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize16};
  }
`;

export const PanelBackdrop = styled.div`
  position: absolute;
  inset: 0;
  z-index: 2;
  background-color: rgba(17, 24, 39, 0.18);
  pointer-events: none;
  animation: fadeUserPanelBackdropIn 0.18s ease-out both;

  @keyframes fadeUserPanelBackdropIn {
    from {
      opacity: 0;
    }

    to {
      opacity: 1;
    }
  }
`;

export const SlidePanel = styled.aside`
  position: absolute;
  top: 0;
  right: 0;
  z-index: 3;
  display: grid;
  align-content: start;
  gap: ${spacing.space12};
  width: 75%;
  max-height: 100%;
  min-height: 100%;
  overflow-y: auto;
  border-left: 1px solid #e6e9e7;
  background-color: ${colors.white};
  padding: 1.25rem 1rem;
  box-shadow: -1rem 0 2rem rgba(17, 24, 39, 0.12);
  animation: slideUserPanelIn 0.22s ease-out both;

  @keyframes slideUserPanelIn {
    from {
      opacity: 0;
      transform: translateX(100%);
    }

    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @media (min-width: 120rem) {
    padding: 2rem 1.75rem;
  }

  @media (max-width: ${layout.breakpointMobile}) {
    width: 88%;
  }
`;

export const PanelHeader = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space4};

  ${SectionTitle} {
    margin-bottom: 0;
  }
`;

export const CloseIcon = styled.span`
  display: block;
  width: 1.5rem;
  height: 1.5rem;
  background-color: currentColor;
  mask: url("/chevron_right.svg") center / contain no-repeat;
  -webkit-mask: url("/chevron_right.svg") center / contain no-repeat;
`;

export const ClosePanelButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border: 0;
  border-radius: 0.375rem;
  background-color: transparent;
  color: #1f2b28;
  cursor: pointer;

  &:hover {
    background-color: #f5fff0;
    color: #5eb63a;
  }
`;

export const DetailFormView = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const PanelContent = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const PermissionBlock = styled.div`
  display: grid;
  gap: ${spacing.space4};

  ${List} {
    margin: 0;
  }
`;

export const PermissionTitle = styled.h3`
  margin: 0;
  color: #64706c;
  font-size: ${typography.fontSize13};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
`;

export const PermissionAddForm = styled(FormGrid)`
  margin-top: ${spacing.space12};
`;

export const PermissionAddHeader = styled.div`
  padding-top: ${spacing.space12};
  border-top: 1px solid #e6e9e7;
`;

export const PermissionAddTitle = styled.h4`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize16};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
`;

export const PermissionItemContent = styled.span`
  display: grid;
  gap: ${spacing.space4};
  min-width: 0;
`;

export const PermissionCode = styled.span`
  color: #1f2b28;
  font-size: ${typography.fontSize13};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
  word-break: break-word;
`;

export const PermissionDescription = styled.span`
  color: #64706c;
  font-size: ${typography.fontSize13};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  word-break: keep-all;
`;

export const PermissionPreview = styled.div`
  display: grid;
  gap: ${spacing.space4};
`;

export const PermissionPreviewLabel = styled.span`
  color: #64706c;
  font-size: ${typography.fontSize13};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
`;

export const PermissionPreviewCard = styled.div`
  display: grid;
  gap: ${spacing.space4};
  padding: ${spacing.space8} ${spacing.space12};
  border: 1px solid ${colors.border};
  border-radius: 0.375rem;
  background-color: ${colors.background};
`;

export const PermissionPreviewCode = styled.span`
  color: #1f2b28;
  font-size: ${typography.fontSize13};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
  word-break: break-word;
`;

export const PermissionPreviewDescription = styled.span`
  color: #64706c;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight130};
  word-break: keep-all;
`;

export const EmptyPermissionItem = styled.li`
  display: flex;
  align-items: center;
  min-height: 2.375rem;
  padding: ${spacing.space8};
  border: 1px solid #e6e9e7;
  border-radius: 0.375rem;
  color: #64706c;
  font-size: ${typography.fontSize13};
`;

export const ReadOnlyField = styled.div`
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 2.375rem;
  border: 1px solid ${colors.border};
  border-radius: 0.375rem;
  padding: 0 ${spacing.space12};
  background-color: ${colors.white};
  color: #64706c;
  font-size: ${typography.fontSize14};
`;

export const FieldHint = styled.span`
  color: #7c8581;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};
`;

export const UserSelect = styled.select`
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
  width: min(100%, 32rem);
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

  ${SectionTitle} {
    margin-bottom: 0;
  }
`;

export const ConfirmDialog = styled(ModalDialog)`
  width: min(100%, 24rem);
`;

export const ConfirmTitle = styled.h3`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize16};
  font-weight: 700;
`;

export const ConfirmMessage = styled.p`
  margin: 0;
  color: #64706c;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
`;

export const UserActionButton = styled.button.attrs<{ type?: "button" | "submit" | "reset" }>(
  ({ type }) => ({
    type: type ?? "button",
  }),
)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.375rem;
  border: 1px solid ${colors.point};
  border-radius: 0.375rem;
  background-color: ${colors.white};
  padding: 0 ${spacing.space16};
  color: ${colors.point};
  font-family: inherit;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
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

  @media (min-width: 120rem) {
    min-height: 2.375rem;
    padding: 0 ${spacing.space16};
    font-size: ${typography.fontSize14};
  }
`;

export const PasswordInput = styled(TextInput)<{
  $matchState: "idle" | "matched" | "mismatched";
}>`
  border-color: ${({ $matchState }) =>
    $matchState === "matched"
      ? colors.point
      : $matchState === "mismatched"
        ? "#e5a19b"
        : colors.border};
  background-color: ${({ $matchState }) =>
    $matchState === "matched"
      ? "#f4faef"
      : $matchState === "mismatched"
        ? "#fff6f5"
        : colors.white};

  &:focus {
    border-color: ${({ $matchState }) =>
      $matchState === "matched"
        ? colors.point
        : $matchState === "mismatched"
          ? "#de8c85"
          : colors.point};
    outline: 2px solid
      ${({ $matchState }) =>
        $matchState === "matched"
          ? colors.pointSoft
          : $matchState === "mismatched"
            ? "#f8d8d4"
            : colors.pointSoft};
  }
`;
