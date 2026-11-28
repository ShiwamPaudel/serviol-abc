"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  SERVICE_CENTER_DEPLOYED_STATUS,
  SERVICE_CENTER_REPAIRED_STATUS,
  SERVICE_CENTER_STATUS,
  SERVICE_CENTER_UNDER_REPAIR_STATUS,
  isOpenServiceCenterMovement,
} from "@/lib/service-center";
import { isEngineerActive } from "@/lib/engineers";
import { isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";
import { uniqueCompactId } from "@/lib/utils";
import type { ServiceCenterMovement, ServiceCenterTask } from "@/types/service";

export type ActionResult = { error?: string; message?: string };

function formValue(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function refresh(installationId?: string) {
  revalidatePath("/service-center");
  revalidatePath("/machines");
  revalidatePath("/attendance");
  if (installationId) revalidatePath(`/machines/${installationId}`);
}

export async function returnMachineToServiceCenter(formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.role)) return { error: "Admin access required" };
  const installationId = formValue(formData, "installationId");

  const [machines, customers, movements] = await Promise.all([
    dataService.machines(),
    dataService.customers(),
    dataService.serviceCenterMovements(),
  ]);
  const machine = machines.find((item) => item.MachineID === installationId || item.InstallationID === installationId);
  if (!machine?.InstallationID) return { error: "Machine not found" };

  const existingOpen = movements.find((movement) => movement.InstallationID === machine.InstallationID && isOpenServiceCenterMovement(movement));
  if (!existingOpen) {
    const customer = customers.find((item) => item.CustomerID === machine.CustomerID);
    const movement: ServiceCenterMovement = {
      MovementID: uniqueCompactId("SCM", movements.map((item) => item.MovementID)),
      InstallationID: machine.InstallationID,
      FromCustomerID: machine.CustomerID,
      FromCustomerName: customer?.NameOfCustomer || machine.NameOfCustomer || "",
      FromDepartment: machine.Department ?? "",
      ReceivedAt: new Date().toISOString(),
      ReceivedBy: session.user.name ?? session.user.email ?? "Admin",
      Status: SERVICE_CENTER_STATUS,
      ToCustomerID: "",
      ToCustomerName: "",
      ToDepartment: "",
      ClosedAt: "",
      Remarks: formValue(formData, "remarks").slice(0, 500),
      RepairedAt: "",
      RepairedBy: "",
      DeployedBy: "",
    };
    await dataService.createServiceCenterMovement(movement);
    await dataService.updateInstallation(machine.InstallationID, { Status: SERVICE_CENTER_STATUS });
  }

  refresh(machine.InstallationID);
  redirect("/service-center");
}

/** Admins assign a task to any engineer; engineers log tasks for themselves. */
export async function createServiceCenterTask(formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "Sign in again" };
  const userIsAdmin = isAdmin(session.user.role);
  const engineerId = userIsAdmin ? formValue(formData, "engineerId") : session.user.engineerId ?? "";
  if (!engineerId) return { error: userIsAdmin ? "Choose an engineer" : "Only engineers can log service center tasks" };

  const movementId = formValue(formData, "movementId");
  const title = formValue(formData, "title").slice(0, 160);
  if (!title) return { error: "Task title is required" };

  const [movements, tasks, engineers] = await Promise.all([
    dataService.serviceCenterMovements(),
    dataService.serviceCenterTasks(),
    dataService.engineers(),
  ]);
  const movement = movements.find((item) => item.MovementID === movementId);
  if (!movement || !isOpenServiceCenterMovement(movement)) return { error: "This machine is no longer in the service center" };
  const engineer = engineers.find((item) => item.EngineerID === engineerId);
  if (!engineer || !isEngineerActive(engineer)) return { error: "Choose an active engineer" };

  const task: ServiceCenterTask = {
    TaskID: uniqueCompactId("SCT", tasks.map((item) => item.TaskID)),
    MovementID: movement.MovementID,
    InstallationID: movement.InstallationID,
    EngineerID: engineer.EngineerID,
    EngineerName: engineer.EngineerName,
    Title: title,
    Remarks: formValue(formData, "remarks").slice(0, 1000),
    Status: "Open",
    AssignedBy: userIsAdmin ? session.user.name ?? "Admin" : "",
    CreatedAt: new Date().toISOString(),
    ClosedAt: "",
    ClosedRemarks: "",
  };
  await dataService.createServiceCenterTask(task);
  if (movement.Status === SERVICE_CENTER_STATUS) {
    await dataService.updateServiceCenterMovement(movement.MovementID, { Status: SERVICE_CENTER_UNDER_REPAIR_STATUS });
  }

  refresh(movement.InstallationID);
  return { message: userIsAdmin ? `Task assigned to ${engineer.EngineerName}` : "Task added" };
}

