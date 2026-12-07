"use client";

import { Button } from "@/components/ui/Button";
import { downloadCsv } from "@/lib/csv";
import type { ProjectReport, ProfileReport } from "@/lib/data/admin";

export function ReportsExportButton({
  projectReports,
  profileReports,
}: {
  projectReports: ProjectReport[];
  profileReports: ProfileReport[];
}) {
  function handleExport() {
    downloadCsv(
      `provah-reports-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Type", "Target", "Reporter", "Reason", "Reported at"],
      [
        ...projectReports.map((r) => ["Project", r.projectTitle, r.reporterName, r.reason, r.createdAt]),
        ...profileReports.map((r) => ["Profile", r.reportedName, r.reporterName, r.reason, r.createdAt]),
      ],
    );
  }

  if (projectReports.length === 0 && profileReports.length === 0) return null;

  return (
    <Button variant="secondary" onClick={handleExport}>
      Export CSV
    </Button>
  );
}
