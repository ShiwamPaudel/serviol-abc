import { auth } from "@/auth";
import { GoogleMapView } from "@/components/google-map-view";
import { LiveLocationTracker } from "@/components/live-location-tracker";
import { MapAutoRefresh } from "@/components/map-auto-refresh";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { isEngineerResigned } from "@/lib/engineers";
import { dataService } from "@/lib/turso/service";
import { formatDateTime, minutesAgo } from "@/lib/utils";
import type { EngineerLocationLog } from "@/types/service";

export const dynamic = "force-dynamic";
const ACTIVE_LOCATION_WINDOW_MS = 8 * 60 * 60 * 1000;

function locationUpdateLabel(value?: string) {
  if (!value) return "No recent check in";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const ageInMinutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  return ageInMinutes <= 24 * 60 ? `Updated ${minutesAgo(value)}` : `Last updated at ${formatDateTime(value)}`;
}

export default async function MapsPage() {
  const session = await auth();
  const [engineers, locationLogs] = await Promise.all([dataService.engineers(), dataService.engineerLocationLogs()]);
  const latestLocationByEngineer = locationLogs.reduce<Map<string, EngineerLocationLog>>((latest, log) => {
    const current = latest.get(log.EngineerID);
    const currentTime = current ? new Date(current.CreatedAt).getTime() : 0;
    const nextTime = new Date(log.CreatedAt).getTime();
    if (!current || nextTime >= currentTime) latest.set(log.EngineerID, log);
    return latest;
  }, new Map());
  const engineerById = new Map(engineers.map((engineer) => [engineer.EngineerID, engineer]));
  // Engineers who resigned keep their location history, but they are no longer on the road.
  const currentEngineers = engineers.filter((engineer) => !isEngineerResigned(engineer));

  const points = Array.from(latestLocationByEngineer.values())
    .filter((location) => {
      const updatedAt = new Date(location.CreatedAt).getTime();
      return Number.isFinite(updatedAt) && Date.now() - updatedAt <= ACTIVE_LOCATION_WINDOW_MS;
    })
    .map((location) => {
      const engineer = engineerById.get(location.EngineerID);
      return {
        id: location.EngineerID,
        title: location.EngineerName || engineer?.EngineerName || "Engineer",
        subtitle: locationUpdateLabel(location.CreatedAt),
        description: location.Remarks || "No remarks added",
        latitude: Number(location.Latitude),
        longitude: Number(location.Longitude),
        status: engineer?.ActiveStatus,
        kind: "Engineer",
      };
    })
    .filter((point) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude))
    .filter((point) => !isEngineerResigned(engineerById.get(point.id)));
  const locationRows = currentEngineers
    .map((engineer) => {
      const latest = latestLocationByEngineer.get(engineer.EngineerID);
      const updatedAt = latest ? new Date(latest.CreatedAt).getTime() : 0;
      const active = Boolean(latest && Number.isFinite(updatedAt) && Date.now() - updatedAt <= ACTIVE_LOCATION_WINDOW_MS);
      return {
        engineer,
        latest,
        active,
        sortTime: updatedAt,
      };
    })
    .sort((a, b) => Number(b.active) - Number(a.active) || b.sortTime - a.sortTime || a.engineer.EngineerName.localeCompare(b.engineer.EngineerName));

  return (
    <div className="space-y-5">
      <MapAutoRefresh />
      <div>
        <h1 className="text-2xl font-medium text-fg">Live Map</h1>
        <p className="text-sm text-fg-3">The field force on the field as they should be.</p>
      </div>
      {session?.user.engineerId ? (
        <Card>
          <CardContent className="p-5">
            <LiveLocationTracker engineerId={session.user.engineerId} />
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardHeader><CardTitle>Engineer Location Map</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <GoogleMapView points={points} height={560} />
            <div className="overflow-hidden rounded-lg border border-line bg-surface">
              <div className="border-b border-line bg-raised px-3 py-2">
                <p className="text-sm font-medium text-fg">Engineer Status</p>
              </div>
              <div className="max-h-[560px] overflow-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="sticky top-0 bg-surface text-xs text-fg-3">
                    <tr>
                      <th className="px-3 py-2 font-medium">Engineer Name</th>
                      <th className="px-3 py-2 font-medium">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {locationRows.map(({ engineer, latest, active }) => (
                      <tr key={engineer.EngineerID} className="align-top">
                        <td className="px-3 py-3">
                          <p className="font-medium text-fg">{engineer.EngineerName}</p>
                          <p className="mt-1 text-xs text-fg-3">{latest ? locationUpdateLabel(latest.CreatedAt) : "No check in"}</p>
                        </td>
                        <td className="px-3 py-3">
                          {active ? (
                            <p className="text-sm text-fg-2">{latest?.Remarks || "Active"}</p>
                          ) : (
                            <Badge variant="slate">Inactive</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Recent Location Updates</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {locationLogs.slice(-8).reverse().map((log) => (
            <div key={log.LocationLogID} className="rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-fg">{log.EngineerName}</p>
                <p className="text-xs text-fg-3">{locationUpdateLabel(log.CreatedAt)}</p>
              </div>
              {log.Remarks ? <p className="mt-1 text-sm text-fg-2">{log.Remarks}</p> : null}
            </div>
          ))}
          {!locationLogs.length ? <p className="text-sm text-fg-3">No engineer location submissions yet.</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}
