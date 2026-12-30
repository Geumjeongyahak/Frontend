"use client";

import { useExchangePostPage, type ExchangePostSession } from "../model/useExchangePostPage";
import { ExchangeRequestPage } from "./ExchangeRequestPage";

export function ExchangeRequestDetailPage(props: ExchangePostSession) {
  const page = useExchangePostPage(props);
  return <ExchangeRequestPage page={page} />;
}
