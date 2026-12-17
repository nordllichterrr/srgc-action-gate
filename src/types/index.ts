import type { RouterOutputs } from "@/providers/trpc";

export type ControlCase = RouterOutputs["cases"]["list"][number];
export type AuditEntry = RouterOutputs["cases"]["audit"][number];
export type CaseStatus = ControlCase["status"];
export type Severity = ControlCase["severity"];
export type ViewName = "operations" | "audit" | "policies";
