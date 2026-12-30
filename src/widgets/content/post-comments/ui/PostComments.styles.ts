import { IconCornerDownRight } from "@tabler/icons-react";
import styled from "styled-components";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";

export const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space20};
  margin-top: ${spacing.space8};
  padding-top: ${spacing.space20};
  border-top: 1px solid ${colors.border};

  @media (min-width: 120rem) {
    gap: 1.875rem;
    padding-top: 1.875rem;
  }
`;

export const HeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.space16};

  @media (max-width: ${layout.breakpointMobile}) {
    align-items: flex-start;
    flex-direction: column;
  }
`;

export const SectionTitle = styled.h2`
  margin: 0;
  color: ${colors.text};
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
  border: 1px solid ${colors.point};
  border-radius: ${radii.radius15};
  background-color: ${colors.white};
  padding: 0.8125rem ${spacing.space20};
  color: ${colors.point};
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  white-space: nowrap;
  cursor: pointer;

  &:not(:disabled):hover {
    background-color: ${colors.pointSoft};
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

export const SecondaryButton = styled(SubmitButton)`
  border-color: ${colors.border};
  background-color: ${colors.white};
  color: ${colors.placeholder};

  &:not(:disabled):hover {
    background-color: ${colors.background};
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

export const CommentTextarea = styled.textarea`
  width: 100%;
  min-height: 7rem;
  border: 1px solid ${colors.muted};
  background-color: ${colors.white};
  padding: 0.8125rem ${spacing.space12};
  color: ${colors.text};
  font: inherit;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  overflow: hidden;
  resize: none;

  &::placeholder {
    color: ${colors.muted};
  }

  &:disabled {
    background-color: ${colors.white};
    color: ${colors.placeholder};
    cursor: not-allowed;
  }

  @media (min-width: 120rem) {
    min-height: 10.0625rem;
    padding: ${spacing.space20};
    font-size: ${typography.fontSize20};
  }
`;

export const StateText = styled.p`
  margin: 0;
  color: ${colors.placeholder};
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize16};
  }
`;

export const CommentList = styled.div`
  display: flex;
  flex-direction: column;
`;

export const CommentGroup = styled.div`
  display: flex;
  flex-direction: column;
`;

export const CommentItem = styled.article`
  display: flex;
  flex-direction: column;
  padding: 2rem 0 ${spacing.space12};
  border-bottom: 1px solid ${colors.border};

  @media (min-width: 120rem) {
    padding: 3rem 0 1.75rem;
  }
`;

export const CommentMeta = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: ${spacing.space8};
  min-height: 1.75rem;
  padding: 0 ${spacing.space12};
  @media (min-width: 120rem) {
    min-height: 1.75rem;
    padding: 0 ${spacing.space20};
    gap: ${spacing.space12};
  }
`;

export const ReplyMeta = styled(CommentMeta)`
  position: relative;
  padding-left: 3rem;

  @media (min-width: 120rem) {
    padding-left: 4.4375rem;
  }
`;

export const ReplyMetaArrow = styled(IconCornerDownRight)`
  position: absolute;
  left: ${spacing.space20};
  top: 50%;
  width: ${typography.fontSize14};
  height: ${typography.fontSize14};
  transform: translateY(-50%);
  color: ${colors.text};
  pointer-events: none;

  @media (min-width: 120rem) {
    left: ${spacing.space20};
    width: ${typography.fontSize20};
    height: ${typography.fontSize20};
  }
`;

export const CommentAuthor = styled.span`
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const CommentDate = styled.span`
  color: ${colors.muted};
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const CommentBodyRow = styled.div`
  padding-left: ${spacing.space12};
  margin-bottom: 1rem;

  @media (min-width: 120rem) {
    padding-left: ${spacing.space20};
    margin-bottom: 1rem;
  }
`;

export const ReplyBodyRow = styled.div`
  padding-left: 3rem;
  margin-bottom: 1rem;

  @media (min-width: 120rem) {
    padding-left: 4.4375rem;
    margin-bottom: 1rem;
  }
`;

export const EditWrap = styled.div<{ $isReply?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space12};
  padding-left: ${({ $isReply }) => ($isReply ? "3rem" : spacing.space12)};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
    padding-left: ${({ $isReply }) => ($isReply ? "4.4375rem" : spacing.space20)};
  }
`;

export const CommentBody = styled.p`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight130};
  white-space: pre-wrap;
  overflow-wrap: anywhere;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const ReplyMention = styled.span`
  color: ${colors.point};
  font-weight: 700;
`;

export const ActionRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${spacing.space8};
  padding-left: ${spacing.space12};
  padding-right: ${spacing.space8};
  margin-bottom: -${spacing.space8};

  @media (min-width: 120rem) {
    padding-right: ${spacing.space12};
    margin-bottom: -${spacing.space20};
  }
`;

export const ManageActionGroup = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${spacing.space8};
  min-width: 4.5rem;

  @media (min-width: 120rem) {
    min-width: 7rem;
  }
`;

export const ReplyActionButtonWrap = styled.div`
  display: flex;
  align-items: center;
`;

export const ReplyOnlyActionRow = styled(ActionRow)`
  gap: ${spacing.space8};
  padding-left: 3rem;

  @media (min-width: 120rem) {
    padding-left: 4.4375rem;
  }
`;

export const ReplyComposerWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space12};
  padding: ${spacing.space12} 0 ${spacing.space20} 3rem;

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
    padding: ${spacing.space16} 0 ${spacing.space20} 4.4375rem;
  }
`;

export const ReplyActionRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${spacing.space12};
`;

export const TextActionButton = styled.button<{ $tone?: "default" | "muted" | "danger" }>`
  border: 0;
  background: transparent;
  padding: 0;
  color: ${({ $tone }) =>
    $tone === "muted" ? colors.placeholder : $tone === "danger" ? colors.notice : colors.point};
  font-size: ${typography.fontSize13};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  text-decoration: underline;
  text-underline-position: from-font;
  cursor: pointer;

  &:not(:disabled):hover {
    opacity: 0.72;
  }

  &:disabled {
    color: ${colors.muted};
    cursor: not-allowed;
  }

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

export const ActionGhostButton = styled(TextActionButton).attrs({
  type: "button",
  disabled: true,
})`
  visibility: hidden;
  pointer-events: none;
`;
