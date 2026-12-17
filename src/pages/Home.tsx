import { useEffect, useMemo, useState } from "react";
import { Activity, CheckCircle2, ChevronRight, Clock3, LayoutDashboard, LoaderCircle, Menu, ScrollText, ShieldCheck, X } from "lucide-react";
import { Toaster } from "sonner";
import { trpc } from "@/providers/trpc";
import type { ViewName } from "@/types";
import { BrandMark } from "@/components/BrandMark";
import { CaseQueue } from "@/components/CaseQueue";
import { CaseDetail } from "@/components/CaseDetail";
import { AuditLog } from "@/components/AuditLog";
import { PoliciesView } from "@/components/PoliciesView";
import "../App.css";

const navigation = [
  { id: "operations" as const, label: "Центр действий", icon: LayoutDashboard },
  { id: "audit" as const, label: "Журнал вызовов", icon: ScrollText },
  { id: "policies" as const, label: "Политики", icon: ShieldCheck },
];

export default function Home() {
  const casesQuery = trpc.cases.list.useQuery();
  const [view, setView] = useState<ViewName>("operations");
  const [selectedId, setSelectedId] = useState<number>();
  const [mobileDetail, setMobileDetail] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const cases = useMemo(() => casesQuery.data ?? [], [casesQuery.data]);
  const selected = cases.find((item) => item.id === selectedId);

  useEffect(() => {
    if (!cases.length || selected) return;
    const preferred = cases.find((item) => item.status === "awaiting_approval") ?? cases[0];
    setSelectedId(preferred.id);
  }, [cases, selected]);

  const openCase = (id: number) => {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 1023px)").matches) setMobileDetail(true);
  };

  const chooseView = (next: ViewName) => {
    setView(next);
    setMobileNav(false);
    setMobileDetail(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const openFromAudit = (id: number) => {
    setView("operations");
    setSelectedId(id);
    window.scrollTo({ top: 0, behavior: "instant" });
    if (window.matchMedia("(max-width: 1023px)").matches) setMobileDetail(true);
  };

  const awaiting = cases.filter((item) => item.status === "awaiting_approval").length;
  const active = cases.filter((item) => !["resolved", "rejected"].includes(item.status)).length;
  const resolved = cases.filter((item) => item.status === "resolved").length;
  const averageRisk = cases.length ? Math.round(cases.reduce((sum, item) => sum + item.riskScore, 0) / cases.length) : 0;

  return (
    <div className="app-shell">
      <Toaster position="bottom-right" theme="dark" toastOptions={{ className: "srgc-toast" }} />
      <aside className={`sidebar ${mobileNav ? "is-open" : ""}`}>
        <div className="sidebar-top"><BrandMark /><button className="icon-button sidebar-close" onClick={() => setMobileNav(false)} aria-label="Закрыть меню"><X size={20} /></button></div>
        <div className="environment-label"><span className="live-dot" />PRODUCTION · RU-CENTRAL</div>
        <nav className="main-nav" aria-label="Основная навигация">
          <span className="nav-caption">КОНТУР УПРАВЛЕНИЯ</span>
          {navigation.map((item) => {
            const Icon = item.icon;
            return <button key={item.id} className={view === item.id ? "is-active" : ""} onClick={() => chooseView(item.id)} aria-current={view === item.id ? "page" : undefined}><Icon size={19} /><span>{item.label}</span>{item.id === "operations" && awaiting > 0 && <b>{awaiting}</b>}<ChevronRight size={15} /></button>;
          })}
        </nav>
        <div className="sidebar-spacer" />
        <div className="gateway-status">
          <div className="gateway-status__head"><Activity size={17} /><strong>MCP Gateway</strong><span>online</span></div>
          <div className="gateway-status__line"><span>Read-only</span><code>default</code></div>
          <div className="gateway-status__line"><span>Write scope</span><code>approval</code></div>
          <div className="gateway-status__foot"><span className="live-dot" />4 коннектора в контуре</div>
        </div>
        <div className="sidebar-user"><span className="user-avatar">ЕЛ</span><div><strong>Екатерина Лемдясова</strong><small>CISO · approver</small></div></div>
      </aside>
      {mobileNav && <button className="sidebar-backdrop" onClick={() => setMobileNav(false)} aria-label="Закрыть меню" />}

      <div className="app-content">
        <header className="mobile-header">
          <button className="icon-button" onClick={() => setMobileNav(true)} aria-label="Открыть меню"><Menu size={21} /></button>
          <BrandMark compact />
          <span className="mobile-env"><span className="live-dot" />LIVE</span>
        </header>
        <main>
          {casesQuery.isLoading && <div className="page-loading page-loading--full"><LoaderCircle className="spin" size={28} /><strong>Подключаем контур SRGC</strong><span>Загружаем контроли и доказательства</span></div>}
          {casesQuery.isError && <div className="error-state error-state--full"><ShieldCheck size={32} /><h1>Контур временно недоступен</h1><p>Не удалось получить данные. Состояние не потеряно — повторите подключение.</p><button className="primary-button" onClick={() => casesQuery.refetch()}>Повторить подключение</button></div>}
          {!casesQuery.isLoading && !casesQuery.isError && view === "operations" && (
            <div className="operations-view">
              <header className="operations-heading">
                <div><p className="eyebrow">DECISION INTELLIGENCE · CONTINUOUS CONTROLS</p><h1>Центр управляемых действий</h1><p>От failed control до задачи, повторного теста и доказательства — с человеком на критичном шаге.</p></div>
                <div className="demo-label"><span className="live-dot" /><div><strong>Демо-контур</strong><small>Данные сохраняются в базе</small></div></div>
              </header>
              <section className="metrics-strip" aria-label="Сводка контура">
                <div><span>АКТИВНЫЕ СИГНАЛЫ</span><strong>{String(active).padStart(2, "0")}</strong><small><Activity size={14} />в рабочем контуре</small></div>
                <div><span>НУЖНО РЕШЕНИЕ</span><strong className="amber-text">{String(awaiting).padStart(2, "0")}</strong><small><Clock3 size={14} />агент остановлен</small></div>
                <div><span>ДОКАЗАНО</span><strong className="mint-text">{String(resolved).padStart(2, "0")}</strong><small><CheckCircle2 size={14} />retest пройден</small></div>
                <div><span>СРЕДНИЙ РИСК</span><strong>{averageRisk}<sup>/100</sup></strong><small>по текущей выборке</small></div>
              </section>
              <div className="workspace-grid">
                <CaseQueue cases={cases} selectedId={selectedId} onSelect={openCase} />
                <div className="desktop-detail">
                  {selected ? <CaseDetail item={selected} /> : <div className="empty-state"><LayoutDashboard size={28} /><strong>Выберите сигнал</strong><p>Здесь появится доказательство и доступное действие.</p></div>}
                </div>
              </div>
            </div>
          )}
          {!casesQuery.isLoading && !casesQuery.isError && view === "audit" && <AuditLog onOpenCase={openFromAudit} />}
          {!casesQuery.isLoading && !casesQuery.isError && view === "policies" && <PoliciesView />}
        </main>
      </div>

      {mobileDetail && selected && view === "operations" && (
        <div className="mobile-detail-overlay"><CaseDetail item={selected} onClose={() => setMobileDetail(false)} /></div>
      )}
    </div>
  );
}
