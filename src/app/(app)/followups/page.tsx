import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { FilterField, FilterSummary, FilterToolbar } from "@/components/filter-toolbar";
import { FollowupToggle } from "@/components/followup-toggle";
import { LiveFilterForm } from "@/components/live-filter-form";
import { EmptyState, PageHeader } from "@/components/page";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/select";
import { canViewAll, isAdmin } from "@/lib/permissions";
import { dataService } from "@/lib/turso/service";
import { formatDate, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Follow-ups" };

export default async function FollowupsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const session = await auth();
  if (!canViewAll(session?.user.role)) redirect("/dashboard");
  const params = await searchParams;
  const status = params.status ?? "Pending";
  const query = (params.q ?? "").trim().toLowerCase();
  const canEdit = isAdmin(session?.user.role);

  const followups = (await dataService.followups())
    .filter((item) => status === "All" || (status === "Done" ? item.Status === "Done" : item.Status !== "Done"))
    .filter((item) => !query || [item.CustomerName, item.ContactPerson, item.Phone, item.Device, item.SerialNumber, item.EngineerName].join(" ").toLowerCase().includes(query))
    .sort((a, b) => (status === "Done" ? b.DoneAt.localeCompare(a.DoneAt) : b.ClosedAt.localeCompare(a.ClosedAt)));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Follow-ups" description="Call the institution after each closed ticket to ask how the service went." />

      <LiveFilterForm>
        <FilterToolbar summary={<FilterSummary>{followups.length} shown</FilterSummary>}>
          <FilterField label="Search" className="sm:min-w-72 sm:flex-1">
            <Input className="h-9" name="q" placeholder="Institution, device, engineer" defaultValue={params.q ?? ""} />
          </FilterField>
          <FilterField label="Status">
            <SelectNative name="status" defaultValue={status} className="h-9">
              <option value="Pending">Pending</option>
              <option value="Done">Done</option>
              <option value="All">All</option>
            </SelectNative>
          </FilterField>
        </FilterToolbar>
      </LiveFilterForm>

      {followups.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {followups.map((item) => (
            <li key={item.FollowupID} className="grid gap-3 px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_200px_auto] md:items-center md:gap-6 md:px-5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-fg">{item.CustomerName}</p>
                <p className="mt-0.5 truncate text-xs text-fg-3">
                  {[item.Device, item.SerialNumber && `S.N. ${item.SerialNumber}`, item.ServiceType].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-0.5 text-xs text-fg-3">
                  Closed {formatDate(item.ClosedAt)}
                  {item.EngineerName ? ` by ${item.EngineerName}` : ""} ·{" "}
                  <Link href={`/tickets/${item.TicketID}`} className="underline-offset-4 hover:text-fg hover:underline">
                    Ticket
                  </Link>
                </p>
              </div>
              <div className="min-w-0 text-sm">
                {item.Phone ? (
                  <a href={`tel:${item.Phone.split(",")[0].trim()}`} className="block font-medium text-fg tabular underline-offset-4 hover:underline">
                    {item.Phone}
                  </a>
                ) : (
                  <span className="text-fg-3">No phone</span>
                )}
                {item.ContactPerson ? <span className="block truncate text-xs text-fg-3">{item.ContactPerson}</span> : null}
              </div>
              <div className="flex flex-col items-start gap-1 md:items-end">
                <FollowupToggle followupId={item.FollowupID} done={item.Status === "Done"} canEdit={canEdit} />
                {item.Status === "Done" ? (
                  <span className="text-xs text-fg-3">
                    {item.DoneBy} · {formatDateTime(item.DoneAt)}
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={status === "Done" ? "No completed follow-ups" : "No follow-ups pending"}>Closed tickets appear here for a call-back.</EmptyState>
      )}
    </div>
  );
}
