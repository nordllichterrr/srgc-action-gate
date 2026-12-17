import { and, desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { createHash } from "node:crypto";
import { getDb } from "./connection";
import { auditEvents, controlCases } from "@db/schema";

type Analysis = {
  analysis: string;
  recommendation: string;
  actionTitle: string;
  plan: string[];
  recommendedTool: string;
};

function buildAnalysis(code: string, title: string, evidence: string): Analysis {
  if (code.startsWith("IAM")) {
    return {
      analysis: "Сигнал подтверждён двумя независимыми источниками: IAM и SIEM. Привилегированные учётные записи без MFA затрагивают критичный сервис, поэтому автоматическая блокировка сессий не выполняется без владельца.",
      recommendation: "Включить обязательную MFA для выявленных privileged-групп, закрыть активные исключения и проверить новые сессии. Изменение применяет владелец IAM через существующую задачу ITSM.",
      actionTitle: "Включить MFA для привилегированных групп",
      plan: ["Сформировать список затронутых групп и исключений", "Создать задачу владельцу IAM с сроком и контрольным списком", "После изменения повторно проверить политику MFA и активные сессии"],
      recommendedTool: "itsm.create_task",
    };
  }
  if (code.startsWith("BCK")) {
    return {
      analysis: "Фактическое время восстановления превысило целевой RTO. Копия читается и контрольная сумма совпадает; узкое место — последовательный запуск зависимостей, а не повреждение данных.",
      recommendation: "Изменить порядок восстановления: запускать очередь сообщений и базу параллельно, затем повторить изолированный restore-тест с замером каждого этапа.",
      actionTitle: "Обновить runbook и повторить restore-тест",
      plan: ["Зафиксировать длительность этапов последнего теста", "Передать владельцу изменение порядка запуска зависимостей", "Повторить restore-тест и приложить отчёт с фактическим RTO"],
      recommendedTool: "itsm.create_task",
    };
  }
  if (code.startsWith("SUP")) {
    return {
      analysis: "У поставщика истёк срок подтверждения изоляции резервных копий. Предыдущее доказательство больше не покрывает текущую конфигурацию критичной цепочки поставок.",
      recommendation: "Запросить датированный restore-отчёт и схему изоляции копий. До получения доказательств сохранить повышенный уровень риска и уведомить владельца сервиса.",
      actionTitle: "Запросить доказательство изоляции копий",
      plan: ["Сформировать запрос поставщику с перечнем доказательств", "Назначить срок ответа и ответственного владельца", "Проверить полученный restore-отчёт и закрыть отклонение"],
      recommendedTool: "vendor.request_evidence",
    };
  }
  if (code.startsWith("AI")) {
    return {
      analysis: "Новая версия агента изменила набор инструментов и не прошла DLP-проверку на тестовых данных. Действия записи заблокированы политикой; рабочая версия продолжает работать в read-only режиме.",
      recommendation: "Ограничить scope новой версии, удалить доступ к необязательным полям и повторить DLP-тест до выдачи права на запись.",
      actionTitle: "Скорректировать scope AI-агента",
      plan: ["Сравнить запрошенные и используемые поля", "Создать задачу владельцу агента на сокращение scope", "Повторить DLP-тест и зафиксировать решение в реестре версий"],
      recommendedTool: "ai_registry.create_review",
    };
  }
  return {
    analysis: `Отклонение «${title}» подтверждено текущим снимком конфигурации. Доказательство: ${evidence}`,
    recommendation: "Назначить владельцу корректирующее действие, ограничить изменение рабочей конфигурацией и после выполнения запустить повторный автотест.",
    actionTitle: `Устранить отклонение ${code}`,
    plan: ["Проверить границы затронутой конфигурации", "Создать задачу владельцу с доказательством", "Запустить retest и приложить новый снимок конфигурации"],
    recommendedTool: "itsm.create_task",
  };
}

async function getCase(id: number) {
  const item = await getDb().query.controlCases.findFirst({ where: eq(controlCases.id, id) });
  if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Контроль не найден" });
  return item;
}

export async function listCases() {
  return getDb().select().from(controlCases).orderBy(desc(controlCases.updatedAt), desc(controlCases.id));
}

export async function listAudit(caseId?: number) {
  const query = getDb()
    .select({
      id: auditEvents.id,
      caseId: auditEvents.caseId,
      caseCode: controlCases.code,
      caseTitle: controlCases.title,
      actor: auditEvents.actor,
      actorType: auditEvents.actorType,
      action: auditEvents.action,
      tool: auditEvents.tool,
      detail: auditEvents.detail,
      result: auditEvents.result,
      createdAt: auditEvents.createdAt,
    })
    .from(auditEvents)
    .innerJoin(controlCases, eq(auditEvents.caseId, controlCases.id))
    .orderBy(desc(auditEvents.createdAt), desc(auditEvents.id))
    .limit(150);
  if (caseId) return query.where(eq(auditEvents.caseId, caseId));
  return query;
}

export async function analyzeCase(id: number) {
  const item = await getCase(id);
  if (!["new", "rejected"].includes(item.status)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Разбор уже выполнен или действие находится в работе" });
  }
  const result = buildAnalysis(item.code, item.title, item.evidence);
  const now = new Date();
  await getDb().transaction(async (tx) => {
    await tx.update(controlCases).set({ ...result, status: "awaiting_approval", updatedAt: now }).where(eq(controlCases.id, id));
    await tx.insert(auditEvents).values([
      { caseId: id, actor: "srgc-evidence-reader", actorType: "agent", action: "Доказательства прочитаны", tool: "controls.get_evidence", detail: `Scope: read-only. Получены данные ${item.source}; секреты исключены DLP-фильтром.`, result: "success", createdAt: now },
      { caseId: id, actor: "srgc-risk-analyst", actorType: "agent", action: "Сформирован план устранения", tool: "risk.analyze", detail: result.analysis, result: "success", createdAt: now },
      { caseId: id, actor: "MCP Gateway", actorType: "system", action: "Запись ожидает approval", tool: "policy.require_approval", detail: `Критичность: ${item.severity}. Агент не получил scope на запись.`, result: "blocked", createdAt: now },
    ]);
  });
  return getCase(id);
}

export async function approveCase(id: number, approver: string) {
  const item = await getCase(id);
  if (item.status !== "awaiting_approval" || !item.actionTitle) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Действие ещё не подготовлено агентом или уже обработано" });
  }
  const now = new Date();
  const taskId = `SRGC-${2800 + item.id}`;
  await getDb().transaction(async (tx) => {
    await tx.update(controlCases).set({ status: "approved", approvedBy: approver, approvedAt: now, taskId, updatedAt: now }).where(eq(controlCases.id, id));
    await tx.insert(auditEvents).values([
      { caseId: id, actor: approver, actorType: "human", action: "Действие утверждено", tool: "approval.confirm", detail: `${item.actionTitle}. Подтверждены владелец, scope и повторный тест.`, result: "success", createdAt: now },
      { caseId: id, actor: "srgc-action-agent", actorType: "agent", action: "Создана задача в ITSM", tool: item.recommendedTool ?? "itsm.create_task", detail: `${taskId} → ${item.owner}. Доступ агента ограничен созданием задачи.`, result: "success", createdAt: now },
    ]);
  });
  return getCase(id);
}

