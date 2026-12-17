import {
  mysqlTable,
  mysqlEnum,
  serial,
  bigint,
  varchar,
  text,
  timestamp,
  int,
  json,
} from "drizzle-orm/mysql-core";

export const controlCases = mysqlTable("control_cases", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  service: varchar("service", { length: 160 }).notNull(),
  asset: varchar("asset", { length: 160 }).notNull(),
  owner: varchar("owner", { length: 120 }).notNull(),
  severity: mysqlEnum("severity", ["critical", "high", "medium"]).notNull(),
  status: mysqlEnum("status", [
    "new",
    "awaiting_approval",
    "approved",
    "resolved",
    "rejected",
  ]).notNull().default("new"),
  source: varchar("source", { length: 120 }).notNull(),
  requirement: varchar("requirement", { length: 180 }).notNull(),
  evidence: text("evidence").notNull(),
  description: text("description").notNull(),
  riskScore: int("risk_score").notNull().default(50),
  slaDueAt: timestamp("sla_due_at").notNull(),
  analysis: text("analysis"),
  recommendation: text("recommendation"),
  actionTitle: varchar("action_title", { length: 255 }),
  plan: json("plan").$type<string[]>(),
  recommendedTool: varchar("recommended_tool", { length: 120 }),
  taskId: varchar("task_id", { length: 40 }),
  approvedBy: varchar("approved_by", { length: 120 }),
  approvedAt: timestamp("approved_at"),
  evidenceHash: varchar("evidence_hash", { length: 80 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const auditEvents = mysqlTable("audit_events", {
  id: serial("id").primaryKey(),
  caseId: bigint("case_id", { mode: "number", unsigned: true }).notNull(),
  actor: varchar("actor", { length: 120 }).notNull(),
  actorType: mysqlEnum("actor_type", ["human", "agent", "system"]).notNull(),
  action: varchar("action", { length: 160 }).notNull(),
  tool: varchar("tool", { length: 120 }).notNull(),
  detail: text("detail").notNull(),
  result: mysqlEnum("result", ["success", "blocked", "info"]).notNull().default("success"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type ControlCase = typeof controlCases.$inferSelect;
export type AuditEvent = typeof auditEvents.$inferSelect;
