/**
 * The structured part of a digital service report (pre-service checks, critical care, parts and charges...).
 * Stored as JSON in service_reports.Details. Shared by the form, the API and the PDF.
 */

export const accessoryOptions = ["Complete", "Incomplete"] as const;
export const powerSupplyOptions = ["UPS", "Stabilizer", "Direct"] as const;
export const yesNoOptions = ["Yes", "No"] as const;
export const passFailOptions = ["Pass", "Fail"] as const;

export type ReportPart = { name: string; challanNo: string; cost: string };

export type ServiceReportDetails = {
  softwareVersion: string;
  workingHours: string;
  accessories: "" | (typeof accessoryOptions)[number];
  powerSupply: "" | (typeof powerSupplyOptions)[number];
  earthing: "" | (typeof yesNoOptions)[number];
  earthingVoltage: string;
  criticalCare: boolean;
  deviceCheck: "" | (typeof passFailOptions)[number];
  leakage: string;
  calibration: "" | (typeof passFailOptions)[number];
  runtime: string;
  physicalCondition: string;
  observation: string;
  conditionOther: string;
  parts: ReportPart[];
  serviceCharge: string;
  customerRemarks: string;
  customerPhone: string;
};

export const REPORT_MAX_PARTS = 10;

export function emptyReportDetails(): ServiceReportDetails {
  return {
    softwareVersion: "",
    workingHours: "",
    accessories: "",
    powerSupply: "",
    earthing: "",
    earthingVoltage: "",
    criticalCare: false,
    deviceCheck: "",
    leakage: "",
    calibration: "",
    runtime: "",
    physicalCondition: "",
    observation: "",
    conditionOther: "",
    parts: [],
    serviceCharge: "",
    customerRemarks: "",
    customerPhone: "",
  };
}

const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);
const oneOf = <T extends string>(value: unknown, options: readonly T[]): T | "" => (options.includes(value as T) ? (value as T) : "");

/** A money amount as typed: digits with up to two decimals, or blank. Anything else becomes blank. */
export function cleanAmount(value: unknown) {
  const raw = String(value ?? "").replace(/,/g, "").trim();
  if (!raw) return "";
  const amount = Number(raw);
  return Number.isFinite(amount) && amount >= 0 && amount < 100_000_000 ? String(Math.round(amount * 100) / 100) : "";
}

/** Cleans untrusted input (the API body, or JSON read back from the database) into a valid details object. */
export function sanitizeReportDetails(input: unknown): ServiceReportDetails {
  const value = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const parts = Array.isArray(value.parts) ? value.parts : [];
  return {
    softwareVersion: text(value.softwareVersion, 60),
    workingHours: text(value.workingHours, 60),
    accessories: oneOf(value.accessories, accessoryOptions),
    powerSupply: oneOf(value.powerSupply, powerSupplyOptions),
    earthing: oneOf(value.earthing, yesNoOptions),
    earthingVoltage: text(value.earthingVoltage, 20),
    criticalCare: value.criticalCare === true,
    deviceCheck: oneOf(value.deviceCheck, passFailOptions),
    leakage: text(value.leakage, 30),
    calibration: oneOf(value.calibration, passFailOptions),
    runtime: text(value.runtime, 40),
    physicalCondition: text(value.physicalCondition, 1000),
    observation: text(value.observation, 2000),
    conditionOther: text(value.conditionOther, 200),
    parts: parts
      .slice(0, REPORT_MAX_PARTS)
      .map((part) => {
        const row = (part && typeof part === "object" ? part : {}) as Record<string, unknown>;
        return { name: text(row.name, 160), challanNo: text(row.challanNo, 60), cost: cleanAmount(row.cost) };
      })
      .filter((part) => part.name),
    serviceCharge: cleanAmount(value.serviceCharge),
    customerRemarks: text(value.customerRemarks, 1000),
    customerPhone: text(value.customerPhone, 40),
  };
}

export function parseReportDetails(json: string | undefined): ServiceReportDetails {
  if (!json) return emptyReportDetails();
  try {
    return sanitizeReportDetails(JSON.parse(json));
  } catch {
    return emptyReportDetails();
  }
}

export function reportTotals(details: ServiceReportDetails) {
  const parts = details.parts.reduce((sum, part) => sum + (Number(part.cost) || 0), 0);
  const service = Number(details.serviceCharge) || 0;
  return { parts, service, total: parts + service };
}

export function formatAmount(value: number) {
  return new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

/** "00012". Falls back to the internal ID for reports saved before numbering existed. */
export function formatReportNo(reportNo: string | undefined, fallback = "") {
  const number = Number(reportNo);
  return Number.isInteger(number) && number > 0 ? String(number).padStart(5, "0") : fallback;
}
