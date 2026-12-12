interface SkeletonBarProps {
  width?: string;
  height?: string;
  style?: React.CSSProperties;
}

function Bar({ width = "100%", height = "16px", style }: SkeletonBarProps) {
  return <span className="skeleton" style={{ width, height, ...style }} />;
}

export function HomeSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading camps">
      <div style={{ marginBottom: "24px" }}>
        <Bar width="160px" height="28px" />
      </div>

      <div className="home-grid">
        <div className="home-col">
          <section>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <Bar width="112px" height="18px" />
              <Bar width="32px" height="20px" />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    paddingBottom: i < 2 ? "12px" : 0,
                    borderBottom: i < 2 ? "1px solid var(--border)" : "none",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: 1 }}>
                    <Bar width="55%" height="16px" />
                    <Bar width="40%" height="12px" />
                  </div>
                  <Bar width="84px" height="32px" />
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="home-col">
          <div className="panel" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <Bar width="140px" height="18px" />
            <Bar width="100%" height="36px" />
            <Bar width="100%" height="36px" />
            <Bar width="100%" height="48px" />
            <Bar width="100%" height="36px" />
          </div>
        </div>
      </div>
    </main>
  );
}

export function CampDetailSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading camp">
      <div style={{ marginBottom: "24px", paddingBottom: "12px", borderBottom: "1px solid var(--border)" }}>
        <Bar width="320px" height="20px" style={{ maxWidth: "100%" }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "24px" }}>
        <Bar width="220px" height="28px" style={{ maxWidth: "100%" }} />
        <div style={{ display: "flex", gap: "12px" }}>
          <Bar width="96px" height="20px" />
          <Bar width="128px" height="20px" />
        </div>
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <Bar width="112px" height="18px" />
        <Bar width="100%" height="36px" />
        <Bar width="45%" height="16px" />
      </section>

      <div className="camp-setup-grid">
        {[0, 1, 2, 3].map((i) => (
          <section key={i} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <Bar width="96px" height="18px" />
            <Bar width="100%" height="36px" />
            <Bar width="60%" height="14px" />
            <Bar width="50%" height="14px" />
          </section>
        ))}
      </div>
    </main>
  );
}

export function SubpageSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading">
      <div style={{ marginBottom: "24px", paddingBottom: "12px", borderBottom: "1px solid var(--border)" }}>
        <Bar width="320px" height="20px" style={{ maxWidth: "100%" }} />
      </div>

      <div style={{ marginBottom: "24px" }}>
        <Bar width="240px" height="28px" style={{ maxWidth: "100%" }} />
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <Bar width="144px" height="18px" />
        <Bar width="100%" height="36px" />
        <Bar width="100%" height="36px" />
        <Bar width="80%" height="36px" />
      </section>
    </main>
  );
}
