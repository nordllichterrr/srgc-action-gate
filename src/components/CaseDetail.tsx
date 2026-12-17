import { useCallback, useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Database,
  FileCheck2,
  LoaderCircle,
  LockKeyhole,
  Play,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import { formatDate, formatSla } from "@/lib/format";
import type { ControlCase } from "@/types";
import { SeverityBadge, StatusBadge } from "./StatusBadge";
import { Modal } from "./Modal";

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
const stages = ["Сигнал", "Read-only разбор", "Approval", "Retest"];

export function CaseDetail({ item, onClose }: { item: ControlCase; onClose?: () => void }) {
  const utils = trpc.useUtils();
  const auditQuery = trpc.cases.audit.useQuery({ caseId: item.id });
  const [busy, setBusy] = useState<"analyze" | "approve" | "reject" | "retest" | null>(null);
  const [runStage, setRunStage] = useState(0);
  const [modal, setModal] = useState<"approve" | "reject" | null>(null);
  const [approver, setApprover] = useState("Екатерина Лемдясова");
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");

  const analyze = trpc.cases.analyze.useMutation();
  const approve = trpc.cases.approve.useMutation();
  const reject = trpc.cases.reject.useMutation();
  const retest = trpc.cases.retest.useMutation();

  const refresh = useCallback(async () => {
    await Promise.all([utils.cases.list.invalidate(), utils.cases.audit.invalidate()]);
  }, [utils]);

  const runAnalysis = async () => {
    setBusy("analyze");
    setRunStage(0);
    const first = window.setTimeout(() => setRunStage(1), 420);
    const second = window.setTimeout(() => setRunStage(2), 850);
    try {
      const [result] = await Promise.all([analyze.mutateAsync({ caseId: item.id }), wait(1250)]);
      await refresh();
      toast.success("План сформирован", { description: `${result.code}: запись заблокирована до решения человека.` });
    } catch (error) {
      toast.error("Не удалось выполнить разбор", { description: error instanceof Error ? error.message : "Повторите попытку" });
    } finally {
      window.clearTimeout(first);
      window.clearTimeout(second);
      setBusy(null);
      setRunStage(0);
    }
  };

  const submitApproval = async () => {
    setFormError("");
    if (approver.trim().length < 3) return setFormError("Укажите имя утверждающего.");
    if (!confirmed) return setFormError("Подтвердите, что вы проверили владельца, scope и план.");
    setBusy("approve");
    try {
      const [result] = await Promise.all([
        approve.mutateAsync({ caseId: item.id, approver: approver.trim(), confirmed: true }),
        wait(700),
      ]);
      await refresh();
      setModal(null);
      setConfirmed(false);
      toast.success("Действие утверждено", { description: `Задача ${result.taskId} создана для ${result.owner}.` });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Не удалось утвердить действие");
    } finally {
      setBusy(null);
    }
  };

  const submitRejection = async () => {
    setFormError("");
    if (reason.trim().length < 5) return setFormError("Опишите причину — минимум 5 символов.");
    setBusy("reject");
    try {
      await reject.mutateAsync({ caseId: item.id, actor: approver.trim() || "Екатерина Лемдясова", reason: reason.trim() });
      await refresh();
      setModal(null);
      setReason("");
      toast.info("Предложение отклонено", { description: "Решение и причина сохранены в журнале." });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Не удалось отклонить предложение");
    } finally {
      setBusy(null);
    }
  };

  const runRetest = async () => {
    setBusy("retest");
    setRunStage(0);
    const timer = window.setTimeout(() => setRunStage(1), 600);
    try {
      const [result] = await Promise.all([retest.mutateAsync({ caseId: item.id }), wait(1400)]);
      await refresh();
      toast.success("Контроль восстановлен", { description: `Новое доказательство связано с ${result.code}.` });
    } catch (error) {
      toast.error("Retest не выполнен", { description: error instanceof Error ? error.message : "Повторите попытку" });
    } finally {
      window.clearTimeout(timer);
      setBusy(null);
      setRunStage(0);
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} скопирован`);
    } catch {
      toast.error("Буфер обмена недоступен", { description: value });
    }
  };

  const stage = item.status === "resolved" ? 4 : item.status === "approved" ? 3 : item.status === "awaiting_approval" ? 2 : 1;
  const latestEvents = auditQuery.data?.slice(0, 5) ?? [];

  return (
    <article className="detail-panel" key={item.id}>
      <div className="detail-header">
        <div className="detail-header__top">
          <div className="detail-badges">
            <button className="code-chip" onClick={() => copyText(item.code, "Код контроля")} title="Скопировать код">
              {item.code}<Copy size={13} />
            </button>
            <SeverityBadge severity={item.severity} />
            <StatusBadge status={item.status} />
          </div>
          {onClose && <button className="icon-button detail-mobile-close" onClick={onClose} aria-label="Закрыть карточку"><X size={20} /></button>}
        </div>
        <h1>{item.title}</h1>
        <p>{item.service} <span>·</span> {item.asset}</p>
      </div>

      <ol className="workflow-steps" aria-label="Этап обработки контроля">
        {stages.map((label, index) => {
          const done = stage > index;
          const current = stage === index;
          return (
            <li key={label} className={`${done ? "is-done" : ""} ${current ? "is-current" : ""}`}>
              <span className="workflow-marker">{done ? <Check size={14} /> : <span>{String(index + 1).padStart(2, "0")}</span>}</span>
              <span>{label}</span>
              {index < stages.length - 1 && <ArrowRight className="workflow-arrow" size={15} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>

      <div className="detail-scroll">
        <section className="signal-summary">
          <div className="section-title-row">
            <div>
              <p className="eyebrow">ОБНАРУЖЕННОЕ ОТКЛОНЕНИЕ</p>
              <h2>Что произошло</h2>
            </div>
            <span className={`sla sla--large ${new Date(item.slaDueAt).getTime() < Date.now() && item.status !== "resolved" ? "is-late" : ""}`}>{formatSla(item.slaDueAt, item.status)}</span>
          </div>
          <p className="body-copy">{item.description}</p>
          <div className="evidence-quote">
            <Database size={18} aria-hidden="true" />
            <div><span>Доказательство · {item.source}</span><p>{item.evidence}</p></div>
          </div>
          <dl className="context-grid">
            <div><dt>Владелец</dt><dd>{item.owner}</dd></div>
            <div><dt>Требование</dt><dd>{item.requirement}</dd></div>
            <div><dt>Обновлено</dt><dd>{formatDate(item.updatedAt)}</dd></div>
            <div>
              <dt>Риск-индекс</dt>
              <dd className="risk-value"><span>{item.riskScore}</span><span className="risk-track"><i style={{ width: `${item.riskScore}%` }} /></span><small>/100</small></dd>
            </div>
          </dl>
        </section>

        {item.status === "rejected" && (
          <section className="decision-note decision-note--rejected">
            <XCircle size={21} />
            <div><strong>Предложение агента отклонено</strong><p>Можно запустить разбор повторно: исходное доказательство и решение останутся в журнале.</p></div>
          </section>
        )}

        {(item.status === "new" || item.status === "rejected") && (
          <section className="agent-section agent-section--idle">
            <div className="agent-emblem" aria-hidden="true"><Bot size={24} /></div>
            <div className="agent-intro">
              <p className="eyebrow">SRGC RISK ANALYST · READ-ONLY</p>
              <h2>Собрать контекст и предложить действие</h2>
              <p>Агент прочитает доказательства, проверит зависимости и подготовит план. В конфигурацию он ничего не запишет.</p>
            </div>
            {busy === "analyze" ? (
              <div className="agent-progress" aria-live="polite">
                {["Читает доказательства через MCP", "Оценивает влияние на бизнес-сервис", "Проверяет политику действия"].map((label, index) => (
                  <div key={label} className={runStage > index ? "is-done" : runStage === index ? "is-active" : ""}>
                    {runStage > index ? <Check size={16} /> : runStage === index ? <LoaderCircle className="spin" size={16} /> : <span className="empty-dot" />}
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            ) : (
              <button className="primary-button" onClick={runAnalysis} disabled={busy !== null}>
                <Play size={17} fill="currentColor" />Запустить read-only разбор
              </button>
            )}
            <p className="scope-note"><LockKeyhole size={14} />Доступ: controls.read · evidence.read · graph.read</p>
          </section>
        )}

        {item.analysis && (
          <section className="agent-section agent-section--complete">
            <div className="section-title-row">
              <div className="agent-title">
                <span className="agent-emblem agent-emblem--small"><Bot size={19} /></span>
                <div><p className="eyebrow">АНАЛИЗ АГЕНТА</p><h2>Контекст подтверждён</h2></div>
              </div>
              <span className="verified-label"><ShieldCheck size={15} />2 источника</span>
            </div>
            <p className="body-copy">{item.analysis}</p>
            <div className="recommendation-block">
              <span className="recommendation-label">РЕКОМЕНДОВАННОЕ ДЕЙСТВИЕ</span>
              <h3>{item.actionTitle}</h3>
              <p>{item.recommendation}</p>
            </div>
            <ol className="action-plan">
              {item.plan?.map((step, index) => (
                <li key={step}><span>{String(index + 1).padStart(2, "0")}</span><p>{step}</p></li>
              ))}
            </ol>
            <div className="tool-contract">
              <span><LockKeyhole size={14} />Запрошенный tool</span>
              <code>{item.recommendedTool}</code>
              <span className="scope-chip">single scope</span>
            </div>
          </section>
        )}

        {item.status === "awaiting_approval" && (
          <section className="decision-section">
            <div className="decision-section__icon"><UserCheck size={24} /></div>
            <div>
              <p className="eyebrow">ТРЕБУЕТСЯ РЕШЕНИЕ ЧЕЛОВЕКА</p>
              <h2>Агент остановился перед записью</h2>
              <p>Проверьте план и владельца. После утверждения агент создаст задачу, но не изменит рабочую конфигурацию.</p>
            </div>
            <div className="decision-actions">
              <button className="primary-button" onClick={() => { setFormError(""); setModal("approve"); }} disabled={busy !== null}><ClipboardCheck size={18} />Проверить и утвердить</button>
              <button className="secondary-button" onClick={() => { setFormError(""); setModal("reject"); }} disabled={busy !== null}>Отклонить</button>
            </div>
          </section>
        )}

        {item.status === "approved" && (
          <section className="decision-section decision-section--approved">
            <div className="decision-section__icon"><FileCheck2 size={24} /></div>
            <div>
              <p className="eyebrow">ДЕЙСТВИЕ В РАБОТЕ · {item.taskId}</p>
              <h2>Изменение передано владельцу</h2>
              <p>{item.approvedBy} утвердила план {item.approvedAt ? formatDate(item.approvedAt) : ""}. Для демонстрации следующего шага можно сразу запустить повторный автотест.</p>
            </div>
            {busy === "retest" ? (
              <div className="retest-progress" aria-live="polite">
                <LoaderCircle className="spin" size={20} />
                <div><strong>{runStage === 0 ? "Запускаем controls.retest" : "Связываем новое доказательство"}</strong><span>Изменений без журнала не будет</span></div>
              </div>
            ) : (
              <button className="primary-button" onClick={runRetest} disabled={busy !== null}><RotateCcw size={17} />Запустить повторный тест</button>
            )}
          </section>
        )}

        {item.status === "resolved" && (
          <section className="resolved-section">
            <div className="resolved-check"><CheckCircle2 size={30} /></div>
            <p className="eyebrow">ЦИКЛ ЗАКРЫТ</p>
            <h2>Эффективность контроля доказана</h2>
            <p>Retest пройден. Новое доказательство связано с исходным сигналом, утверждением и задачей {item.taskId}.</p>
            <div className="hash-row">
              <div><span>SHA-256</span><code>{item.evidenceHash}</code></div>
              <button className="icon-button" onClick={() => copyText(item.evidenceHash ?? "", "Хеш доказательства")} aria-label="Скопировать хеш доказательства"><Copy size={17} /></button>
            </div>
          </section>
        )}

        <section className="case-timeline">
          <div className="section-title-row">
            <div><p className="eyebrow">НЕИЗМЕНЯЕМЫЙ ЖУРНАЛ</p><h2>Ход операции</h2></div>
            <span className="mono count-label">{auditQuery.data?.length ?? 0} событий</span>
          </div>
          {auditQuery.isLoading && <div className="timeline-loading"><LoaderCircle className="spin" size={18} />Загружаем журнал</div>}
          {auditQuery.isError && <button className="secondary-button" onClick={() => auditQuery.refetch()}>Повторить загрузку журнала</button>}
          <div className="timeline-list">
            {latestEvents.map((event) => (
              <div className="timeline-event" key={event.id}>
                <span className={`timeline-node timeline-node--${event.actorType}`} />
                <div className="timeline-event__head"><strong>{event.action}</strong><time>{formatDate(event.createdAt)}</time></div>
                <div className="timeline-event__meta"><span>{event.actor}</span><code>{event.tool}</code></div>
                <p>{event.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Modal open={modal === "approve"} onClose={() => setModal(null)} title="Утвердить управляемое действие" description="Подтверждение откроет агенту только один scope: создание задачи. Рабочая конфигурация останется вне его доступа.">
        <div className="approval-summary">
          <span>{item.code}</span><strong>{item.actionTitle}</strong><p>{item.owner} · {item.service}</p>
        </div>
        <label className="form-field">Кто утверждает<input value={approver} onChange={(event) => setApprover(event.target.value)} autoComplete="name" /></label>
        <label className="check-field"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>Я проверил(а) доказательство, владельца и запрошенный scope. Понимаю, какое действие будет выполнено.</span></label>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="modal-actions"><button className="secondary-button" onClick={() => setModal(null)} disabled={busy === "approve"}>Вернуться</button><button className="primary-button" onClick={submitApproval} disabled={busy === "approve"}>{busy === "approve" ? <LoaderCircle className="spin" size={17} /> : <UserCheck size={17} />}Утвердить и создать задачу</button></div>
      </Modal>

      <Modal open={modal === "reject"} onClose={() => setModal(null)} title="Отклонить предложение" description="Причина попадёт в журнал вместе с идентичностью человека. Исходный сигнал не будет удалён.">
        <label className="form-field">Причина отклонения<textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Например: действие затрагивает смежный сервис, нужен дополнительный анализ" rows={4} /></label>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="modal-actions"><button className="secondary-button" onClick={() => setModal(null)} disabled={busy === "reject"}>Вернуться</button><button className="danger-button" onClick={submitRejection} disabled={busy === "reject"}>{busy === "reject" ? <LoaderCircle className="spin" size={17} /> : <XCircle size={17} />}Отклонить предложение</button></div>
      </Modal>
    </article>
  );
}
