import { getDb } from "../api/queries/connection";
import { auditEvents, controlCases } from "./schema";

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 60 * 60 * 1000);
const hoursAgo = (hours: number) => hoursFromNow(-hours);

async function seed() {
  const db = getDb();
  const existing = await db.query.controlCases.findFirst();
  if (existing) {
    console.log("Demo data already exists; seed skipped.");
    process.exit(0);
  }

  console.log("Seeding SRGC Action Gate demo...");
  const items = [
    {
      code: "IAM-032",
      title: "Привилегированные учётные записи без обязательной MFA",
      service: "Клиентский портал",
      asset: "iam-prod-02 · Entra ID",
      owner: "Илья Воронов",
      severity: "critical",
      status: "new",
      source: "Microsoft Entra ID + SIEM",
      requirement: "Приказ ФСТЭК № 17 · УЗИ-3",
      evidence: "14 privileged-аккаунтов; у 3 не применяется политика MFA. Обнаружены 2 активные сессии с внешних адресов.",
      description: "Автотест обнаружил исключения из условного доступа для сервисных администраторов. Исключения созданы 11 дней назад и не имеют срока окончания.",
      riskScore: 86,
      slaDueAt: hoursFromNow(3),
      createdAt: hoursAgo(1),
      updatedAt: hoursAgo(1),
    },
    {
      code: "BCK-014",
      title: "Restore-тест критичного контура превысил RTO",
      service: "Расчёты с клиентами",
      asset: "pg-core-01 · backup-cluster",
      owner: "Марина Белова",
      severity: "high",
      status: "awaiting_approval",
      source: "Recovery Assurance",
      requirement: "NIST CSF 2.0 · Recover",
      evidence: "Целевой RTO 4 ч, фактический — 6 ч 20 мин. Контрольные суммы копии совпадают; задержка возникла при последовательном запуске зависимостей.",
      description: "Еженедельный изолированный restore-тест завершился успешно, но бизнес-сервис стал доступен позже целевого RTO. Это второй тест с отклонением за месяц.",
      riskScore: 72,
      slaDueAt: hoursFromNow(18),
      analysis: "Фактическое время восстановления превысило целевой RTO. Копия читается и контрольная сумма совпадает; узкое место — последовательный запуск зависимостей, а не повреждение данных.",
      recommendation: "Изменить порядок восстановления: запускать очередь сообщений и базу параллельно, затем повторить изолированный restore-тест с замером каждого этапа.",
      actionTitle: "Обновить runbook и повторить restore-тест",
      plan: ["Зафиксировать длительность этапов последнего теста", "Передать владельцу изменение порядка запуска зависимостей", "Повторить restore-тест и приложить отчёт с фактическим RTO"],
      recommendedTool: "itsm.create_task",
      createdAt: hoursAgo(8),
      updatedAt: hoursAgo(2),
    },
    {
      code: "SUP-008",
      title: "Поставщик не подтвердил изоляцию резервных копий",
      service: "Электронный документооборот",
      asset: "vendor-docs · SaaS",
      owner: "Олег Ким",
      severity: "high",
      status: "new",
      source: "Continuous TPRM",
      requirement: "TPRM-04 · Резервное копирование",
      evidence: "Срок действия restore-отчёта истёк 16.12.2026. Новый отчёт и схема изолированного хранения не предоставлены.",
      description: "Поставщик критичного сервиса изменил конфигурацию хранения копий, но не обновил доказательства их изоляции и проверки восстановления.",
      riskScore: 68,
      slaDueAt: hoursFromNow(27),
      createdAt: hoursAgo(5),
      updatedAt: hoursAgo(5),
    },
    {
      code: "AI-005",
      title: "Новая версия агента не прошла DLP-проверку",
      service: "GRC-ассистент",
      asset: "agent-risk-v2.4 · MCP",
      owner: "Екатерина Лемдясова",
      severity: "medium",
      status: "approved",
      source: "AI Registry",
      requirement: "AI-GOV-07 · Защита данных",
      evidence: "В тестовом ответе обнаружено поле internal_note. Запись через MCP заблокирована; production-версия v2.3 не затронута.",
      description: "Кандидат на выпуск запрашивает расширенный набор полей из карточек рисков. DLP-тест выявил поле, не нужное для заявленного сценария.",
      riskScore: 54,
      slaDueAt: hoursFromNow(42),
      analysis: "Новая версия агента изменила набор инструментов и не прошла DLP-проверку на тестовых данных. Действия записи заблокированы политикой; рабочая версия продолжает работать в read-only режиме.",
      recommendation: "Ограничить scope новой версии, удалить доступ к необязательным полям и повторить DLP-тест до выдачи права на запись.",
      actionTitle: "Скорректировать scope AI-агента",
      plan: ["Сравнить запрошенные и используемые поля", "Создать задачу владельцу агента на сокращение scope", "Повторить DLP-тест и зафиксировать решение в реестре версий"],
      recommendedTool: "ai_registry.create_review",
      taskId: "SRGC-2804",
      approvedBy: "Екатерина Лемдясова",
      approvedAt: hoursAgo(3),
      createdAt: hoursAgo(22),
      updatedAt: hoursAgo(3),
    },
    {
      code: "LOG-021",
      title: "Восстановлен поток журналов Kubernetes",
      service: "Платформа разработки",
      asset: "k8s-prod · audit logs",
      owner: "Роман Егоров",
      severity: "medium",
      status: "resolved",
      source: "SIEM Connector",
      requirement: "Приказ ФСТЭК № 17 · УПД-2",
      evidence: "Поток журналов стабилен 60 минут. Пропускная способность в пределах базовой линии, неподтверждённых событий нет.",
      description: "После обновления коллектора часть audit-событий не поступала в SIEM. Владелец обновил конфигурацию и повторный тест подтвердил восстановление.",
      riskScore: 14,
      slaDueAt: hoursAgo(2),
      analysis: "Разрыв подтверждён SIEM и heartbeat коллектора. Данные на узлах сохранены, потери журналов не обнаружены.",
      recommendation: "Обновить конфигурацию коллектора и включить heartbeat-контроль.",
      actionTitle: "Обновить конфигурацию log-collector",
      plan: ["Проверить буфер событий", "Обновить конфигурацию", "Повторить heartbeat-контроль"],
      recommendedTool: "itsm.create_task",
      taskId: "SRGC-2805",
      approvedBy: "Екатерина Лемдясова",
      approvedAt: hoursAgo(11),
      evidenceHash: "68a73c20dc4342e51db9b627e0eb814a882fbca5cd65d304af2a7f6f3c1372129d",
      createdAt: hoursAgo(27),
      updatedAt: hoursAgo(7),
    },
    {
      code: "CFG-011",
      title: "Закрыт публичный доступ к снимку базы данных",
      service: "Хранилище аналитики",
      asset: "s3-backup-prod · Object Storage",
      owner: "Марина Белова",
      severity: "high",
      status: "resolved",
      source: "Cloud Security",
      requirement: "CC-CLD-12 · Контроль доступа",
      evidence: "Публичная политика удалена. Доступ проверен из внешней сети: HTTP 403. Внутренние роли работают без изменений.",
      description: "Автотест обнаружил публичный principal в политике bucket. После утверждения владелец изменил политику, retest подтвердил отсутствие внешнего доступа.",
      riskScore: 9,
      slaDueAt: hoursAgo(20),
      analysis: "Публичный principal обнаружен только в тестовом снимке; рабочие данные не затронуты.",
      recommendation: "Удалить публичный principal и проверить доступ из внешней сети.",
      actionTitle: "Исправить политику доступа к bucket",
      plan: ["Сохранить текущую политику", "Удалить публичный principal", "Повторить внешнюю проверку"],
      recommendedTool: "itsm.create_task",
      taskId: "SRGC-2806",
      approvedBy: "Екатерина Лемдясова",
      approvedAt: hoursAgo(31),
      evidenceHash: "bb73f70dc4342e51db9b627e0eb814a882fbca5cd65d304af2a7f6f3c1372129d",
      createdAt: hoursAgo(35),
      updatedAt: hoursAgo(26),
    },
  ] satisfies Array<typeof controlCases.$inferInsert>;

  for (const item of items) {
    const [{ id }] = await db.insert(controlCases).values(item).$returningId();
    const baseEvents: Array<typeof auditEvents.$inferInsert> = [
      { caseId: id, actor: "SRGC Connector", actorType: "system", action: "Контроль завершился с ошибкой", tool: "controls.evaluate", detail: item.evidence, result: "info", createdAt: item.createdAt },
    ];
    if (["awaiting_approval", "approved", "resolved"].includes(item.status)) {
      baseEvents.push(
        { caseId: id, actor: "srgc-risk-analyst", actorType: "agent", action: "Сформирован план устранения", tool: "risk.analyze", detail: item.analysis ?? "План сформирован по текущему доказательству.", result: "success", createdAt: hoursAgo(4) },
        { caseId: id, actor: "MCP Gateway", actorType: "system", action: "Запись ожидает approval", tool: "policy.require_approval", detail: "Автономная запись запрещена политикой.", result: "blocked", createdAt: hoursAgo(4) },
      );
    }
    if (["approved", "resolved"].includes(item.status)) {
      baseEvents.push(
        { caseId: id, actor: "Екатерина Лемдясова", actorType: "human", action: "Действие утверждено", tool: "approval.confirm", detail: `${item.actionTitle}. Проверены scope и владелец.`, result: "success", createdAt: item.approvedAt },
        { caseId: id, actor: "srgc-action-agent", actorType: "agent", action: "Создана задача в ITSM", tool: item.recommendedTool ?? "itsm.create_task", detail: `${item.taskId} → ${item.owner}`, result: "success", createdAt: item.approvedAt },
      );
    }
    if (item.status === "resolved") {
      baseEvents.push({ caseId: id, actor: "srgc-control-runner", actorType: "agent", action: "Повторный тест пройден", tool: "controls.retest", detail: `Контроль восстановлен. SHA-256: ${item.evidenceHash}`, result: "success", createdAt: item.updatedAt });
    }
    await db.insert(auditEvents).values(baseEvents);
  }

  console.log(`Seeded ${items.length} control cases and their audit trails.`);
  process.exit(0);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