export async function rejectCase(id: number, actor: string, reason: string) {
  const item = await getCase(id);
  if (item.status !== "awaiting_approval") {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Это действие нельзя отклонить в текущем статусе" });
  }
  const now = new Date();
  await getDb().transaction(async (tx) => {
    await tx.update(controlCases).set({ status: "rejected", updatedAt: now }).where(eq(controlCases.id, id));
    await tx.insert(auditEvents).values({ caseId: id, actor, actorType: "human", action: "Предложение отклонено", tool: "approval.reject", detail: reason, result: "info", createdAt: now });
  });
  return getCase(id);
}

export async function retestCase(id: number) {
  const item = await getCase(id);
  if (item.status !== "approved") {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Retest доступен только после утверждения действия" });
  }
  const now = new Date();
  const evidenceHash = createHash("sha256").update(`${item.code}:${now.toISOString()}`).digest("hex");
  await getDb().transaction(async (tx) => {
    await tx.update(controlCases).set({ status: "resolved", riskScore: Math.max(5, item.riskScore - 35), evidenceHash, updatedAt: now }).where(and(eq(controlCases.id, id), eq(controlCases.status, "approved")));
    await tx.insert(auditEvents).values([
      { caseId: id, actor: "srgc-control-runner", actorType: "agent", action: "Повторный тест пройден", tool: "controls.retest", detail: "Контроль восстановлен. Новое доказательство проверено и связано с исходным отклонением.", result: "success", createdAt: now },
      { caseId: id, actor: "Evidence Graph", actorType: "system", action: "Доказательство сохранено", tool: "evidence.attach", detail: `SHA-256: ${evidenceHash}`, result: "success", createdAt: now },
    ]);
  });
  return getCase(id);
}
