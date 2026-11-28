import "server-only";

import { cache } from "react";
import { machineCoverage } from "@/lib/coverage";
import { turso } from "@/lib/turso/client";
import type {
  AppUser,
  ContractRecord,
  CustomerVisitRule,
  Customer,
  DeviceModel,
  Engineer,
  EngineerLocationLog,
  Installation,
  LeaveRequest,
  Machine,
  NotificationRecord,
  PlannedVisit,
  PMSSchedule,
  PushSubscriptionRecord,
  ServiceCenterMovement,
  ServiceCenterTask,
  ServiceReport,
  ServiceReportFile,
  Followup,
  AppSetting,
  SmsLog,
  Ticket,
  TicketStatus,
  TicketLog,
  UserRole,
} from "@/types/service";

type TableName =
  | "customers"
  | "device_models"
  | "installations"
  | "contracts"
  | "tickets"
  | "engineers"
  | "engineer_location_logs"
  | "ticket_logs"
  | "pms_schedule"
  | "users"
  | "notifications"
  | "push_subscriptions"
  | "leave_requests"
  | "planned_visits"
  | "customer_visit_rules"
  | "service_center_movements"
  | "service_center_tasks"
  | "service_reports"
  | "followups"
  | "app_settings"
  | "sms_logs";

type DbRecord = Record<string, unknown>;

const columns = {
  customers: [
    "CustomerID",
    "NameOfCustomer",
    "Province",
    "District",
    "Address",
    "CustomerType",
    "HospitalName",
    "Department",
    "ContactPerson",
    "Phone",
    "Email",
    "Latitude",
    "Longitude",
    "Remarks",
  ],
  device_models: ["ModelID", "BrandName", "Model", "PMSFrequency", "ImageURL"],
  installations: [
    "InstallationID",
    "CustomerID",
    "NameOfCustomer",
    "Department",
    "ModelID",
    "Model",
    "BrandName",
    "SerialNumber",
    "InstallationDate",
    "WarrantyYears",
    "WarrantyExpiry",
    "Status",
    "Remarks",
    "ImageURL",
  ],
  contracts: [
    "ContractID",
    "InstallationID",
    "NameOfCustomer",
    "Model",
    "SerialNumber",
    "ContractStart",
    "ContractEnd",
    "RenewalYears",
    "Status",
    "Remarks",
    "ContractType",
  ],
  tickets: [
    "TicketID",
    "TicketDate",
    "Date",
    "CustomerID",
    "NameOfCustomer",
    "MachineID",
    "InstallationID",
    "Model",
    "TicketTitle",
    "ProblemDescription",
    "Description",
    "ServiceType",
    "Priority",
    "ContractType",
    "WarrantyStatus",
    "AssignedEngineer",
    "TicketAcceptedAt",
    "TicketAcceptedBy",
    "AssistedBy",
    "TicketStatus",
    "ResponseType",
    "OpenedBy",
    "EngineerRemarks",
    "Resolution",
    "VisitDate",
    "CompletionDate",
    "ClosureStatus",
    "Latitude",
    "Longitude",
    "LastUpdated",
    "PMSID",
    "PMSNumber",
  ],
  engineers: [
    "EngineerID",
    "EngineerName",
    "Phone",
    "Email",
    "Department",
    "Role",
    "ActiveStatus",
    "LiveLatitude",
    "LiveLongitude",
    "LastLocationUpdate",
  ],
  engineer_location_logs: [
    "LocationLogID",
    "EngineerID",
    "EngineerName",
    "Latitude",
    "Longitude",
    "Remarks",
    "CreatedAt",
  ],
  ticket_logs: [
    "LogID",
    "TicketID",
    "UpdatedBy",
    "UpdateDate",
    "Status",
    "Remarks",
    "AttachmentURL",
    "Latitude",
    "Longitude",
  ],
  pms_schedule: [
    "PMSID",
    "PMSNumber",
    "MachineID",
    "CustomerID",
    "DueDate",
    "AssignedEngineer",
    "Status",
    "CompletionDate",
    "Remarks",
    "TicketID",
  ],
  users: ["UserID", "Name", "Email", "PasswordHash", "Role", "EngineerID", "ActiveStatus"],
  notifications: [
    "NotificationID",
    "Type",
    "Recipient",
    "UserID",
    "EngineerID",
    "Role",
    "Subject",
    "Message",
    "URL",
    "Status",
    "CreatedAt",
    "SentAt",
    "ReadAt",
  ],
  push_subscriptions: [
    "SubscriptionID",
    "UserID",
    "EngineerID",
    "Role",
    "Endpoint",
    "P256DH",
    "AuthSecret",
    "UserAgent",
    "CreatedAt",
    "LastSeenAt",
  ],
  planned_visits: [
    "PlanID",
    "PlanType",
    "CustomerID",
    "MachineID",
    "PMSID",
    "TicketID",
    "AssignedEngineer",
    "VisitDate",
    "Status",
    "Remarks",
    "CreatedBy",
    "CreatedAt",
    "UpdatedAt",
  ],
  customer_visit_rules: [
    "RuleID",
    "CustomerID",
    "FrequencyDays",
    "AssignedEngineer",
    "StartDate",
    "LastGeneratedDate",
    "ActiveStatus",
    "Remarks",
    "CreatedAt",
    "UpdatedAt",
  ],
  service_center_movements: [
    "MovementID",
    "InstallationID",
    "FromCustomerID",
    "FromCustomerName",
    "FromDepartment",
    "ReceivedAt",
    "ReceivedBy",
    "Status",
    "ToCustomerID",
    "ToCustomerName",
    "ToDepartment",
    "ClosedAt",
    "Remarks",
    "RepairedAt",
    "RepairedBy",
    "DeployedBy",
  ],
  service_center_tasks: [
    "TaskID",
    "MovementID",
    "InstallationID",
    "EngineerID",
    "EngineerName",
    "Title",
    "Remarks",
    "Status",
    "AssignedBy",
    "CreatedAt",
    "ClosedAt",
    "ClosedRemarks",
  ],
  service_reports: [
    "ReportID",
    "ReportNo",
    "TicketID",
    "CustomerID",
    "InstallationID",
    "EngineerID",
    "EngineerName",
    "WorkDone",
    "PartsReplaced",
    "DeviceStatus",
    "CustomerName",
    "CustomerDesignation",
    "CustomerSignature",
    "Method",
    "EngineerSignature",
    "Details",
    "EmailTo",
    "EmailStatus",
    "EmailError",
    "EmailSentAt",
    "CreatedAt",
  ],
  followups: [
    "FollowupID",
    "TicketID",
    "CustomerID",
    "CustomerName",
    "ContactPerson",
    "Phone",
    "Device",
    "SerialNumber",
    "ServiceType",
    "EngineerName",
    "ClosedAt",
    "Status",
    "DoneBy",
    "DoneAt",
    "CreatedAt",
  ],
  app_settings: ["SettingKey", "Value", "UpdatedBy", "UpdatedAt"],
  sms_logs: ["SmsLogID", "Event", "Recipient", "Message", "Status", "Response", "CreatedAt"],
  leave_requests: [
    "LeaveRequestID",
    "EngineerID",
    "EngineerName",
    "RequestedByUserID",
    "LeaveDate",
    "Reason",
    "Status",
    "ReviewedBy",
    "ReviewReason",
    "CreatedAt",
    "ReviewedAt",
  ],
} satisfies Record<TableName, string[]>;

