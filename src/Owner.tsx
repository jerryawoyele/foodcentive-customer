import "./merchant.css";
import { WatchVideo } from "./Browse";
import { Spending } from "./Budget";
import { useState, useContext, useEffect } from "react";
import { api, Form, Details, PageSkeleton, type Account } from "./ui";
import { Customer } from "./Customer";

import { Creator, Proof } from "./CampaignTools";
type Store = Pick<Account, "restaurant" | "ref" | "area" | "approved">;
export default function Owner() {
  const campaigns = location.pathname === "/restaurant-campaigns";
  const { user } = useContext(Customer);
  const [loading, wait] = useState(true);
  const [stores, set] = useState<Store[]>([]),
    [error, fail] = useState(""),
    [account, open] = useState<Account>(),
    [key, setKey] = useState(""),
    [notice, say] = useState("");
  useEffect(() => {
    if (user?.business)
      api<{ stores: Store[] }>("stores")
        .then(async (r) => {
          set(r.stores);
          const selected = r.stores.find(
            (s) => s.ref === new URLSearchParams(location.search).get("store"),
          );
          if (selected || r.stores.length === 1)
            await show((selected || r.stores[0]).ref);
        })
        .catch((e) => fail(String(e)))
        .finally(() => wait(false));
  }, [user]);
  async function show(ref: string, k = "") {
    open(await api<Account>("dashboard", { ref }, k));
    setKey(k);
  }
  async function act(route: string, v: object) {
    await api(route, { ...v, ref: account!.ref }, key);
    await show(account!.ref, key);
    say(route === "create" ? "Campaign published." : "Review saved.");
  }
  if (!user?.business || loading) return <PageSkeleton kind="workspace" />;
  return (
    <div className="column">
      {!account ? (
        <>
          <section className="banner">
            <div className="eyebrow">Restaurant workspace</div>
            <h1>{campaigns ? "Campaigns" : "Dashboard"}</h1>
            <p>
              {stores.length} {stores.length === 1 ? "location" : "locations"} ·{" "}
              {stores.filter((s) => s.approved === 1).length} approved ·{" "}
              {stores.filter((s) => s.approved === 0).length} pending
            </p>
            {campaigns && stores.length > 0 ? (
              <p>Choose a location to see its campaigns.</p>
            ) : (
              <button
                className="complete-onboarding"
                onClick={() => location.assign("/restaurant?new=1")}
              >
                Complete Onboarding
              </button>
            )}
          </section>{" "}
          {error && <p role="alert">{error}</p>}
          {stores.map((s) => (
            <article key={s.ref}>
              <h2>{s.restaurant}</h2>
              <p>
                {s.area} ·{" "}
                {s.approved === 1
                  ? "Approved"
                  : s.approved === 0
                    ? "Pending"
                    : "Rejected"}
              </p>
              <Form submit={() => show(s.ref)}>
                <button>
                  {campaigns ? "View campaigns →" : "Manage location →"}
                </button>
              </Form>
            </article>
          ))}
        </>
      ) : (
        <>
          <button
            className="dismiss"
            onClick={() => {
              open(undefined);
              say("");
            }}
          >
            ← All restaurants
          </button>
          <section className="banner">
            <h1>{account.restaurant}</h1>
            {account.area} · {account.campaigns.length} campaigns ·{" "}
            {account.proofs.length} receipts pending · {account.entries.length}{" "}
            videos
          </section>
          {!campaigns && <Overview key={account.ref} account={account} />}
          {notice && <p role="status">{notice}</p>}
          {account.approved !== 1 ? (
            <p>
              {account.approved === 0
                ? "Awaiting approval"
                : "Application rejected"}
            </p>
          ) : (
            <>
              {campaigns ? (
                <>
                  <Creator save={(v) => act("create", v)} />
                  {!account.campaigns.length && (
                    <article>
                      No campaigns yet. Create your first brief above.
                    </article>
                  )}
                  {account.campaigns.map((c) => (
                    <article key={c.id}>
                      <div className="eyebrow">
                        {c.paused
                          ? "Paused"
                          : new Date(Date.now() + 3600000)
                                .toISOString()
                                .slice(0, 10) > c.end
                            ? "Ended"
                            : new Date(Date.now() + 3600000)
                                  .toISOString()
                                  .slice(0, 10) < c.start
                              ? "Scheduled"
                              : "Active"}
                      </div>
                      <Details item={c} />
                      <Spending item={c} refresh={() => show(account.ref)} />
                    </article>
                  ))}
                </>
              ) : (
                <>
                  <a
                    className="jump-link"
                    href={"/restaurant-campaigns?store=" + account.ref}
                  >
                    Manage campaigns →
                  </a>
                  <h2>Receipt review</h2>
                  <p>
                    Check the restaurant, purchase date and transaction against
                    your records. Approve only matching, unused receipts.
                  </p>
                  {account.proofs.map((p) => (
                    <article key={p.code}>
                      <h3>{p.title}</h3>Campaign {p.start} – {p.end}
                      <p>Purchase date · {p.purchased}</p>
                      <Proof code={p.code} store={account.ref} keyValue={key} />
                      <Form
                        submit={(_, status) =>
                          act("proof-review", { code: p.code, status })
                        }
                      >
                        <button value="Approved">Approve receipt</button>
                        <button className="dismiss" value="Rejected">
                          Reject
                        </button>
                      </Form>
                    </article>
                  ))}

                  <details className="creator">
                    <summary>
                      Video submissions ({account.entries.length})
                    </summary>
                    {account.entries.map((e) => (
                      <article key={e.id}>
                        <h3>
                          {e.title} · {e.status}
                        </h3>
                        <WatchVideo
                          video={{
                            ...e,
                            restaurant: account.restaurant,
                            area: account.area,
                          }}
                        >
                          Watch video
                        </WatchVideo>
                        <p>
                          {e.email} · {e.published}
                        </p>
                        {e.status === "Pending" && (
                          <Form
                            submit={(_, status) =>
                              act("review", { id: e.id, status })
                            }
                          >
                            <button value="Approved">Approve video</button>
                            <button className="dismiss" value="Rejected">
                              Reject
                            </button>
                          </Form>
                        )}
                      </article>
                    ))}
                  </details>
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function Overview({ account: a }: { account: Account }) {
  const [stats, set] = useState<{
    meals: number;
    requests: number;
    linked: number;
    available: number;
  }>();
  const [error, fail] = useState("");
  useEffect(() => {
    api<NonNullable<typeof stats>>("shop", { op: "overview", ref: a.ref })
      .then(set)
      .catch((e) => fail(String(e)));
  }, [a.ref]);
  return (
    <section className="merchant mc-stack" style={{ marginBlock: 24 }}>
      <div className="mc-metrics">
        {[
          ["Meals", stats?.meals, "/menu"],
          ["Requests", stats?.requests, "/restaurant-orders"],
          ["Campaigns", a.campaigns.length, "/restaurant-campaigns"],
          ["Videos", a.entries.length, "/menu"],
        ].map(([label, n, url]) => (
          <a key={label} href={url + "?store=" + a.ref}>
            <small>{label}</small>
            <b>{n ?? "…"}</b>
          </a>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <article className="mc-stack">
        <h2>Storefront</h2>
        {stats && (
          <span>
            {stats.available} available meals · {stats.linked} linked videos
          </span>
        )}
        <div className="mc-chips">
          <a className="jump-link" href={"/menu?store=" + a.ref}>
            Manage meals →
          </a>
          <a className="jump-link" href={"/restaurant?store=" + a.ref}>
            Edit profile
          </a>
          <a
            className="jump-link"
            href={"/restaurant?store=" + a.ref + "&preview=1"}
          >
            Preview ↗
          </a>
        </div>
        {a.approved === 1 && (
          <a href={"/discover?restaurant=" + a.ref}>View public restaurant ↗</a>
        )}
      </article>
    </section>
  );
}
