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

export const OrganizationChart = styled.div`
  display: grid;
  justify-items: center;
  width: 100%;
  max-width: 63.5rem;
  margin: 0 auto;
  padding: ${spacing.space8} 0 0;

  @media (min-width: 120rem) {
    max-width: 95.125rem;
    padding-top: ${spacing.space12};
  }
`;

export const PrincipalGroup = styled.div`
  display: flex;
  justify-content: center;
`;

export const ConnectorRow = styled.div`
  --department-count: 1;

  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--department-count), minmax(9rem, 1fr));
  width: 100%;
  height: 3.5rem;
  margin: ${spacing.space20} 0 0;

  &::before {
    content: "";
    position: absolute;
    top: 50%;
    left: calc(50% / var(--department-count));
    right: calc(50% / var(--department-count));
    height: 1px;
    background-color: ${colors.border};
  }

  &::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 0;
    width: 1px;
    height: 50%;
    background-color: ${colors.border};
    transform: translateX(-50%);
  }

  @media (min-width: 120rem) {
    grid-template-columns: repeat(var(--department-count), minmax(13.5rem, 1fr));
    height: 5.25rem;
    margin-top: 1.875rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    display: none;
  }
`;

export const ConnectorBranch = styled.span`
  position: relative;
  display: block;

  &::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 50%;
    width: 1px;
    height: 50%;
    background-color: ${colors.border};
    transform: translateX(-50%);
  }
`;

export const DepartmentGrid = styled.div`
  --department-count: 1;

  display: grid;
  grid-template-columns: repeat(var(--department-count), minmax(9rem, 1fr));
  align-items: start;
  justify-items: center;
  gap: ${spacing.space20};
  width: 100%;

  @media (min-width: 120rem) {
    grid-template-columns: repeat(var(--department-count), minmax(13.5rem, 1fr));
    gap: 1.875rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-top: ${spacing.space32};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

export const Member = styled.article`
  position: relative;
  display: grid;
  justify-items: center;
  align-content: start;
  gap: ${spacing.space20};
  width: 100%;
  min-width: 0;
  color: #000000;
  text-align: center;

  @media (min-width: 120rem) {
    gap: 1.875rem;
  }
`;

export const MemberTitle = styled.h3`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 5.375rem;
  min-height: 3rem;
  margin: 0;
  padding: 0.75rem ${spacing.space24};
  border-radius: ${radii.radius999};
  background-color: ${colors.pointSoft};
  color: #000000;
  font-size: ${typography.fontSize16};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  word-break: keep-all;
  overflow-wrap: anywhere;

  @media (min-width: 120rem) {
    min-width: 8.125rem;
    min-height: 4.25rem;
    padding: 1.25rem 2.5rem;
    font-size: ${typography.fontSize24};
  }
`;

export const MemberContent = styled.div`
  display: grid;
  gap: ${spacing.space12};
  justify-items: center;
  min-width: 0;

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
  }
`;

export const MemberName = styled.p`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

export const ResponsibilityList = styled.ul<{ $isSingleItem: boolean }>`
  display: grid;
  gap: 0.375rem;
  margin: 0;
  padding-left: ${({ $isSingleItem }) => ($isSingleItem ? "0" : "1.25rem")};
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight150};
  list-style-position: ${({ $isSingleItem }) => ($isSingleItem ? "inside" : "outside")};
  list-style-type: ${({ $isSingleItem }) => ($isSingleItem ? "none" : "disc")};
  text-align: ${({ $isSingleItem }) => ($isSingleItem ? "center" : "left")};
  word-break: keep-all;
  overflow-wrap: anywhere;

  @media (min-width: 120rem) {
    gap: ${spacing.space8};
    padding-left: ${({ $isSingleItem }) => ($isSingleItem ? "0" : "1.875rem")};
    font-size: ${typography.fontSize20};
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

export const EmptyState = styled.p`
  margin: ${spacing.space32} 0 0;
  color: ${colors.placeholder};
  font-size: ${typography.fontSize16};
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize24};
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

  &:hover {
    background-color: ${colors.background};
  }

  @media (min-width: 120rem) {
    width: 3.75rem;
    height: 3.75rem;

    svg {
      width: 1.875rem;
      height: 1.875rem;
    }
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

  &:focus {
    outline: 2px solid ${colors.pointSoft};
    border-color: ${colors.point};
  }

  @media (min-width: 120rem) {
    min-height: 4.125rem;
    padding: 0 ${spacing.space24};
    border-radius: ${radii.radius15};
    font-size: ${typography.fontSize20};
  }
`;

export const Textarea = styled.textarea`
  width: 100%;
  min-height: 8rem;
  resize: vertical;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius12};
  padding: ${spacing.space16};
  color: ${colors.text};
  font-family: inherit;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};

  &:focus {
    outline: 2px solid ${colors.pointSoft};
    border-color: ${colors.point};
  }

  @media (min-width: 120rem) {
    min-height: 12rem;
    padding: ${spacing.space24};
    border-radius: ${radii.radius15};
    font-size: ${typography.fontSize20};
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

  &:hover {
    background-color: ${colors.border};
  }

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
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

  &:hover {
    background-color: ${colors.noticeSoft};
  }

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;