const idColumns = {
  customers: "CustomerID",
  device_models: "ModelID",
  installations: "InstallationID",
  contracts: "ContractID",
  tickets: "TicketID",
  engineers: "EngineerID",
  engineer_location_logs: "LocationLogID",
  ticket_logs: "LogID",
  pms_schedule: "PMSID",
  users: "UserID",
  notifications: "NotificationID",
  push_subscriptions: "SubscriptionID",
  leave_requests: "LeaveRequestID",
  planned_visits: "PlanID",
  customer_visit_rules: "RuleID",
  service_center_movements: "MovementID",
  service_center_tasks: "TaskID",
  service_reports: "ReportID",
  followups: "FollowupID",
  app_settings: "SettingKey",
  sms_logs: "SmsLogID",
} satisfies Record<TableName, string>;

// Reads are memoised per request only. A cross-request cache cannot be trusted here: Next bundles
// route handlers and pages separately, so a write through an API route would leave the page bundle
// serving the old rows. React's cache() is request-scoped inside Server Components and a no-op
// elsewhere, so route handlers and server actions always read fresh data.
const requestCache = cache(() => new Map<string, Promise<unknown>>());

const nonCachedTables = new Set<TableName>(["users", "push_subscriptions", "service_reports"]);

function cloneRecord<T>(value: T) {
  if (!value || typeof value !== "object") return value;
  return { ...(value as Record<string, unknown>) } as T;
}

function cloneValue<T>(value: T) {
  if (Array.isArray(value)) return value.map((row) => cloneRecord(row)) as T;
  return cloneRecord(value);
}

function cacheKey(sql: string, args: unknown[] = []) {
  return JSON.stringify([sql, args]);
}

function clearReadCache() {
  requestCache().clear();
}

async function readCached<T>(key: string, cacheable: boolean, load: () => Promise<T>) {
  if (!cacheable) return load();
  const store = requestCache();
  let pending = store.get(key) as Promise<T> | undefined;
  if (!pending) {
    pending = load();
    store.set(key, pending);
    pending.catch(() => store.delete(key));
  }
  return cloneValue(await pending);
}

