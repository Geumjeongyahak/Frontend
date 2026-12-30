import Link from "next/link";
import styled from "styled-components";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";

export const Shell = styled.main`
  min-height: calc(100vh - ${layout.headerHeight});
  background-color: ${colors.white};

  @media (min-width: 120rem) {
    min-height: calc(100vh - 7.1875rem);
  }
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

export const InfoSidebar = styled.aside`
  width: 11.625rem;
  flex-shrink: 0;
  background-color: ${colors.background};
  border-right: 1px solid ${colors.border};

  @media (min-width: 120rem) {
    width: 17.4375rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    width: 100%;
  }
`;

export const SidebarHeader = styled.h1`
  display: flex;
  align-items: center;
  min-height: 3.625rem;
  margin: 0;
  padding: 0 1.625rem;
  background-color: ${colors.point};
  color: ${colors.white};
  font-size: ${typography.fontSize16};
  font-weight: 700;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    min-height: 5.5rem;
    padding: 0 2.5rem;
    font-size: ${typography.fontSize24};
  }
`;

export const SidebarContent = styled.nav`
  padding: 1.75rem 0 2.5rem;

  @media (min-width: 120rem) {
    padding: 2.75rem 0 3.75rem;
  }
`;

export const SidebarList = styled.ul`
  display: grid;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;

  @media (min-width: 120rem) {
    gap: 0.625rem;
  }
`;

export const SidebarItem = styled.li`
  display: block;
`;

export const SidebarLink = styled(Link)<{ $isCurrent: boolean }>`
  display: block;
  padding: 0.25rem 1.625rem;
  background-color: ${({ $isCurrent }) => ($isCurrent ? colors.point : "transparent")};
  color: ${({ $isCurrent }) => ($isCurrent ? colors.white : colors.point)};
  font-size: ${typography.fontSize14};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
  text-decoration: none;
  transition:
    background-color 0.2s ease,
    color 0.2s ease;

  &:hover {
    background-color: ${({ $isCurrent }) => ($isCurrent ? colors.point : "#eeeeee")};
    color: ${({ $isCurrent }) => ($isCurrent ? colors.white : colors.text)};
  }

  @media (min-width: 120rem) {
    padding: 0.3125rem 2.5rem;
    font-size: ${typography.fontSize20};
  }
`;

export const Content = styled.section`
  flex: 1;
  min-width: 0;
  padding: 2.1875rem 3.3125rem 4rem 3.125rem;

  @media (min-width: 120rem) {
    padding: 3.5rem 4.6875rem 6rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    padding: ${spacing.space32} ${spacing.space20} ${spacing.space40};
  }
`;

export const HeaderRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.space24};
  margin-bottom: 3.0625rem;

  @media (min-width: 120rem) {
    margin-bottom: 4.5rem;
  }

  @media (max-width: ${layout.breakpointMobile}) {
    flex-direction: column;
    align-items: stretch;
  }
`;

export const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${spacing.space12};

  @media (max-width: ${layout.breakpointMobile}) {
    justify-content: flex-start;
  }
`;

export const Title = styled.h2`
  margin: 0;
  color: #000000;
  font-size: 1.625rem;
  font-weight: 600;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: 2.5rem;
  }
`;

export const ActionButton = styled.button`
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
  font-family: inherit;
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background-color: ${colors.pointSoft};
  }

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};

    svg {
      width: 1.5rem;
      height: 1.5rem;
    }
  }
`;

export const TimelineList = styled.ol`
  position: relative;
  display: grid;
  gap: 2.5rem;
  margin: 0;
  padding: 0;
  list-style: none;

  @media (min-width: 120rem) {
    gap: 3.75rem;
  }
`;

export const TimelineItem = styled.li`
  position: relative;
  display: grid;
  grid-template-columns: 2rem minmax(0, 1fr);
  align-items: start;
  column-gap: 0.625rem;

  &:not(:last-child)::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: calc(-2.5rem - 0.71875rem);
    left: 0.3125rem;
    width: 1px;
    background-color: #000000;
  }

  &:first-child::after {
    top: 0.375rem;
  }

  @media (min-width: 120rem) {
    grid-template-columns: 2.875rem minmax(0, 1fr);

    &:not(:last-child)::after {
      top: 0;
      bottom: calc(-3.75rem - 1.0625rem);
      left: 0.5rem;
    }

    &:first-child::after {
      top: 0.5625rem;
    }
  }
`;

export const TimelineMarker = styled.span`
  position: relative;
  z-index: 1;
  width: 0.6875rem;
  height: 0.6875rem;
  margin-top: 0.375rem;
  border-radius: 50%;
  background-color: #000000;

  @media (min-width: 120rem) {
    width: 1rem;
    height: 1rem;
    margin-top: 0.5625rem;
  }
