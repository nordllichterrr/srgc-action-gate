import { useMemo, useState } from "react";
import { Bot, Download, FileClock, LoaderCircle, Search, ShieldCheck, User, Workflow } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import { downloadCsv, formatDate } from "@/lib/format";
import type { AuditEntry } from "@/types";

const actorLabels = { all: "Все участники", agent: "Агенты", human: "Люди", system: "Система" } as const;
type ActorFilter = keyof typeof actorLabels;

export function AuditLog({ onOpenCase }: { onOpenCase: (caseId: number) => void }) {
  const auditQuery = trpc.cases.audit.useQuery();
  const [actor, setActor] = useState<ActorFilter>("all");
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("ru");
    return (auditQuery.data ?? []).filter((event) => {
      const matchesActor = actor === "all" || event.actorType === actor;
      const haystack = `${event.caseCode} ${event.caseTitle} ${event.actor} ${event.action} ${event.tool} ${event.detail}`.toLocaleLowerCase("ru");
      return matchesActor && (!query || haystack.includes(query));
    });
  }, [actor, auditQuery.data, search]);

  const exportLog = () => {
    if (!filtered.length) return toast.info("Нет событий для экспорта");
    downloadCsv("srgc-audit-log.csv", [
      ["Дата", "Контроль", "Участник", "Тип", "Действие", "Tool", "Результат", "Детали"],
      ...filtered.map((event) => [formatDate(event.createdAt), event.caseCode, event.actor, event.actorType, event.action, event.tool, event.result, event.detail]),
    ]);
    toast.success("Журнал экспортирован", { description: `${filtered.length} событий в CSV.` });
  };

  return (
    <section className="audit-view">
      <div className="view-heading">
        <div><p className="eyebrow">ATTRIBUTION BY DESIGN</p><h1>Журнал вызовов</h1><p>Каждое событие связывает человека, агента, tool и результат. Здесь нет анонимных действий.</p></div>
        <button className="secondary-button" onClick={exportLog} disabled={!filtered.length}><Download size={17} />Экспорт CSV</button>
      </div>
      <div className="audit-assurance">
        <div><ShieldCheck size={20} /><span><strong>100%</strong> вызовов атрибутированы</span></div>
        <div><Workflow size={20} /><span><strong>0</strong> критичных записей без approval</span></div>
        <div><FileClock size={20} /><span><strong>{auditQuery.data?.length ?? "—"}</strong> событий в демо-контуре</span></div>
      </div>
      <div className="audit-toolbar">
        <label className="search-field audit-search"><Search size={17} /><span className="sr-only">Поиск по журналу</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск по агенту, tool или событию" />{search && <button onClick={() => setSearch("")} aria-label="Очистить поиск">×</button>}</label>
        <div className="audit-filters" role="group" aria-label="Фильтр участников">
          {(Object.keys(actorLabels) as ActorFilter[]).map((key) => <button key={key} className={actor === key ? "is-active" : ""} onClick={() => setActor(key)} aria-pressed={actor === key}>{actorLabels[key]}</button>)}
        </div>
      </div>
      {auditQuery.isLoading && <div className="page-loading"><LoaderCircle className="spin" size={24} /><span>Читаем неизменяемый журнал</span></div>}
      {auditQuery.isError && <div className="error-state"><strong>Журнал не загрузился</strong><p>Проверьте соединение с контуром и повторите запрос.</p><button className="primary-button" onClick={() => auditQuery.refetch()}>Повторить</button></div>}
      {!auditQuery.isLoading && !auditQuery.isError && (
        <div className="audit-table-wrap">
          <div className="audit-table-header" aria-hidden="true"><span>Время / контроль</span><span>Участник</span><span>Действие / tool</span><span>Результат</span></div>
          <div className="audit-rows">
            {filtered.map((event) => <AuditRow key={event.id} event={event} onOpenCase={onOpenCase} />)}
          </div>
          {!filtered.length && <div className="empty-state"><Search size={24} /><strong>События не найдены</strong><p>Сбросьте фильтры, чтобы увидеть весь журнал.</p><button className="text-button" onClick={() => { setActor("all"); setSearch(""); }}>Сбросить фильтры</button></div>}
        </div>
      )}
    </section>
  );
}

function AuditRow({ event, onOpenCase }: { event: AuditEntry; onOpenCase: (caseId: number) => void }) {
  return (
    <details className="audit-row">
      <summary>
        <span className="audit-time"><time>{formatDate(event.createdAt)}</time><button onClick={(clickEvent) => { clickEvent.preventDefault(); onOpenCase(event.caseId); }}>{event.caseCode}</button></span>
        <span className="audit-actor">{event.actorType === "agent" ? <Bot size={16} /> : event.actorType === "human" ? <User size={16} /> : <Workflow size={16} />}<span><strong>{event.actor}</strong><small>{event.actorType}</small></span></span>
        <span className="audit-action"><strong>{event.action}</strong><code>{event.tool}</code></span>
        <span className={`audit-result audit-result--${event.result}`}>{event.result === "success" ? "Успешно" : event.result === "blocked" ? "Approval" : "Событие"}</span>
      </summary>
      <div className="audit-detail"><span>КОНТЕКСТ ВЫЗОВА</span><p>{event.detail}</p><small>{event.caseTitle}</small></div>
    </details>
  );
}
