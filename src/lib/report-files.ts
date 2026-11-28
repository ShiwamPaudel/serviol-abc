/** Limits and allowed types for uploaded service reports. Shared by the upload form and the API. */
export const REPORT_UPLOAD_MAX_FILES = 8;
/** Vercel caps a request body at 4.5 MB, so all files together stay under 4 MB. */
export const REPORT_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;

export const reportFileTypes = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
} as const;

export type ReportFileType = keyof typeof reportFileTypes;

export function isReportFileType(value: string): value is ReportFileType {
  return value in reportFileTypes;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