function quote(identifier: string) {
  return `"${identifier.replaceAll('"', '""')}"`;
}

function tableColumns(table: TableName) {
  return columns[table];
}

function tableColumn(table: TableName, column: string) {
  if (!tableColumns(table).includes(column)) {
    throw new Error(`Invalid column ${column} for ${table}`);
  }
  return column;
}

function rowToRecord(table: TableName, row: DbRecord) {
  return tableColumns(table).reduce<DbRecord>((record, column) => {
    record[column] = row[column] == null ? "" : String(row[column]);
    return record;
  }, {});
}

async function readTable<T>(table: TableName, orderBy?: string) {
  const orderColumn = orderBy ? tableColumn(table, orderBy) : "";
  const sql = `SELECT ${tableColumns(table).map(quote).join(", ")} FROM ${table}${
    orderColumn ? ` ORDER BY ${quote(orderColumn)}` : ""
  }`;
  const key = cacheKey(sql);
  return readCached(key, !nonCachedTables.has(table), async () => {
    const result = await turso.execute(sql);
    return result.rows.map((row) => rowToRecord(table, row as DbRecord)) as T[];
  });
}

async function readById<T>(table: TableName, id: string) {
  const idColumn = idColumns[table];
  const sql = `SELECT ${tableColumns(table).map(quote).join(", ")} FROM ${table} WHERE ${quote(idColumn)} = ? LIMIT 1`;
  const args = [id];
  const key = cacheKey(sql, args);
  return readCached(key, !nonCachedTables.has(table), async () => {
    const result = await turso.execute({
      sql,
      args,
    });
    const row = result.rows[0];
    return row ? (rowToRecord(table, row as DbRecord) as T) : undefined;
  });
}

async function readWhere<T>(table: TableName, column: string, value: string, orderBy?: string) {
  const whereColumn = tableColumn(table, column);
  const orderColumn = orderBy ? tableColumn(table, orderBy) : "";
  const sql = `SELECT ${tableColumns(table).map(quote).join(", ")} FROM ${table} WHERE ${quote(whereColumn)} = ?${
    orderColumn ? ` ORDER BY ${quote(orderColumn)}` : ""
  }`;
  const args = [value];
  const key = cacheKey(sql, args);
  return readCached(key, !nonCachedTables.has(table), async () => {
    const result = await turso.execute({ sql, args });
    return result.rows.map((row) => rowToRecord(table, row as DbRecord)) as T[];
  });
}

async function readNotificationsForUser(
  user: { id?: string; email?: string | null; engineerId?: string; role?: UserRole },
  limit = 50,
) {
  const conditions: string[] = [];
  const args: string[] = [];

  if (user.role === "Admin") {
    conditions.push(`${quote("Role")} = ?`);
    args.push("Admin");
  }
  if (user.id) {
    conditions.push(`${quote("UserID")} = ?`);
    args.push(user.id);
  }
  if (user.engineerId) {
    conditions.push(`${quote("EngineerID")} = ?`);
    args.push(user.engineerId);
  }
  if (user.email) {
    conditions.push(`${quote("Recipient")} = ?`);
    args.push(user.email);
  }
  if (!conditions.length) return [];

  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const sql = `SELECT ${tableColumns("notifications").map(quote).join(", ")} FROM notifications WHERE (${conditions.join(
    " OR ",
  )}) ORDER BY ${quote("CreatedAt")} DESC LIMIT ${safeLimit}`;
  const key = cacheKey(sql, args);
  return readCached(key, true, async () => {
    const result = await turso.execute({ sql, args });
    return result.rows.map((row) => rowToRecord("notifications", row as DbRecord)) as NotificationRecord[];
  });
}

async function insertRecord<T>(table: TableName, record: DbRecord) {
  const allowedColumns = tableColumns(table);
  const values = allowedColumns.map((column) => record[column] ?? "");

  await turso.execute({
    sql: `INSERT INTO ${table} (${allowedColumns.map(quote).join(", ")}) VALUES (${allowedColumns
      .map(() => "?")
      .join(", ")})`,
    args: values as string[],
  });

  clearReadCache();
  return record as T;
}

async function updateRecord<T>(table: TableName, id: string, patch: DbRecord) {
  const idColumn = idColumns[table];
  const allowed = new Set(tableColumns(table));
  const entries = Object.entries(patch).filter(([key]) => allowed.has(key) && key !== idColumn);

  if (entries.length) {
    await turso.execute({
      sql: `UPDATE ${table} SET ${entries.map(([key]) => `${quote(key)} = ?`).join(", ")} WHERE ${quote(idColumn)} = ?`,
      args: [...entries.map(([, value]) => value ?? ""), id] as string[],
    });
    clearReadCache();
  }

  const nextRecord = await readById<T>(table, id);
  if (!nextRecord) throw new Error(`${table} row ${id} not found`);
  return nextRecord;
}

