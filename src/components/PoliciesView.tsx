import { useState } from "react";
import { Bot, Check, ChevronRight, Copy, Database, Eye, FileCheck2, LockKeyhole, ShieldCheck, UserCheck, Workflow } from "lucide-react";
import { toast } from "sonner";

const policies = [
  {
    id: "POL-001",
    title: "Read-only по умолчанию",
    description: "Новый агент получает только чтение ресурсов. Любой tool записи требует отдельного явного scope.",
    code: "default_scope = read-only\nwrite_scope = deny",
    icon: Eye,
  },
  {
    id: "POL-002",
    title: "Approval для критичных действий",
    description: "Создание задачи, изменение риска или запуск remediation останавливается до решения уполномоченного человека.",
    code: "if severity in [critical, high]:\n  require human_approval",
    icon: UserCheck,
  },
  {
    id: "POL-003",
    title: "Полная атрибуция вызовов",
    description: "В журнал попадают пользователь, идентичность агента, версия tool, scope, время и результат каждого вызова.",
    code: "trace = user → agent → tool → result\nretention = immutable",
    icon: FileCheck2,
  },
  {
    id: "POL-004",
    title: "DLP на границе MCP",
    description: "Секреты и незапрошенные поля отсекаются до передачи контекста модели и перед выполнением записи.",
    code: "input: redact(secrets)\noutput: enforce(schema)",
    icon: LockKeyhole,
  },
];

const policyDocument = JSON.stringify({ gateway: "srgc-mcp-prod", defaultScope: "read-only", criticalWrites: "human_approval", attribution: ["user", "agent", "tool", "result"], dlp: true }, null, 2);

export function PoliciesView() {
  const [expanded, setExpanded] = useState<string | null>("POL-002");
  const copyPolicy = async () => {
    try {
      await navigator.clipboard.writeText(policyDocument);
      toast.success("Политика скопирована в JSON");
    } catch {
      toast.error("Буфер обмена недоступен");
    }
  };
  return (
    <section className="policies-view">
      <div className="view-heading">
        <div><p className="eyebrow">GUARDRAILS BEFORE AUTONOMY</p><h1>Политики действий</h1><p>Ограничения применяются на MCP Gateway, а не на честном слове агента.</p></div>
        <button className="secondary-button" onClick={copyPolicy}><Copy size={17} />Скопировать JSON</button>
      </div>
      <div className="policy-flow" aria-label="Контур выполнения действия">
        <div><span><UserCheck size={20} /></span><strong>Человек</strong><small>CISO · владелец риска</small></div><ChevronRight className="policy-flow__arrow" />
        <div><span><Bot size={20} /></span><strong>AI-агент</strong><small>Отдельная идентичность</small></div><ChevronRight className="policy-flow__arrow" />
        <div className="is-highlighted"><span><ShieldCheck size={20} /></span><strong>MCP Gateway</strong><small>RBAC · DLP · approval</small></div><ChevronRight className="policy-flow__arrow" />
        <div><span><Database size={20} /></span><strong>SRGC</strong><small>Контроли · доказательства</small></div>
      </div>
      <div className="policies-layout">
        <div className="policy-list">
          {policies.map((policy) => {
            const Icon = policy.icon;
            const isOpen = expanded === policy.id;
            return (
              <article className={`policy-item ${isOpen ? "is-open" : ""}`} key={policy.id}>
                <button onClick={() => setExpanded(isOpen ? null : policy.id)} aria-expanded={isOpen}>
                  <span className="policy-icon"><Icon size={20} /></span>
                  <span className="policy-title"><small>{policy.id}</small><strong>{policy.title}</strong></span>
                  <span className="policy-state"><i />Активна</span>
                  <ChevronRight className="policy-chevron" size={18} />
                </button>
                {isOpen && <div className="policy-body"><p>{policy.description}</p><pre>{policy.code}</pre></div>}
              </article>
            );
          })}
        </div>
        <aside className="agent-identity">
          <p className="eyebrow">ПРИМЕР ИДЕНТИЧНОСТИ</p>
          <div className="identity-name"><span><Workflow size={23} /></span><div><h2>srgc-action-agent</h2><p>Агент устранения · v1.8.2</p></div></div>
          <dl>
            <div><dt>Идентификатор</dt><dd><code>agt_7f2c_01</code></dd></div>
            <div><dt>Авторизация</dt><dd>OAuth / EMA</dd></div>
            <div><dt>Режим</dt><dd><span className="mint-text">Least privilege</span></dd></div>
          </dl>
          <div className="scope-list">
            <span>РАЗРЕШЕНО</span>
            <p><Check size={14} />controls.read</p><p><Check size={14} />evidence.read</p><p><Check size={14} />itsm.create_task*</p>
            <small>* только после approval</small>
          </div>
          <div className="scope-list scope-list--denied">
            <span>ЗАПРЕЩЕНО</span>
            <p><LockKeyhole size={14} />iam.update_policy</p><p><LockKeyhole size={14} />risks.bulk_write</p><p><LockKeyhole size={14} />secrets.read</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
