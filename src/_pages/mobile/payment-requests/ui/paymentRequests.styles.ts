import Link from "next/link";
import styled from "styled-components";
import { colors, radii, spacing, typography } from "@fsd/shared/config";

export const HeaderActionButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 2.5rem;
  padding: 0 0.95rem;
  border: 0;
  border-radius: ${radii.radius999};
  background: linear-gradient(90deg, #87c25c 0%, #5fc077 100%);
  color: ${colors.white};
  font-size: ${typography.fontSize14};
  font-weight: 700;

  &:disabled {
    opacity: 0.55;
  }
`;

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

export const PrimaryLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 3rem;
  padding: 0 ${spacing.space20};
  border-radius: ${radii.radius999};
  background: linear-gradient(90deg, #87c25c 0%, #5fc077 100%);
  color: ${colors.white};
  font-size: ${typography.fontSize14};
  font-weight: 700;
  text-decoration: none;
`;

export const SummaryPanel = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${spacing.space12};
`;

export const SummaryCard = styled.div`
  display: grid;
  gap: ${spacing.space8};
  padding: 1.25rem;
  border-radius: 1.25rem;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 0.75rem 1.75rem rgba(0, 0, 0, 0.05);
`;

export const SummaryLabel = styled.span`
  color: #6b7665;
  font-size: ${typography.fontSize13};
  font-weight: 700;
`;

export const SummaryValue = styled.strong`
  color: ${colors.text};
  font-size: ${typography.fontSize20};
  font-weight: 800;
  line-height: 1.2;
`;

export const Panel = styled.section`
  display: grid;
  gap: ${spacing.space16};
  padding: 1.5rem;
  border-radius: 1.5rem;
  background: ${colors.white};
  box-shadow: 0 0.75rem 2rem rgba(0, 0, 0, 0.06);
`;

export const ComposerPanel = styled(Panel)`
  gap: ${spacing.space20};
`;

export const PanelHeader = styled.div`
  display: grid;
  gap: ${spacing.space4};
`;

export const PanelTitleRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.space12};
`;

export const PanelTitle = styled.h2`
  color: ${colors.text};
  font-size: ${typography.fontSize18};
  font-weight: 800;
`;

export const PanelNote = styled.p`
  margin: -${spacing.space12} 0 0;
  color: #72806a;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight130};
`;

export const SearchForm = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: ${spacing.space8};
  margin-top: ${spacing.space8};
`;

export const ViewModeLabel = styled.label`
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: ${spacing.space8};
  color: #72806a;
  font-size: ${typography.fontSize13};
  font-weight: 700;
`;

export const SwitchInput = styled.input`
  position: absolute;
  opacity: 0;

  &:checked + span {
    background-color: #eef9e6;
  }

  &:checked + span span {
    transform: translateX(1.125rem);
    background-color: ${colors.point};
  }

  &:focus-visible + span {
    outline: 2px solid ${colors.point};
    outline-offset: 2px;
  }
`;

export const SwitchTrack = styled.span`
  position: relative;
  display: inline-flex;
  width: 2.625rem;
  height: 1.5rem;
  border-radius: ${radii.radius999};
  background-color: #d9d9d9;
  transition: background-color 0.2s ease;
`;

export const SwitchThumb = styled.span`
  position: absolute;
  top: 0.125rem;
  left: 0.125rem;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 50%;
  background-color: #616161;
  transition: transform 0.2s ease;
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

export const TextInput = styled.input`
  ${fieldStyle}

  &::placeholder {
    color: ${colors.placeholder};
  }
`;

export const SearchInput = styled(TextInput)`
  min-width: 0;
`;

export const Select = styled.select`
  ${fieldStyle}
  appearance: none;
`;

export const ReadOnlyInput = styled(TextInput)`
  color: #61705b;
`;

export const TwoColumn = styled.div`
  display: grid;
  gap: ${spacing.space12};
  grid-template-columns: repeat(2, minmax(0, 1fr));

  @media (max-width: 26rem) {
    grid-template-columns: 1fr;
  }
`;

export const VendorGrid = styled.div`
  display: grid;
  gap: ${spacing.space8};
  grid-template-columns: repeat(2, minmax(0, 1fr));
`;

export const VendorCard = styled.div`
  display: grid;
  gap: ${spacing.space4};
  padding: 0.875rem 1rem;
  border: 1px solid #e3e7df;
  border-radius: 1rem;
  background: #fbfcfa;

  span {
    color: #64705f;
    font-size: ${typography.fontSize13};
  }

  strong {
    color: ${colors.text};
    font-size: ${typography.fontSize14};
  }
`;

export const ItemStack = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const ItemCard = styled.div`
  display: grid;
  gap: ${spacing.space12};
  padding: 1rem;
  border: 1px solid #e4e8e1;
  border-radius: 1rem;
  background: #fcfdfb;
`;

export const ItemCardHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.space12};

  strong {
    color: ${colors.text};
    font-size: ${typography.fontSize14};
  }
