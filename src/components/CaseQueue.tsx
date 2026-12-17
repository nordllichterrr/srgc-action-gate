import { useMemo, useState } from "react";
import { CheckCircle2, Clock3, Search, ShieldAlert } from "lucide-react";
import { formatSla, statusLabels } from "@/lib/format";
import type { ControlCase } from "@/types";
import { SeverityBadge, StatusBadge } from "./StatusBadge";

type Filter = "active" | "awaiting_approval" | "resolved" | "all";

const filterLabels: Array<{ id: Filter; label: string }> = [
  { id: "active", label: "Активные" },
  { id: "awaiting_approval", label: "На решении" },
  { id: "resolved", label: "Закрытые" },
  { id: "all", label: "Все" },
];

export function CaseQueue({
  cases,
  selectedId,
  onSelect,
}: {
  cases: ControlCase[];
  selectedId?: number;
  onSelect: (id: number) => void;
}) {
  const [filter, setFilter] = useState<Filter>("active");
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("ru");
    return cases.filter((item) => {
      const matchesFilter = filter === "all"
        || (filter === "active" && !["resolved", "rejected"].includes(item.status))
        || item.status === filter;
      const matchesSearch = !query || `${item.code} ${item.title} ${item.service} ${item.owner}`.toLocaleLowerCase("ru").includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [cases, filter, search]);

  const countFor = (id: Filter): number => {
    if (id === "all") return cases.length;
    if (id === "active") return cases.filter((item) => !["resolved", "rejected"].includes(item.status)).length;
    return cases.filter((item) => item.status === id).length;
  };

  return (
    <section className="queue-panel" aria-label="Очередь отклонений">
      <div className="panel-heading queue-heading">
        <div>
          <p className="eyebrow">CONTROL SIGNALS</p>
          <h2>Очередь действий</h2>
        </div>
        <span className="count-label">{filtered.length}</span>
      </div>
      <label className="search-field">
        <Search size={17} aria-hidden="true" />
        <span className="sr-only">Поиск по контролям</span>
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Код, сервис или владелец" />
        {search && <button onClick={() => setSearch("")} aria-label="Очистить поиск">×</button>}
      </label>
      <div className="queue-filters" role="group" aria-label="Фильтр очереди">
        {filterLabels.map((item) => (
          <button key={item.id} className={filter === item.id ? "is-active" : ""} onClick={() => setFilter(item.id)} aria-pressed={filter === item.id}>
            {item.label}<span>{countFor(item.id)}</span>
          </button>
        ))}
      </div>
      <div className="queue-list">
        {filtered.map((item) => (
          <button key={item.id} className={`queue-item ${selectedId === item.id ? "is-selected" : ""}`} onClick={() => onSelect(item.id)} aria-pressed={selectedId === item.id}>
            <span className="queue-item__top">
              <span className="mono code-label">{item.code}</span>
              <SeverityBadge severity={item.severity} />
            </span>
            <strong>{item.title}</strong>
            <span className="queue-item__service">{item.service}</span>
            <span className="queue-item__meta">
              <StatusBadge status={item.status} />
              <span className={new Date(item.slaDueAt).getTime() < Date.now() && item.status !== "resolved" ? "sla is-late" : "sla"}>
                {item.status === "resolved" ? <CheckCircle2 size={14} /> : item.status === "awaiting_approval" ? <ShieldAlert size={14} /> : <Clock3 size={14} />}
                {formatSla(item.slaDueAt, item.status)}
              </span>
            </span>
          </button>
        ))}
        {!filtered.length && (
          <div className="empty-state">
            <Search size={24} />
            <strong>Сигналов не найдено</strong>
            <p>Измените запрос или выберите другой статус.</p>
            <button className="text-button" onClick={() => { setSearch(""); setFilter("all"); }}>Показать все контроли</button>
          </div>
        )}
      </div>
      <div className="queue-legend">
        <span><span className="legend-line legend-line--cyan" />{statusLabels.new}</span>
        <span><span className="legend-line legend-line--amber" />Требует человека</span>
      </div>
    </section>
  );
}