`;

export const TimelineBody = styled.div`
  display: grid;
  gap: 1rem;
  min-width: 0;

  @media (min-width: 120rem) {
    gap: 1.5rem;
  }
`;

export const ItemHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.space16};

  @media (max-width: ${layout.breakpointMobile}) {
    flex-direction: column;
    gap: ${spacing.space12};
  }
`;

export const ItemTitle = styled.h3`
  min-width: 0;
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize16};
  font-weight: 600;
  line-height: ${typography.lineHeight150};
  word-break: keep-all;
  overflow-wrap: anywhere;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize24};
  }
`;

export const ItemEditButton = styled(ActionButton)`
  min-height: 2.125rem;
  padding: 0.5rem ${spacing.space12};
  font-size: ${typography.fontSize13};

  @media (min-width: 120rem) {
    min-height: 3rem;
    padding: 0.75rem ${spacing.space20};
    font-size: ${typography.fontSize16};
  }
`;

export const DetailText = styled.p`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight150};
  word-break: keep-all;
  overflow-wrap: anywhere;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const EmptyState = styled.p`
  margin: 0;
  color: ${colors.placeholder};
  font-size: ${typography.fontSize16};
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize24};
  }
`;

export const AttachmentRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${spacing.space12};
`;

export const LinkPill = styled.a<{ $iconOnly?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${spacing.space8};
  width: ${({ $iconOnly }) => ($iconOnly ? "2.875rem" : "auto")};
  min-height: 2.875rem;
  padding: ${({ $iconOnly }) => ($iconOnly ? "0" : "0.75rem 1rem")};
  border: 1px solid ${colors.point};
  border-radius: ${radii.radius999};
  background-color: ${colors.pointSoft};
  color: ${colors.point};
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  text-decoration: none;

  &:hover {
    background-color: #e3f5d8;
  }

  @media (min-width: 120rem) {
    width: ${({ $iconOnly }) => ($iconOnly ? "4.3125rem" : "auto")};
    min-height: 4.3125rem;
    padding: ${({ $iconOnly }) => ($iconOnly ? "0" : "1.25rem")};
    font-size: ${typography.fontSize20};

    svg {
      width: 1.75rem;
      height: 1.75rem;
    }
  }
`;

export const PhotoGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 25.625rem);
  gap: ${spacing.space16};

  @media (min-width: 120rem) {
    grid-template-columns: minmax(0, 25.625rem);
  }
`;

export const PhotoPlaceholder = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: min(100%, 17.125rem);
  aspect-ratio: 410 / 231;
  background-color: #d9d9d9;
  color: ${colors.placeholder};

  @media (min-width: 120rem) {
    width: min(100%, 25.625rem);
  }
`;

export const PhotoImage = styled.img`
  display: block;
  width: min(100%, 17.125rem);
  aspect-ratio: 410 / 231;
  object-fit: cover;
  background-color: #d9d9d9;

  @media (min-width: 120rem) {
    width: min(100%, 25.625rem);
  }
`;

export const EditorBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: ${spacing.space20};
  background-color: rgba(0, 0, 0, 0.35);

  @media (min-width: 120rem) {
    padding: 1.875rem;
  }
`;

export const EditorDialog = styled.section`
  width: min(100%, 44rem);
  max-height: calc(100vh - 2.5rem);
  overflow: auto;
  border-radius: ${radii.radius20};
  background-color: ${colors.white};
  box-shadow: 0 1rem 3rem rgba(0, 0, 0, 0.18);

  @media (min-width: 120rem) {
    width: min(100%, 66rem);
    max-height: calc(100vh - 3.75rem);
    border-radius: ${radii.radius30};
  }
`;

export const EditorHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.space16};
  padding: ${spacing.space24} ${spacing.space24} ${spacing.space16};

  @media (min-width: 120rem) {
    gap: ${spacing.space24};
    padding: 2.25rem 2.25rem ${spacing.space24};
  }
`;

export const EditorTitle = styled.h2`
  margin: 0;
  color: ${colors.text};
  font-size: ${typography.fontSize20};
  font-weight: 700;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize32};
  }
`;

export const CloseButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border: 0;
  border-radius: 50%;
  background-color: transparent;
  color: ${colors.text};
  cursor: pointer;

  @media (min-width: 120rem) {
    width: 3.75rem;
    height: 3.75rem;

    svg {
      width: 1.875rem;
      height: 1.875rem;
    }
  }

  &:hover {
    background-color: ${colors.background};
  }
`;