async function deleteRecord(table: TableName, id: string) {
  const idColumn = idColumns[table];
  await turso.execute({
    sql: `DELETE FROM ${table} WHERE ${quote(idColumn)} = ?`,
    args: [id],
  });
  clearReadCache();
}

function normalizeCustomer(record: Customer) {
  return {
    ...record,
    HospitalName: record.NameOfCustomer || record.HospitalName || "",
    Department: record.Department ?? "",
    ContactPerson: record.ContactPerson ?? "",
    Phone: record.Phone ?? "",
    Email: record.Email ?? "",
    Latitude: record.Latitude ?? "",
    Longitude: record.Longitude ?? "",
    Remarks: record.Remarks ?? "",
  };
}

function normalizeEngineer(record: Engineer) {
  return {
    ...record,
    EngineerName: record.EngineerName || record["Engineer Name"] || "",
    Department: record.Department ?? "",
    Role: record.Role ?? "",
    LiveLatitude: record.LiveLatitude ?? "",
    LiveLongitude: record.LiveLongitude ?? "",
    LastLocationUpdate: record.LastLocationUpdate ?? "",
  };
}

function installationToMachine(record: Installation, model?: DeviceModel, contracts: ContractRecord[] = []) {
  const coverage = machineCoverage(record.WarrantyExpiry, contracts);

  return {
    MachineID: record.InstallationID,
    InstallationID: record.InstallationID,
    CustomerID: record.CustomerID,
    NameOfCustomer: record.NameOfCustomer,
    Department: record.Department,
    DeviceName: model?.Model || record.Model,
    Brand: record.BrandName || model?.BrandName || "",
    BrandName: record.BrandName || model?.BrandName || "",
    ModelID: record.ModelID,
    Model: record.Model || model?.Model || "",
    SerialNumber: record.SerialNumber,
    InstallationDate: record.InstallationDate,
    WarrantyYears: record.WarrantyYears,
    WarrantyExpiry: record.WarrantyExpiry,
    ContractType: coverage.contractType,
    ContractStart: coverage.startDate || record.InstallationDate,
    ContractEnd: coverage.endDate || record.WarrantyExpiry,
    PMSFrequency: model?.PMSFrequency || "",
    PMSIntervalDays: model?.PMSFrequency || "",
    LastPMS: "",
    NextPMS: "",
    Status: record.Status,
    Remarks: record.Remarks,
    ImageURL: record.ImageURL || model?.ImageURL || "",
  } as Machine;
}

function normalizeTicket(record: Ticket) {
  const rawStatus = String(record.TicketStatus);
  const status: TicketStatus = rawStatus === "Closed" || rawStatus === "Resolved" ? "Closed" : "Pending";
  return {
    ...record,
    TicketStatus: status,
    TicketDate: record.TicketDate || record.Date || "",
    Date: record.Date || record.TicketDate || "",
    CustomerID: record.CustomerID ?? "",
    MachineID: record.MachineID || record.InstallationID || "",
    InstallationID: record.InstallationID || record.MachineID || "",
    TicketTitle: record.TicketTitle ?? "",
    ProblemDescription: record.ProblemDescription || record.Description || "",
    Description: record.Description || record.ProblemDescription || "",
  } as Ticket;
}