export async function closeServiceCenterTask(formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "Sign in again" };
  const taskId = formValue(formData, "taskId");

  const task = (await dataService.serviceCenterTasks()).find((item) => item.TaskID === taskId);
  if (!task) return { error: "Task not found" };
  if (!isAdmin(session.user.role) && (!session.user.engineerId || session.user.engineerId !== task.EngineerID)) {
    return { error: "Only the assigned engineer can close this task" };
  }
  if (task.Status !== "Closed") {
    await dataService.updateServiceCenterTask(task.TaskID, {
      Status: "Closed",
      ClosedAt: new Date().toISOString(),
      ClosedRemarks: formValue(formData, "closedRemarks").slice(0, 1000),
    });
  }

  refresh(task.InstallationID);
  return { message: "Task closed" };
}

export async function markServiceCenterRepaired(formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.role)) return { error: "Admin access required" };
  const movementId = formValue(formData, "movementId");

  const movement = (await dataService.serviceCenterMovements()).find((item) => item.MovementID === movementId);
  if (!movement || !isOpenServiceCenterMovement(movement)) return { error: "This machine is no longer in the service center" };
  if (movement.Status === SERVICE_CENTER_REPAIRED_STATUS) return { message: "Already marked repaired" };

  await dataService.updateServiceCenterMovement(movementId, {
    Status: SERVICE_CENTER_REPAIRED_STATUS,
    RepairedAt: new Date().toISOString(),
    RepairedBy: session.user.name ?? "Admin",
  });
  refresh(movement.InstallationID);
  return { message: "Marked repaired" };
}

export async function deployServiceCenterMachine(formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.role)) return { error: "Admin access required" };
  const movementId = formValue(formData, "movementId");
  const customerId = formValue(formData, "customerId");
  const department = formValue(formData, "department").slice(0, 120);
  if (!customerId) return { error: "Choose the institution to deploy to" };

  const [movements, customers, pmsSchedule] = await Promise.all([
    dataService.serviceCenterMovements(),
    dataService.customers(),
    dataService.pmsSchedule(),
  ]);
  const movement = movements.find((item) => item.MovementID === movementId);
  const customer = customers.find((item) => item.CustomerID === customerId);
  if (!movement || !isOpenServiceCenterMovement(movement)) return { error: "This machine is no longer in the service center" };
  if (movement.Status !== SERVICE_CENTER_REPAIRED_STATUS) return { error: "Mark the machine repaired before deployment" };
  if (!customer) return { error: "Institution not found" };

  await dataService.updateInstallation(movement.InstallationID, {
    CustomerID: customer.CustomerID,
    NameOfCustomer: customer.NameOfCustomer,
    Department: department,
    Status: "Operational",
  });
  await dataService.updateServiceCenterMovement(movement.MovementID, {
    Status: SERVICE_CENTER_DEPLOYED_STATUS,
    ToCustomerID: customer.CustomerID,
    ToCustomerName: customer.NameOfCustomer,
    ToDepartment: department,
    ClosedAt: new Date().toISOString(),
    DeployedBy: session.user.name ?? "Admin",
  });
  await Promise.all(
    pmsSchedule
      .filter((pms) => pms.MachineID === movement.InstallationID && pms.Status !== "Completed")
      .map((pms) => dataService.updatePMSSchedule(pms.PMSID, { CustomerID: customer.CustomerID })),
  );

  refresh(movement.InstallationID);
  revalidatePath("/planner");
  revalidatePath("/pms");
  return { message: `Deployed to ${customer.NameOfCustomer}` };
}
