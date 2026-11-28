import { ManageList } from "@/components/settings-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { dataService } from "@/lib/turso/service";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Installations · Settings" };

export default async function InstallationsSettingsPage() {
  const { canEdit } = await settingsAccess();
  const [customers, machines] = await Promise.all([dataService.customers(), dataService.machines()]);
  const customerNames = new Map(customers.map((customer) => [customer.CustomerID, customer.NameOfCustomer]));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Installations</CardTitle>
        <CardDescription>Deleting removes its PMS schedule and contracts. Machines with tickets or service center history are kept.</CardDescription>
      </CardHeader>
      <CardContent>
        <ManageList
          noun="installation"
          deleteUrl="/api/machines"
          canEdit={canEdit}
          items={machines.map((machine) => ({
            id: machine.MachineID,
            title: `${[machine.Brand, machine.Model].filter(Boolean).join(" ")} · S.N. ${machine.SerialNumber || "-"}`,
            meta: [customerNames.get(machine.CustomerID), machine.Department].filter(Boolean).join(" · "),
          }))}
        />
      </CardContent>
    </Card>
  );
}
