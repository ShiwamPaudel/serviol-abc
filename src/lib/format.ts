/** Splits a stored comma-separated email list. Safe to use in client components. */
export function splitEmailsClient(value?: string) {
  return String(value ?? "")
    .split(/[,;\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}
