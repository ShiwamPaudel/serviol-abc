import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LocationPermissionCard } from "@/components/location-permission-card";
import { PageHeader } from "@/components/page";
import { ProfileForm } from "@/components/profile-form";
import { PushNotificationToggle } from "@/components/push-notification-toggle";
import { ThemeChoice } from "@/components/theme-choice";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Profile" description={`${session.user.email} · ${session.user.role}`} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfileForm name={session.user.name} email={session.user.email} role={session.user.role} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>This device</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <PushNotificationToggle />
            {session.user.role === "Engineer" ? <LocationPermissionCard /> : null}
          </CardContent>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
          </CardHeader>
          <CardContent>
            <ThemeChoice />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
