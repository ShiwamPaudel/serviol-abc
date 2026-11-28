import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { canViewAll } from "@/lib/permissions";
import { isReportFileType } from "@/lib/report-files";
import { dataService } from "@/lib/turso/service";

export const runtime = "nodejs";

/** Opens one uploaded report file. Visible to Admin, Viewer and the ticket's engineer. */
export async function GET(request: Request, { params }: { params: Promise<{ ticketId: string; fileId: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { ticketId, fileId } = await params;
  const ticket = await dataService.ticket(ticketId);
  if (!ticket || (!canViewAll(session.user.role) && session.user.engineerId !== ticket.AssignedEngineer)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const file = (await dataService.reportFiles(ticketId)).find((item) => item.FileID === fileId);
  if (!file || !isReportFileType(file.MimeType)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const content = await dataService.reportFileContent(file);
  if (!content) return NextResponse.json({ error: "This file could not be read" }, { status: 500 });

  const download = new URL(request.url).searchParams.has("download");
  return new Response(new Uint8Array(content), {
    headers: {
      "Content-Type": file.MimeType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${file.FileName}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
