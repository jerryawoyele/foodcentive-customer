type Page =
  | "profile"
  | "settings"
  | "discover"
  | "campaigns"
  | "detail"
  | "admin"
  | "workspace"
  | "restaurant"
  | "video";

function Bar({ shape = "" }: { shape?: string }) {
  return <span className={"sk " + shape} />;
}
function Lines() {
  return (
    <div className="sk-lines">
      <Bar shape="heading" />
      <Bar />
      <Bar shape="short" />
    </div>
  );
}
function Pills({ count }: { count: number }) {
  return (
    <div className="sk-pills">
      {Array.from({ length: count }, (_, i) => (
        <Bar key={i} shape="pill-shape" />
      ))}
    </div>
  );
}
function Tiles({ count = 4 }: { count?: number }) {
  return (
    <div className="campaign-list campaign-placeholders">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="campaign-tile">
          <Bar shape="tile-icon" />
          <div className="tile-content">
            <Lines />
            <Bar shape="progress" />
            <Bar shape="short" />
          </div>
        </div>
      ))}
    </div>
  );
}
function Clips() {
  return (
    <div className="clip-grid compact">
      {[1, 2, 3].map((i) => (
        <div className="clip-placeholder" key={i}>
          <span className="clip-frame" />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}
function ProfileShell() {
  const mode = sessionStorage.getItem("fc-profile");
  if (mode === "guest")
    return (
      <div className="column account">
        <Bar shape="manage-shape" />
        <article className="sk-login">
          <Bar shape="circle" />
          <h1>Your profile</h1>
          <p>Sign in to save videos and join campaigns.</p>
          <Bar shape="field" />
          <Bar shape="field" />
          <Bar shape="field" />
        </article>
      </div>
    );
  return (
    <div className="column social-home">
      {mode === "manager" && <Bar shape="manage-shape" />}
      <article className="identity">
        <Bar shape="cover" />
        <div className="persona">
          <Bar shape="monogram" />
          <div className="profile-actions">
            <Bar shape="pill-shape" />
            <Bar shape="circle" />
          </div>
        </div>
        <Bar shape="name" />
        <Bar shape="short" />
        <div className="counts">
          {["Videos", "Campaigns", "Saved"].map((i) => (
            <div className="sk-count" key={i}>
              <Bar />
              <small>{i}</small>
            </div>
          ))}
        </div>
      </article>
      {location.hash === "#campaigns" ? <Tiles count={2} /> : <Clips />}
    </div>
  );
}
function DiscoverShell({ venue }: { venue: boolean }) {
  return (
    <div className="directory">
      {venue ? (
        <section className="venue-card">
          <Lines />
          <Bar shape="venue-logo" />
        </section>
      ) : (
        <>
          <div className="discovery-top">
            <div className="search">
              <Bar shape="field" />
            </div>
          </div>
          <Pills count={7} />
          <Bar shape="section-title" />
          <div className="shops">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div className="sk-store" key={i}>
                <Bar shape="thumb" />
                <div className="sk-lines">
                  <Bar />
                  <Bar shape="short" />
                </div>
                <Bar shape="arrow" />
              </div>
            ))}
          </div>
        </>
      )}
      <div className="sort">
        <Bar shape="section-title" />
        <Bar shape="pill-shape" />
      </div>
      <div className="foods">
        {[1, 2, 3, 4].map((i) => (
          <article key={i}>
            <Bar shape="food" />
            <Lines />
          </article>
        ))}
      </div>
    </div>
  );
}
function Hero({ total = false }: { total?: boolean }) {
  return (
    <section className="banner campaign-hero">
      <div className="sk-lines">
        <Bar shape="short" />
        <Bar shape="title" />
        <Bar />
      </div>
      {total && <Bar shape="open-total" />}
    </section>
  );
}
function Panel({ form = false }: { form?: boolean }) {
  return (
    <article>
      <Lines />
      {form && (
        <>
          <Bar shape="field" />
          <Bar shape="field" />
        </>
      )}
    </article>
  );
}
function Layout({ kind }: { kind: Page }) {
  const venue = new URLSearchParams(location.search).has("restaurant");
  switch (kind) {
    case "profile":
      return <ProfileShell />;
    case "discover":
      return <DiscoverShell venue={venue} />;
    case "campaigns":
      return (
        <div className="campaign-board">
          {venue && <Bar shape="back" />}
          <Hero total />
          {!venue && <Pills count={3} />}
          <Tiles />
        </div>
      );
    case "detail":
      return (
        <div className="campaign-page">
          <div className="campaign-nav">
            <a
              className="back-link"
              href={
                new URLSearchParams(location.search).get("from") === "profile"
                  ? "/profile#campaigns"
                  : "/campaigns" + location.search
              }
            >
              ← Back to campaigns
            </a>
            <Bar shape="pill-shape" />
          </div>
          <Hero />
          <div className="campaign-columns">
            <article>
              <h2>Brief and reward terms</h2>
              <div className="campaign-poster" aria-hidden="true" />
              <Lines />
            </article>
            <Panel form />
          </div>
        </div>
      );
    case "settings":
      return (
        <div className="column settings">
          <a className="back-link" href="/profile">
            ← Profile
          </a>
          <h1>Account settings</h1>
          <Panel form />
          <Panel form />
          <Panel />
        </div>
      );
    case "admin":
      return (
        <div className="admin">
          <div className="admin-title">
            <div>
              <div className="eyebrow">FoodCentive · Admin</div>
              <h1>Dashboard</h1>
            </div>
            <Bar shape="circle" />
          </div>
          <div className="admin-tabs">
            {[1, 2, 3, 4, 5].map((i) => (
              <Bar shape="metric" key={i} />
            ))}
          </div>
          <Bar shape="field" />
          {[1, 2, 3].map((i) => (
            <article className="admin-row" key={i}>
              <Lines />
            </article>
          ))}
        </div>
      );
    case "workspace":
      return (
        <div className="column">
          <section className="banner">
            <div className="eyebrow">Restaurant workspace</div>
            <h1>
              {location.pathname === "/restaurant-campaigns"
                ? "Campaigns"
                : "Dashboard"}
            </h1>
            <Lines />
          </section>
          <Panel />
          <Panel />
        </div>
      );
    case "restaurant":
      return (
        <div className="column">
          <section className="banner">
            <div className="eyebrow">Restaurant profile</div>
            <Lines />
          </section>
          <Bar shape="manage-shape" />
          <Bar shape="manage-shape" />
        </div>
      );
    case "video":
      return <Bar shape="reel-shape" />;
  }
}
export function PageSkeleton({ kind }: { kind: Page }) {
  return (
    <div role="status" aria-label={"Loading " + kind} className="skeleton">
      <Layout kind={kind} />
    </div>
  );
}
export function TabSkeleton({ campaign = false }: { campaign?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Loading tab"
      className="skeleton profile-briefs"
    >
      {campaign ? <Tiles count={2} /> : <Clips />}
    </div>
  );
}
