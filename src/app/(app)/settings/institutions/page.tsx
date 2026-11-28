import Link from "next/link";
import { ManageList } from "@/components/settings-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { dataService } from "@/lib/turso/service";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Institutions · Settings" };

export default async function InstitutionsSettingsPage() {
  const { canEdit } = await settingsAccess();
  const customers = await dataService.customers();

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div>
          <CardTitle>Institutions</CardTitle>
          <CardDescription>Only institutions with no machines or tickets can be deleted.</CardDescription>
        </div>
        {canEdit ? (
          <Link href="/customers/new" className="shrink-0 text-sm text-fg-3 hover:text-fg">
            Add
          </Link>
        ) : null}
      </CardHeader>
      <CardContent>
        <ManageList
          noun="institution"
          deleteUrl="/api/customers"
          editHref="/customers/{id}/edit"
          canEdit={canEdit}
          items={customers.map((customer) => ({
            id: customer.CustomerID,
            title: customer.NameOfCustomer,
            meta: [customer.Phone, customer.Email].filter(Boolean).join(" · ") || "No contact details",
          }))}
        />
      </CardContent>
    </Card>
  );
}
