export { buildPurchaseRequestContent } from "@fsd/_pages/mobile/payment-requests";

export { getAssignmentClassNames } from "@fsd/entities/organization/user";

export function formatCompactDateTime(value?: string) {
  if (!value) {
    return "-";
  }

  const normalized = value.trim();
  const localDateTimeMatch = normalized.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);

  if (localDateTimeMatch) {
    return `${localDateTimeMatch[1]} ${localDateTimeMatch[2]}`;
  }

  const parsed = new Date(normalized);
  if (!Number.isNaN(parsed.getTime())) {
    const year = String(parsed.getFullYear());
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    const hour = String(parsed.getHours()).padStart(2, "0");
    const minute = String(parsed.getMinutes()).padStart(2, "0");

    return `${year}-${month}-${day} ${hour}:${minute}`;
  }

  return normalized.replace("T", " ");
}
