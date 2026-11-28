import Link from "next/link";
import { ManageList } from "@/components/settings-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { dataService } from "@/lib/turso/service";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Device models · Settings" };

export default async function ModelsSettingsPage() {
  const { canEdit } = await settingsAccess();
  const [models, machines] = await Promise.all([dataService.deviceModels(), dataService.machines()]);
  const modelUse = new Map<string, number>();
  for (const machine of machines) if (machine.ModelID) modelUse.set(machine.ModelID, (modelUse.get(machine.ModelID) ?? 0) + 1);

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div>
          <CardTitle>Device models</CardTitle>
          <CardDescription>Models in use by a machine cannot be deleted.</CardDescription>
        </div>
        {canEdit ? (
          <Link href="/device-models/new" className="shrink-0 text-sm text-fg-3 hover:text-fg">
            Add
          </Link>
        ) : null}
      </CardHeader>
      <CardContent>
        <ManageList
          noun="device model"
          deleteUrl="/api/device-models"
          canEdit={canEdit}
          items={models.map((model) => ({
            id: model.ModelID,
            title: [model.BrandName, model.Model].filter(Boolean).join(" "),
            meta: `PMS every ${model.PMSFrequency} days · ${modelUse.get(model.ModelID) ?? 0} installed`,
          }))}
        />
      </CardContent>
    </Card>
  );
}