`;

export const SegmentRow = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${spacing.space8};
`;

export const SegmentButton = styled.button<{ $active: boolean }>`
  min-height: 2.75rem;
  border: 1px solid ${({ $active }) => ($active ? colors.point : "#d7ddd3")};
  border-radius: ${radii.radius15};
  background: ${({ $active }) => ($active ? colors.pointSoft : colors.white)};
  color: ${({ $active }) => ($active ? "#4f8f27" : colors.text)};
  font-size: ${typography.fontSize14};
  font-weight: 700;
`;

export const SecondaryButton = styled.button`
  min-height: 2.75rem;
  border: 1px solid #d7ddd3;
  border-radius: ${radii.radius15};
  background: #f6f8f4;
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 700;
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

export const InlineMutedButton = styled.button`
  border: 0;
  background: transparent;
  color: #6e7a68;
  font-size: ${typography.fontSize13};
  font-weight: 700;
`;

export const EmptyText = styled.p`
  color: #72806a;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  text-align: center;
  padding: ${spacing.space20} 0;
`;

export const RequestList = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const PaginationRow = styled.nav`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${spacing.space8};
  margin-top: ${spacing.space8};
`;

export const PageArrowButton = styled.button`
  border: 0;
  background: transparent;
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 700;

  &:disabled {
    opacity: 0.35;
  }
`;

export const PageNumberButton = styled.button<{ $active: boolean }>`
  min-width: 2rem;
  min-height: 2rem;
  border: 0;
  border-radius: 999px;
  background: ${({ $active }) => ($active ? colors.pointSoft : "transparent")};
  color: ${({ $active }) => ($active ? "#4f8f27" : colors.text)};
  font-size: ${typography.fontSize14};
  font-weight: ${({ $active }) => ($active ? 800 : 600)};
`;

export const PageEllipsis = styled.span`
  color: #72806a;
  font-size: ${typography.fontSize14};
  font-weight: 700;
`;

export const SearchButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  min-height: 3rem;
  border: 0;
  border-radius: ${radii.radius15};
  background: linear-gradient(90deg, #87c25c 0%, #5fc077 100%);
  color: ${colors.white};
`;

export const RequestCard = styled.article`
  border: 1px solid #e5e8e1;
  border-radius: 1.25rem;
  overflow: hidden;
  background: #fcfdfb;
`;

export const RequestButton = styled.button<{ $expanded: boolean }>`
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  width: 100%;
  padding: 1rem 2.75rem 1rem 1rem;
  border: 0;
  background: ${({ $expanded }) => ($expanded ? "#f7fbf2" : "transparent")};
  text-align: left;
`;

export const RequestMain = styled.div`
  display: grid;
  gap: ${spacing.space8};
`;

export const RequestTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.space12};
`;

export const RequestDate = styled.span`
  color: #80907a;
  font-size: ${typography.fontSize13};
  font-weight: 600;
`;

export const RequestTitle = styled.h3`
  color: ${colors.text};
  font-size: ${typography.fontSize16};
  font-weight: 800;
  line-height: 1.35;
  word-break: keep-all;
