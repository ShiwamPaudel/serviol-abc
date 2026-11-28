import { ThemeChoice } from "@/components/theme-choice";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Appearance · Settings" };

export default async function AppearanceSettingsPage() {
  await settingsAccess();
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>Light or dark mode for this device. Everyone can also change it from their Profile.</CardDescription>
      </CardHeader>
      <CardContent>
        <ThemeChoice />
      </CardContent>
    </Card>
  );
}