export const EditorForm = styled.form`
  display: grid;
  gap: ${spacing.space16};
  padding: 0 ${spacing.space24} ${spacing.space24};

  @media (min-width: 120rem) {
    gap: ${spacing.space24};
    padding: 0 2.25rem 2.25rem;
  }
`;

export const Field = styled.div`
  display: grid;
  gap: ${spacing.space8};

  @media (min-width: 120rem) {
    gap: ${spacing.space12};
  }
`;

export const FieldLabel = styled.label`
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 700;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const Input = styled.input`
  width: 100%;
  min-height: 2.75rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius12};
  padding: 0 ${spacing.space16};
  color: ${colors.text};
  font-family: inherit;
  font-size: ${typography.fontSize14};

  @media (min-width: 120rem) {
    min-height: 4.125rem;
    padding: 0 ${spacing.space24};
    border-radius: ${radii.radius15};
    font-size: ${typography.fontSize20};
  }

  &:focus {
    outline: 2px solid ${colors.pointSoft};
    border-color: ${colors.point};
  }
`;

export const FileControl = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space12};
  width: 100%;
  min-height: 2.75rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius12};
  padding: 0 ${spacing.space16};
  color: ${colors.text};
  font-size: ${typography.fontSize14};

  @media (min-width: 120rem) {
    gap: ${spacing.space16};
    min-height: 4.125rem;
    padding: 0 ${spacing.space24};
    border-radius: ${radii.radius15};
    font-size: ${typography.fontSize20};
  }

  &:focus-within {
    outline: 2px solid ${colors.pointSoft};
    border-color: ${colors.point};
  }
`;

export const TwoColumn = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${spacing.space16};

  @media (min-width: 120rem) {
    gap: ${spacing.space24};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

export const HiddenFileInput = styled.input`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
`;

export const FileButton = styled.label`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 1.875rem;
  padding: 0 ${spacing.space12};
  border: 1px solid ${colors.borderStrong};
  border-radius: 0.5rem;
  background-color: ${colors.background};
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  cursor: pointer;

  @media (min-width: 120rem) {
    min-height: 2.8125rem;
    padding: 0 ${spacing.space20};
    border-radius: 0.75rem;
    font-size: ${typography.fontSize20};
  }

  &:hover {
    background-color: ${colors.border};
  }
`;

export const FileName = styled.span`
  min-width: 0;
  overflow: hidden;
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  text-overflow: ellipsis;
  white-space: nowrap;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const PreviewGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 20rem);
  gap: ${spacing.space16};

  @media (min-width: 120rem) {
    grid-template-columns: minmax(0, 30rem);
    gap: ${spacing.space24};
  }
`;

export const PreviewBox = styled.div`
  display: grid;
  gap: ${spacing.space12};
  justify-items: start;

  @media (min-width: 120rem) {
    gap: ${spacing.space16};
  }
`;

export const PreviewImage = styled.img`
  display: block;
  width: min(100%, 20rem);
  aspect-ratio: 410 / 231;
  object-fit: cover;
  background-color: #d9d9d9;

  @media (min-width: 120rem) {
    width: min(100%, 30rem);
  }
`;

export const RemovePhotoButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.space8};
  border: 1px solid ${colors.notice};
  border-radius: ${radii.radius15};
  background-color: ${colors.white};
  color: ${colors.notice};
  padding: 0.625rem ${spacing.space12};
  font-family: inherit;
  font-size: ${typography.fontSize14};
  cursor: pointer;

  @media (min-width: 120rem) {
    padding: 0.9375rem ${spacing.space20};
    border-radius: ${radii.radius20};
    font-size: ${typography.fontSize20};

    svg {
      width: 1.5rem;
      height: 1.5rem;
    }
  }

  &:hover {
    background-color: ${colors.noticeSoft};
  }
`;

export const EditorActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${spacing.space12};

  @media (min-width: 120rem) {
    gap: ${spacing.space16};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    flex-direction: column-reverse;
  }
`;

export const SecondaryButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.6875rem;
  padding: 0.8125rem ${spacing.space20};
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius15};
  background-color: ${colors.background};
  color: ${colors.text};
  font-family: inherit;
  font-size: ${typography.fontSize14};
  font-weight: 500;
  cursor: pointer;

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }

  &:hover {
    background-color: ${colors.border};
  }
`;

export const DeleteButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.6875rem;
  padding: 0.8125rem ${spacing.space20};
  border: 1px solid ${colors.notice};
  border-radius: ${radii.radius15};
  background-color: ${colors.white};
  color: ${colors.notice};
  font-family: inherit;
  font-size: ${typography.fontSize14};
  font-weight: 500;
  cursor: pointer;

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }

  &:hover {
    background-color: ${colors.noticeSoft};
  }
`;
