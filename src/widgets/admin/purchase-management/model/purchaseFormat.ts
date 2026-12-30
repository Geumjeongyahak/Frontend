export function formatCurrency(value?: number) {
  if (typeof value !== "number") {
    return "-";
  }

  return `${value.toLocaleString("ko-KR")}원`;
}
