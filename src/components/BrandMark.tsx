export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? "brand--compact" : ""}`} aria-label="SRGC Action Gate">
      <span className="brand-radar" aria-hidden="true">
        <span className="brand-radar__ring" />
        <span className="brand-radar__sweep" />
        <span className="brand-radar__core" />
      </span>
      <span className="brand-wordmark">
        <strong>SRGC</strong>
        {!compact && <span>ACTION GATE</span>}
      </span>
    </div>
  );
}
