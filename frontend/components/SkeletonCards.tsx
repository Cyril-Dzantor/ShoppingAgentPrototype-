export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div className="listings">
      <div className="listings__header">
        <span className="listings__title">Searching…</span>
      </div>
      <div className="loading-status">
        <span className="loading-dot" />
        <span>Searching Jumia Ghana and Jiji Ghana…</span>
      </div>
      <div className="listings__grid">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="skeleton-card">
            <div className="skeleton-card__media" />
            <div className="skeleton-card__body">
              <div className="skeleton-line skeleton-line--w30" />
              <div className="skeleton-line skeleton-line--w80 skeleton-line--h14" />
              <div className="skeleton-line skeleton-line--h18" style={{ width: "50%" }} />
              <div className="skeleton-line skeleton-line--w60" />
              <div className="skeleton-line skeleton-line--w40" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
