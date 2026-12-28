const dateFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
export const day = (d: string) => dateFormatter.format(new Date(d));
export const shortDate = (d: string) => day(d).slice(5).replace("-", "/");
export const time = (d: string) => timeFormatter.format(new Date(d));
