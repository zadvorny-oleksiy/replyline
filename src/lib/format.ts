const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

/** Short date-time in UTC (the dashboard shows times in UTC, labelled as such). */
export function formatDateTime(iso: string) {
  return `${dateTime.format(new Date(iso))} UTC`;
}

export function formatNumber(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}
