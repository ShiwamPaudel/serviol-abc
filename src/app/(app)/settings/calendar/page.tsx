import { CalendarChoice } from "@/components/settings-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCalendarMode } from "@/lib/calendar-mode";
import { adToBs, formatBs } from "@/lib/nepali-date";
import { APP_TIME_ZONE, todayKey } from "@/lib/utils";
import { settingsAccess } from "../access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Calendar · Settings" };

export default async function CalendarSettingsPage() {
  const { canEdit } = await settingsAccess();
  const today = todayKey();
  const bs = adToBs(today);
  const previews = {
    AD: new Intl.DateTimeFormat("en", { timeZone: APP_TIME_ZONE, day: "2-digit", month: "short", year: "numeric" }).format(new Date()),
    BS: bs ? formatBs(bs) : "Not available",
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Calendar</CardTitle>
        <CardDescription>
          How dates are shown and picked for everyone: screens, date pickers, the planner, PDFs, emails and SMS. Stored dates do not change, so you can switch at any
          time.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <CalendarChoice initial={getCalendarMode()} canEdit={canEdit} previews={previews} />
      </CardContent>
    </Card>
  );
}
