import styled from "styled-components";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";

export const ConsoleShell = styled.div`
  display: flex;
  min-height: 100vh;
  background-color: #f4f6f5;

  @media (max-width: ${layout.breakpointTablet}) {
    flex-direction: column;
  }
`;

export const TopLine = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  z-index: 5;
  width: 100%;
  height: 0.125rem;
  background-color: #17466b;
`;

export const Sidebar = styled.aside`
  display: flex;
  flex-direction: column;
  width: 14rem;
  min-height: 100vh;
  padding: 1.5rem 0.875rem 2.25rem;
  background-color: ${colors.white};
  border-right: 1px solid ${colors.border};

  @media (min-width: 120rem) {
    width: 17.4375rem;
    padding: 2.25rem 1.5rem 3rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    width: 100%;
    min-height: auto;
  }
`;

export const Brand = styled.button`
  display: flex;
  align-items: center;
  gap: ${spacing.space8};
  margin-bottom: ${spacing.space24};
  border: 0;
  border-radius: 0.375rem;
  background: transparent;
  padding: 0;
  text-align: left;
  cursor: pointer;
  transition:
    transform 0.18s ease,
    opacity 0.18s ease;

  &:hover {
    opacity: 0.86;
    transform: translateX(0.125rem);
  }

  &:active {
    transform: translateX(0.125rem) scale(0.98);
  }

  @media (min-width: 120rem) {
    gap: ${spacing.space12};
    margin-bottom: ${spacing.space40};
  }
`;

export const SidebarActionGroup = styled.div`
  display: grid;
  gap: ${spacing.space8};
  margin-top: ${spacing.space20};

  @media (min-width: 120rem) {
    gap: ${spacing.space12};
    margin-top: ${spacing.space32};
  }
`;

export const BrandLogo = styled.img`
  width: 3rem;
  height: auto;

  @media (min-width: 120rem) {
    width: 4rem;
  }
`;

export const BrandText = styled.div`
  min-width: 0;
`;

export const BrandTitle = styled.p`
  margin: 0;
  color: #050505;
  font-size: ${typography.fontSize16};
  font-weight: 800;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

export const BrandDescription = styled.p`
  margin: ${spacing.space4} 0 0;
  color: #64706c;
  font-size: 0.6875rem;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize14};
  }
`;

export const SidebarNav = styled.nav`
  display: grid;
  gap: ${spacing.space8};
`;

export const SidebarItem = styled.button<{ $active: boolean }>`
  position: relative;
  min-height: 2.375rem;
  border: 0;
  padding: 0.625rem 0.75rem;
  border-radius: 0.375rem;
  background-color: ${({ $active }) => ($active ? colors.pointSoft : "transparent")};
  color: ${({ $active }) => ($active ? "#1d9a35" : "#1f2b28")};
  font-family: inherit;
  font-size: ${typography.fontSize13};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
  text-align: left;
  cursor: pointer;
  transform: translateX(${({ $active }) => ($active ? "0.25rem" : "0")});
  transition:
    background-color 0.18s ease,
    color 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;

  &:hover {
    background-color: ${({ $active }) => ($active ? colors.pointSoft : "#f1f5f2")};
    transform: translateX(0.25rem);
  }

  &:active {
    transform: translateX(0.25rem) scale(0.98);
  }

  &::before {
    position: absolute;
    top: 50%;
    left: 0.25rem;
    width: 0.1875rem;
    height: 1.125rem;
    border-radius: ${radii.radius999};
    background-color: ${colors.point};
    content: "";
    opacity: ${({ $active }) => ($active ? 1 : 0)};
    transform: translateY(-50%);
    transition: opacity 0.18s ease;
  }

  @media (min-width: 120rem) {
    padding: 1rem;
    border-radius: 0.5rem;
    font-size: ${typography.fontSize16};
  }
`;

export const LogoutButton = styled.button`
  min-height: 2.375rem;
  border: 1px solid ${colors.border};
  border-radius: 0.375rem;
  background-color: ${colors.white};
  color: #1f2b28;
  font-family: inherit;
  font-size: ${typography.fontSize13};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    transform 0.18s ease,
    opacity 0.18s ease;

  &:hover {
    background-color: #f1f5f2;
    transform: translateX(0.125rem);
  }

  &:active {
    transform: translateX(0.125rem) scale(0.98);
  }

  @media (min-width: 120rem) {
    min-height: 3rem;
    border-radius: 0.5rem;
    font-size: ${typography.fontSize16};
  }
`;

export const Main = styled.main`
  flex: 1;
  min-width: 0;
  min-height: 100vh;
  background-color: #f4f6f5;
`;

export const AdminContent = styled.div<{ $compact?: boolean }>`
  position: relative;
  display: grid;
  gap: ${({ $compact }) => ($compact ? spacing.space12 : spacing.space16)};
  width: 100%;
  max-width: ${layout.adminMaxWidth};
  margin: 0 auto;
  padding: ${({ $compact }) =>
    $compact
      ? `2.75rem ${spacing.space20} ${spacing.space20}`
      : `3.25rem ${spacing.space20} ${spacing.space32}`};

  @media (min-width: 120rem) {
    gap: ${({ $compact }) => ($compact ? spacing.space16 : spacing.space24)};
    max-width: ${layout.adminMaxWidthLarge};
    padding: ${({ $compact }) =>
      $compact
        ? `3.75rem ${spacing.space24} ${spacing.space20}`
        : `5.625rem ${spacing.space24} 4.125rem`};
  }
`;

export const AccountText = styled.p`
  position: absolute;
  top: 1.5rem;
  right: ${spacing.space20};
  margin: 0;
  color: #64706c;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    top: 2.375rem;
    right: ${spacing.space24};
    font-size: ${typography.fontSize18};
  }
`;

export const PageHeader = styled.header`
  display: grid;
  gap: ${spacing.space8};
`;

export const Title = styled.h1`
  margin: 0;
  color: #050505;
  font-size: ${typography.fontSize24};
  font-weight: 900;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize32};
  }
`;

export const Description = styled.p`
  margin: 0;
  color: #64706c;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;
