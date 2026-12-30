"use client";

import styled from "styled-components";
import { typography } from "../../config";
import type { RequestStatusTone } from "./formatRequestStatus";

export const DesktopRequestStatusBadge = styled.span<{ $tone: RequestStatusTone }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
  min-width: 3.5rem;
  padding: 0.75rem 1.125rem;
  border-radius: 8px;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight130};

  color: ${({ $tone }) => {
    switch ($tone) {
      case "APPROVED":
        return "#3DA75C";
      case "REJECTED":
        return "#DA3A30";
      case "PENDING":
      default:
        return "#E5AD34";
    }
  }};

  background: ${({ $tone }) => {
    switch ($tone) {
      case "APPROVED":
        return "#DCF4EA";
      case "REJECTED":
        return "#FDEBE9";
      case "PENDING":
      default:
        return "#FFF6DB";
    }
  }};

  @media (min-width: 120rem) {
    min-width: 4.5rem;
    padding: 0.625rem 1.375rem;
    font-size: ${typography.fontSize20};
  }
`;