export const dataService = {
  isConfigured() {
    return Boolean(process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN);
  },
  async customers() {
    const rows = await readTable<Customer>("customers", "NameOfCustomer");
    return rows.map((row) => normalizeCustomer(row));
  },
  async deviceModels() {
    return readTable<DeviceModel>("device_models", "BrandName");
  },
  async installations() {
    return readTable<Installation>("installations", "InstallationDate");
  },
  async amcContracts() {
    const contracts = await this.contracts();
    return contracts.filter((contract) => contract.ContractType === "AMC");
  },
  async cmcContracts() {
    const contracts = await this.contracts();
    return contracts.filter((contract) => contract.ContractType === "CMC");
  },
  async rrcContracts() {
    const contracts = await this.contracts();
    return contracts.filter((contract) => contract.ContractType === "RRC");
  },
  async contracts() {
    return readTable<ContractRecord>("contracts", "ContractEnd");
  },
  async machines() {
    const [installations, models, contracts] = await Promise.all([this.installations(), this.deviceModels(), this.contracts()]);
    const contractsByInstallation = contracts.reduce<Map<string, ContractRecord[]>>((grouped, contract) => {
      const group = grouped.get(contract.InstallationID) ?? [];
      group.push(contract);
      grouped.set(contract.InstallationID, group);
      return grouped;
    }, new Map());

    const modelById = new Map(models.map((model) => [model.ModelID, model]));
    const modelByName = new Map(models.map((model) => [model.Model, model]));

    return installations.map((installation) =>
      installationToMachine(
        installation,
        modelById.get(installation.ModelID) ?? modelByName.get(installation.Model),
        contractsByInstallation.get(installation.InstallationID) ?? [],
      ),
    );
  },
  async tickets() {
    const rows = await readTable<Ticket>("tickets", "LastUpdated");
    return rows.map((row) => normalizeTicket(row));
  },
  async ticket(ticketId: string) {
    const row = await readById<Ticket>("tickets", ticketId);
    return row ? normalizeTicket(row) : undefined;
  },
  async engineers() {
    const rows = await readTable<Engineer>("engineers", "EngineerName");
    return rows.map((row) => normalizeEngineer(row));
  },
  async engineerLocationLogs() {
    return readTable<EngineerLocationLog>("engineer_location_logs", "CreatedAt");
  },
  async ticketLogs() {
    return readTable<TicketLog>("ticket_logs", "UpdateDate");
  },
  async ticketLogsForTicket(ticketId: string) {
    return readWhere<TicketLog>("ticket_logs", "TicketID", ticketId, "UpdateDate");
  },
  async pmsSchedule() {
    return readTable<PMSSchedule>("pms_schedule", "DueDate");
  },
  async users() {
    return readTable<AppUser>("users", "Email");
  },
  async notifications() {
    return readTable<NotificationRecord>("notifications", "CreatedAt");
  },
  async notificationsForUser(user: { id?: string; email?: string | null; engineerId?: string; role?: UserRole }, limit = 50) {
    return readNotificationsForUser(user, limit);
  },
  async notification(notificationId: string) {
    return readById<NotificationRecord>("notifications", notificationId);
  },
  async updateNotification(notificationId: string, patch: Partial<NotificationRecord>) {
    return updateRecord<NotificationRecord>("notifications", notificationId, patch);
  },
  async leaveRequests() {
    return readTable<LeaveRequest>("leave_requests", "CreatedAt");
  },
  async leaveRequest(leaveRequestId: string) {
    return readById<LeaveRequest>("leave_requests", leaveRequestId);
  },
  async createLeaveRequest(request: LeaveRequest) {
    return insertRecord<LeaveRequest>("leave_requests", request);
  },
  async updateLeaveRequest(leaveRequestId: string, patch: Partial<LeaveRequest>) {
    return updateRecord<LeaveRequest>("leave_requests", leaveRequestId, patch);
  },
  async pushSubscriptions() {
    return readTable<PushSubscriptionRecord>("push_subscriptions", "LastSeenAt");
  },
  async plannedVisits() {
    return readTable<PlannedVisit>("planned_visits", "VisitDate");
  },
  async plannedVisit(planId: string) {
    return readById<PlannedVisit>("planned_visits", planId);
  },
  async createPlannedVisit(plan: PlannedVisit) {
    return insertRecord<PlannedVisit>("planned_visits", plan);
  },
  async updatePlannedVisit(planId: string, patch: Partial<PlannedVisit>) {
    return updateRecord<PlannedVisit>("planned_visits", planId, patch);
  },
  async customerVisitRules() {
    return readTable<CustomerVisitRule>("customer_visit_rules", "StartDate");
  },
  async serviceCenterMovements() {
    return readTable<ServiceCenterMovement>("service_center_movements", "ReceivedAt");
  },
  async serviceCenterTasks() {
    return readTable<ServiceCenterTask>("service_center_tasks", "CreatedAt");
  },
  async customerVisitRule(ruleId: string) {
    return readById<CustomerVisitRule>("customer_visit_rules", ruleId);
  },
  async createCustomerVisitRule(rule: CustomerVisitRule) {
    return insertRecord<CustomerVisitRule>("customer_visit_rules", rule);
  },
  async updateCustomerVisitRule(ruleId: string, patch: Partial<CustomerVisitRule>) {
    return updateRecord<CustomerVisitRule>("customer_visit_rules", ruleId, patch);
  },
  async deleteCustomerVisitRule(ruleId: string) {
    await deleteRecord("customer_visit_rules", ruleId);
  },
  async createServiceCenterMovement(movement: ServiceCenterMovement) {
    return insertRecord<ServiceCenterMovement>("service_center_movements", movement);
  },
  async updateServiceCenterMovement(movementId: string, patch: Partial<ServiceCenterMovement>) {
    return updateRecord<ServiceCenterMovement>("service_center_movements", movementId, patch);
  },
  async createServiceCenterTask(task: ServiceCenterTask) {
    return insertRecord<ServiceCenterTask>("service_center_tasks", task);
  },
  async updateServiceCenterTask(taskId: string, patch: Partial<ServiceCenterTask>) {
    return updateRecord<ServiceCenterTask>("service_center_tasks", taskId, patch);
  },
  async pushSubscriptionsForUser(userId: string) {
    return readWhere<PushSubscriptionRecord>("push_subscriptions", "UserID", userId, "LastSeenAt");
  },
  async pushSubscriptionsForEngineer(engineerId: string) {
    return readWhere<PushSubscriptionRecord>("push_subscriptions", "EngineerID", engineerId, "LastSeenAt");
  },
  async pushSubscriptionsForRole(role: string) {
    return readWhere<PushSubscriptionRecord>("push_subscriptions", "Role", role, "LastSeenAt");
  },
  async createTicket(ticket: Ticket) {
    return insertRecord<Ticket>("tickets", ticket);
  },
  async createCustomer(customer: Customer) {
    return insertRecord<Customer>("customers", customer);
  },
  async createDeviceModel(model: DeviceModel) {
    return insertRecord<DeviceModel>("device_models", model);
  },
  async createEngineer(engineer: Engineer) {
    return insertRecord<Engineer>("engineers", engineer);
  },
  async createUser(user: AppUser) {
    return insertRecord<AppUser>("users", user);
  },
  async updateUser(userId: string, patch: Partial<AppUser>) {
    return updateRecord<AppUser>("users", userId, patch);
  },
  async createInstallation(installation: Installation) {
    return insertRecord<Installation>("installations", installation);
  },
  async updateInstallation(installationId: string, patch: Partial<Installation>) {
    return updateRecord<Installation>("installations", installationId, patch);
  },
  async createContract(contract: ContractRecord) {
    return insertRecord<ContractRecord>("contracts", contract);
  },
  async createMachine(machine: Machine) {
    const installation: Installation = {
      InstallationID: machine.InstallationID || machine.MachineID,
      CustomerID: machine.CustomerID,
      NameOfCustomer: machine.NameOfCustomer ?? "",
      Department: machine.Department ?? "",
      ModelID: machine.ModelID ?? "",
      Model: machine.Model,
      BrandName: machine.Brand,
      SerialNumber: machine.SerialNumber,
      InstallationDate: machine.InstallationDate,
      WarrantyYears: machine.WarrantyYears ?? "",
      WarrantyExpiry: machine.WarrantyExpiry,
      Status: machine.Status,
      Remarks: machine.Remarks,
      ImageURL: machine.ImageURL ?? "",
    };
    await insertRecord<Installation>("installations", installation);
    return machine;
  },
  async createPMSSchedule(pms: PMSSchedule) {
    return insertRecord<PMSSchedule>("pms_schedule", pms);
  },
  async updatePMSSchedule(pmsId: string, patch: Partial<PMSSchedule>) {
    return updateRecord<PMSSchedule>("pms_schedule", pmsId, patch);
  },
  async updateTicket(ticketId: string, patch: Partial<Ticket>) {
    return updateRecord<Ticket>("tickets", ticketId, {
      ...patch,
      LastUpdated: new Date().toISOString(),
    });
  },
  async deleteTicket(ticketId: string) {
    await turso.execute({
      sql: `UPDATE pms_schedule SET ${quote("TicketID")} = ?, ${quote("Status")} = ? WHERE ${quote("TicketID")} = ?`,
      args: ["", "Scheduled", ticketId],
    });
    await turso.execute({
      sql: `DELETE FROM ticket_logs WHERE ${quote("TicketID")} = ?`,
      args: [ticketId],
    });
    await turso.execute({
      sql: `DELETE FROM service_report_file_chunks WHERE ${quote("FileID")} IN (SELECT ${quote("FileID")} FROM service_report_files WHERE ${quote("TicketID")} = ?)`,
      args: [ticketId],
    });
    await turso.execute({ sql: `DELETE FROM service_report_files WHERE ${quote("TicketID")} = ?`, args: [ticketId] });
    await turso.execute({ sql: `DELETE FROM service_reports WHERE ${quote("TicketID")} = ?`, args: [ticketId] });
    await turso.execute({ sql: `DELETE FROM followups WHERE ${quote("TicketID")} = ?`, args: [ticketId] });
    await deleteRecord("tickets", ticketId);
  },
  async createTicketLog(log: TicketLog) {
    return insertRecord<TicketLog>("ticket_logs", log);
  },
  async updateEngineer(engineerId: string, patch: Partial<Engineer>) {
    return updateRecord<Engineer>("engineers", engineerId, patch);
  },
  async updateEngineerLocation(engineerId: string, latitude: string, longitude: string) {
    return updateRecord<Engineer>("engineers", engineerId, {
      LiveLatitude: latitude,
      LiveLongitude: longitude,
      LastLocationUpdate: new Date().toISOString(),
    });
  },
  async createEngineerLocationLog(log: EngineerLocationLog) {
    return insertRecord<EngineerLocationLog>("engineer_location_logs", log);
  },
  async createNotification(notification: NotificationRecord) {
    return insertRecord<NotificationRecord>("notifications", notification);
  },
  async upsertPushSubscription(subscription: PushSubscriptionRecord) {
    const existing = await turso.execute({
      sql: `SELECT ${quote("SubscriptionID")} FROM push_subscriptions WHERE ${quote("Endpoint")} = ? LIMIT 1`,
      args: [subscription.Endpoint],
    });
    const existingId = existing.rows[0]?.SubscriptionID ? String(existing.rows[0].SubscriptionID) : "";

    if (existingId) {
      return updateRecord<PushSubscriptionRecord>("push_subscriptions", existingId, {
        UserID: subscription.UserID,
        EngineerID: subscription.EngineerID,
        Role: subscription.Role,
        P256DH: subscription.P256DH,
        AuthSecret: subscription.AuthSecret,
        UserAgent: subscription.UserAgent,
        LastSeenAt: subscription.LastSeenAt,
      });
    }

    return insertRecord<PushSubscriptionRecord>("push_subscriptions", subscription);
  },
  async deletePushSubscription(endpoint: string) {
    await turso.execute({
      sql: `DELETE FROM push_subscriptions WHERE ${quote("Endpoint")} = ?`,
      args: [endpoint],
    });
  },
  async user(userId: string) {
    return readById<AppUser>("users", userId);
  },
  async updateCustomer(customerId: string, patch: Partial<Customer>) {
    const customer = await updateRecord<Customer>("customers", customerId, patch);
    if (patch.NameOfCustomer) {
      // Machines, contracts, tickets and follow-ups keep a copy of the name; keep them in step.
      const name = patch.NameOfCustomer;
      await turso.execute({
        sql: `UPDATE installations SET ${quote("NameOfCustomer")} = ? WHERE ${quote("CustomerID")} = ?`,
        args: [name, customerId],
      });
      await turso.execute({
        sql: `UPDATE tickets SET ${quote("NameOfCustomer")} = ? WHERE ${quote("CustomerID")} = ?`,
        args: [name, customerId],
      });
      await turso.execute({
        sql: `UPDATE contracts SET ${quote("NameOfCustomer")} = ? WHERE ${quote("InstallationID")} IN (SELECT ${quote("InstallationID")} FROM installations WHERE ${quote("CustomerID")} = ?)`,
        args: [name, customerId],
      });
      await turso.execute({
        sql: `UPDATE followups SET ${quote("CustomerName")} = ? WHERE ${quote("CustomerID")} = ?`,
        args: [name, customerId],
      });
      clearReadCache();
    }
    return normalizeCustomer(customer);
  },
  async deleteCustomer(customerId: string) {
    await deleteRecord("customers", customerId);
  },
  async deleteDeviceModel(modelId: string) {
    await deleteRecord("device_models", modelId);
  },
  async deleteInstallation(installationId: string) {
    await turso.execute({ sql: `DELETE FROM pms_schedule WHERE ${quote("MachineID")} = ?`, args: [installationId] });
    await turso.execute({ sql: `DELETE FROM contracts WHERE ${quote("InstallationID")} = ?`, args: [installationId] });
    await deleteRecord("installations", installationId);
  },
  async serviceReportForTicket(ticketId: string) {
    const rows = await readWhere<ServiceReport>("service_reports", "TicketID", ticketId, "CreatedAt");
    return rows.at(-1);
  },
  /**
   * Saves the report with the next report number. The counter lives in app_settings ("report.lastNo") and only goes
   * up, so a number is never reused even if a report is deleted. A unique index on ReportNo backs it up.
   */
  async createServiceReport(report: ServiceReport) {
    const now = new Date().toISOString();
    await turso.execute({
      sql: `INSERT OR IGNORE INTO app_settings (${quote("SettingKey")}, ${quote("Value")}, ${quote("UpdatedBy")}, ${quote("UpdatedAt")})
            SELECT 'report.lastNo', CAST(COALESCE(MAX(CAST(${quote("ReportNo")} AS INTEGER)), 0) AS TEXT), 'system', ? FROM service_reports WHERE ${quote("ReportNo")} <> ''`,
      args: [now],
    });
    for (let attempt = 0; ; attempt++) {
      const result = await turso.execute({
        sql: `UPDATE app_settings SET ${quote("Value")} = CAST(CAST(${quote("Value")} AS INTEGER) + 1 AS TEXT), ${quote("UpdatedAt")} = ?
              WHERE ${quote("SettingKey")} = 'report.lastNo' RETURNING ${quote("Value")}`,
        args: [now],
      });
      report.ReportNo = String(result.rows[0]?.Value ?? "");
      if (!report.ReportNo) throw new Error("Could not assign a report number");
      try {
        return await insertRecord<ServiceReport>("service_reports", report);
      } catch (error) {
        const clash = error instanceof Error && /UNIQUE/i.test(error.message) && /ReportNo/i.test(error.message);
        if (!clash || attempt >= 4) throw error;
      }
    }
  },
  async updateServiceReport(reportId: string, patch: Partial<ServiceReport>) {
    return updateRecord<ServiceReport>("service_reports", reportId, patch);
  },
  /** Stores an uploaded report file. Content is kept as base64 in 256 KB chunks so no single statement gets large. */
  async createReportFile(file: Omit<ServiceReportFile, "ChunkCount">, content: Buffer) {
    const base64 = content.toString("base64");
    const chunkSize = 256 * 1024;
    const count = Math.max(1, Math.ceil(base64.length / chunkSize));
    for (let index = 0; index < count; index++) {
      const chunkIndex = String(index).padStart(4, "0");
      await turso.execute({
        sql: `INSERT INTO service_report_file_chunks (${quote("ChunkID")}, ${quote("FileID")}, ${quote("ChunkIndex")}, ${quote("Data")}) VALUES (?, ?, ?, ?)`,
        args: [`${file.FileID}:${chunkIndex}`, file.FileID, chunkIndex, base64.slice(index * chunkSize, (index + 1) * chunkSize)],
      });
    }
    const record: ServiceReportFile = { ...file, ChunkCount: String(count) };
    const keys = Object.keys(record) as (keyof ServiceReportFile)[];
    await turso.execute({
      sql: `INSERT INTO service_report_files (${keys.map(quote).join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`,
      args: keys.map((key) => record[key]),
    });
    return record;
  },
  /** File details (no content) for a ticket's uploaded report, oldest first. */
  async reportFiles(ticketId: string): Promise<ServiceReportFile[]> {
    const result = await turso.execute({
      sql: `SELECT * FROM service_report_files WHERE ${quote("TicketID")} = ? ORDER BY ${quote("CreatedAt")}, length(${quote("FileName")}), ${quote("FileName")}`,
      args: [ticketId],
    });
    return result.rows.map((row) => ({
      FileID: String(row.FileID ?? ""),
      ReportID: String(row.ReportID ?? ""),
      TicketID: String(row.TicketID ?? ""),
      FileName: String(row.FileName ?? ""),
      MimeType: String(row.MimeType ?? ""),
      Size: String(row.Size ?? ""),
      ChunkCount: String(row.ChunkCount ?? ""),
      CreatedAt: String(row.CreatedAt ?? ""),
    }));
  },
  /** Reassembles a file's content. Returns null when a chunk is missing. */
  async reportFileContent(file: ServiceReportFile) {
    const result = await turso.execute({
      sql: `SELECT ${quote("Data")} FROM service_report_file_chunks WHERE ${quote("FileID")} = ? ORDER BY ${quote("ChunkIndex")}`,
      args: [file.FileID],
    });
    if (result.rows.length !== Number(file.ChunkCount)) return null;
    return Buffer.from(result.rows.map((row) => String(row.Data ?? "")).join(""), "base64");
  },
  async followups() {
    return readTable<Followup>("followups", "ClosedAt");
  },
  async followup(followupId: string) {
    return readById<Followup>("followups", followupId);
  },
  async followupForTicket(ticketId: string) {
    const rows = await readWhere<Followup>("followups", "TicketID", ticketId);
    return rows[0];
  },
  async createFollowup(followup: Followup) {
    return insertRecord<Followup>("followups", followup);
  },
  async updateFollowup(followupId: string, patch: Partial<Followup>) {
    return updateRecord<Followup>("followups", followupId, patch);
  },
  async settings() {
    const rows = await readTable<AppSetting>("app_settings");
    return new Map(rows.map((row) => [row.SettingKey, row.Value]));
  },
  async saveSetting(key: string, value: string, updatedBy: string) {
    await turso.execute({
      sql: `INSERT INTO app_settings (${quote("SettingKey")}, ${quote("Value")}, ${quote("UpdatedBy")}, ${quote("UpdatedAt")})
        VALUES (?, ?, ?, ?)
        ON CONFLICT(${quote("SettingKey")}) DO UPDATE SET ${quote("Value")} = excluded.${quote("Value")}, ${quote("UpdatedBy")} = excluded.${quote("UpdatedBy")}, ${quote("UpdatedAt")} = excluded.${quote("UpdatedAt")}`,
      args: [key, value, updatedBy, new Date().toISOString()],
    });
    clearReadCache();
  },
  async recentSmsLogs(limit = 10) {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    const result = await turso.execute(
      `SELECT ${tableColumns("sms_logs").map(quote).join(", ")} FROM sms_logs ORDER BY ${quote("CreatedAt")} DESC LIMIT ${safeLimit}`,
    );
    return result.rows.map((row) => rowToRecord("sms_logs", row as DbRecord)) as SmsLog[];
  },
  async createSmsLog(log: SmsLog) {
    return insertRecord<SmsLog>("sms_logs", log);
  },
};
