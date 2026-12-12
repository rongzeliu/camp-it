interface SkeletonBarProps {
  width?: string;
  height?: string;
  pill?: boolean;
  style?: React.CSSProperties;
}

function Bar({ width = "100%", height = "1rem", pill = false, style }: SkeletonBarProps) {
  return (
    <span
      className={pill ? "skeleton skeleton-pill" : "skeleton"}
      style={{ width, height, ...style }}
    />
  );
}

export function HomeSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading camps">
      <div style={{ marginBottom: "1.5rem", display: "flex", flexDirection: "column", gap: "0.55rem" }}>
        <Bar width="7rem" height="0.8rem" />
        <Bar width="12rem" height="2rem" />
        <Bar width="26rem" height="1rem" style={{ maxWidth: "100%" }} />
      </div>

      <div className="home-grid">
        <div className="home-col">
          <section>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <Bar width="8rem" height="1.25rem" />
              <Bar width="2.2rem" height="1.4rem" pill />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                    paddingBottom: i < 2 ? "0.85rem" : 0,
                    borderBottom: i < 2 ? "1px solid var(--border)" : "none",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", flex: 1 }}>
                    <Bar width="55%" height="1.1rem" />
                    <Bar width="40%" height="0.85rem" />
                  </div>
                  <Bar width="5.5rem" height="2rem" />
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="home-col">
          <section style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <Bar width="9.5rem" height="1.25rem" />
            <Bar width="75%" height="0.9rem" />
            <Bar width="100%" height="2.45rem" />
            <Bar width="100%" height="2.45rem" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.55rem" }}>
              <Bar width="100%" height="2.45rem" />
              <Bar width="100%" height="2.45rem" />
            </div>
            <Bar width="100%" height="2.45rem" />
          </section>
        </div>
      </div>
    </main>
  );
}

export function CampDetailSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading camp">
      <div style={{ marginBottom: "1.25rem" }}>
        <Bar width="24rem" height="2.75rem" style={{ maxWidth: "100%", borderRadius: "12px" }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem", marginBottom: "1.25rem" }}>
        <Bar width="7rem" height="0.8rem" />
        <Bar width="16rem" height="2.1rem" style={{ maxWidth: "100%" }} />
        <div style={{ display: "flex", gap: "0.55rem", marginTop: "0.2rem" }}>
          <Bar width="6.5rem" height="1.6rem" pill />
          <Bar width="9rem" height="1.6rem" pill />
        </div>
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "0.8rem" }}>
        <Bar width="7rem" height="1.25rem" />
        <Bar width="100%" height="2.45rem" />
        <Bar width="45%" height="1.1rem" />
      </section>

      <div className="camp-setup-grid">
        {[0, 1, 2, 3].map((i) => (
          <section key={i} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <Bar width="6rem" height="1.2rem" />
            <Bar width="100%" height="2.45rem" />
            <Bar width="60%" height="1rem" />
            <Bar width="50%" height="1rem" />
          </section>
        ))}
      </div>
    </main>
  );
}

export function SubpageSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading">
      <div style={{ marginBottom: "1.25rem" }}>
        <Bar width="24rem" height="2.75rem" style={{ maxWidth: "100%", borderRadius: "12px" }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem", marginBottom: "1.25rem" }}>
        <Bar width="7rem" height="0.8rem" />
        <Bar width="18rem" height="2rem" style={{ maxWidth: "100%" }} />
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
        <Bar width="10rem" height="1.2rem" />
        <Bar width="100%" height="2.4rem" />
        <Bar width="100%" height="2.4rem" />
        <Bar width="80%" height="2.4rem" />
      </section>
    </main>
  );
}
