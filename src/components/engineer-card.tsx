import { EngineerStatusButton } from "@/components/engineer-status-button";
import { StatusDot } from "@/components/page";
import { isEngineerActive, isEngineerResigned } from "@/lib/engineers";
import { minutesAgo } from "@/lib/utils";
import type { Engineer } from "@/types/service";

export function EngineerCard({ engineer, canManage = false }: { engineer: Engineer; canManage?: boolean }) {
  const resigned = isEngineerResigned(engineer);

  return (
    <div className={`flex flex-col gap-4 rounded-xl border border-line p-4 ${resigned ? "bg-raised/50" : "bg-surface"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`truncate text-sm font-medium ${resigned ? "text-fg-2" : "text-fg"}`}>{engineer.EngineerName}</p>
          <p className="truncate text-xs text-fg-3">{[engineer.Role, engineer.Department].filter(Boolean).join(" · ") || "Engineer"}</p>
        </div>
        <StatusDot tone={resigned ? "grey" : isEngineerActive(engineer) ? "green" : "amber"}>{engineer.ActiveStatus || "Available"}</StatusDot>
      </div>
      <dl className="grid gap-1 text-sm">
        {engineer.Phone ? (
          <a href={`tel:${engineer.Phone}`} className="tabular text-fg-2 hover:text-fg">
            {engineer.Phone}
          </a>
        ) : null}
        <span className="truncate text-fg-2">{engineer.Email}</span>
        <span className="text-xs text-fg-3">{resigned ? "Login disabled, history kept" : `Location ${minutesAgo(engineer.LastLocationUpdate)}`}</span>
      </dl>
      {canManage ? <EngineerStatusButton engineerId={engineer.EngineerID} engineerName={engineer.EngineerName} resigned={resigned} /> : null}
    </div>
  );
}
