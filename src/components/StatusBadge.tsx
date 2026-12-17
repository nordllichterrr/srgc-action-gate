import { severityLabels, statusLabels } from "@/lib/format";
import type { CaseStatus, Severity } from "@/types";

export function StatusBadge({ status }: { status: CaseStatus }) {
  return (
    <span className={`status-badge status-badge--${status}`}>
      <span className="status-dot" aria-hidden="true" />
      {statusLabels[status]}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <span className={`severity severity--${severity}`}>{severityLabels[severity]}</span>;
}