`;

export const RequestMeta = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  color: #6b7665;
  font-size: ${typography.fontSize13};

  strong {
    color: #4f8f27;
  }
`;

export const ChevronWrap = styled.span<{ $expanded: boolean }>`
  position: absolute;
  top: 1rem;
  right: 1rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #6b7665;
  transform: rotate(${({ $expanded }) => ($expanded ? "180deg" : "0deg")});
  transition: transform 0.2s ease;
`;

export const RequestDetail = styled.section`
  display: grid;
  gap: ${spacing.space16};
  padding: 1rem 1rem 1rem;
  border-top: 1px solid #eef1eb;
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
  gap: ${spacing.space8};
`;

export const DetailBody = styled.p`
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  white-space: pre-wrap;
`;

export const DetailMuted = styled.p`
  color: #72806a;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
`;

export const DetailRowHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.space12};
`;

export const InlineTextButton = styled.button`
  border: 0;
  background: transparent;
  padding: 0;
  color: #6e7a68;
  font-size: ${typography.fontSize13};
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 0.125rem;
`;

export const InlineActionRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${spacing.space8};
`;

export const SecondaryOutlineButton = styled.button`
  min-height: 2.75rem;
  border: 1px solid #d7ddd3;
  border-radius: ${radii.radius15};
  background: ${colors.white};
  padding: 0 ${spacing.space16};
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 700;

  &:disabled {
    opacity: 0.55;
  }
`;

export const ReportPrimaryButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 6rem;
  min-height: 3rem;
  border: 0;
  border-radius: ${radii.radius999};
  background: linear-gradient(90deg, #bfe7a6 0%, #7fd7a6 100%);
  padding: 0 ${spacing.space20};
  color: ${colors.white};
  font-size: ${typography.fontSize16};
  font-weight: 800;
  white-space: nowrap;
  flex: 0 0 auto;

  &:disabled {
    opacity: 0.55;
  }
`;

export const ReportSecondaryButton = styled(SecondaryOutlineButton)`
  min-width: 5.5rem;
  min-height: 3rem;
  padding: 0 ${spacing.space20};
  white-space: nowrap;
  flex: 0 0 auto;
`;

export const ReportForm = styled.form`
  display: grid;
  gap: ${spacing.space12};
  padding-top: ${spacing.space4};
`;

export const ReportCardList = styled.div`
  display: grid;
  gap: ${spacing.space12};
`;

export const ReportCard = styled.div`
  display: grid;
  gap: ${spacing.space12};
  padding: 1rem;
  border: 1px solid #e4e8e1;
  border-radius: 1rem;
  background: #fcfdfb;
`;

export const HiddenFileInput = styled.input`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
`;

export const UploadButton = styled.label`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.75rem;
  border: 1px dashed #cfd6c9;
  border-radius: ${radii.radius15};
  background: #f7f9f5;
  padding: 0 ${spacing.space16};
  color: #62705c;
  font-size: ${typography.fontSize14};
  font-weight: 700;
  cursor: pointer;
`;

export const ReceiptLink = styled.a`
  color: #4f8f27;
  font-size: ${typography.fontSize13};
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 0.125rem;
`;

export const ReportSummary = styled.div`
  display: grid;
  gap: ${spacing.space4};
  padding: 0.875rem 1rem;
  border-radius: 1rem;
  background: #f7f9f5;

  span {
    color: ${colors.text};
    font-size: ${typography.fontSize14};
    font-weight: 700;
  }

  small {
    color: #6f7b69;
    font-size: ${typography.fontSize13};
  }
`;

export const ReportSummaryMetaRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.space12};

  small {
    min-width: 0;
  }
`;

export const ItemSummaryList = styled.div`
  display: grid;
  gap: ${spacing.space8};
`;

export const ItemSummary = styled.div`
  display: grid;
  gap: ${spacing.space4};
  padding: 0.875rem 1rem;
  border-radius: 1rem;
  background: #f7f9f5;

  span {
    color: ${colors.text};
    font-size: ${typography.fontSize14};
    font-weight: 700;
  }

  small {
    color: #6f7b69;
    font-size: ${typography.fontSize13};
  }
`;
