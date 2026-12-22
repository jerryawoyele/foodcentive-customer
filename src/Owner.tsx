import { useState, useContext, useEffect } from "react";
import { api, Form, Details, Loader, type Account } from "./ui";
import { Customer } from "./Customer";
import GoogleSignIn from "./GoogleSignIn";
import { Creator, Proof } from "./CampaignTools";
type Store = Pick<Account, "restaurant" | "ref" | "area" | "approved">;
export default function Owner() {
  const { user } = useContext(Customer);
  const [stores, set] = useState<Store[]>([]),
    [error, fail] = useState(""),
    [account, open] = useState<Account>(),
    [key, setKey] = useState(""),
    [notice, say] = useState("");
  useEffect(() => {
    if (user)
      api<{ stores: Store[] }>("stores")
        .then((r) => set(r.stores))
        .catch((e) => fail(String(e)));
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
  if (user === undefined) return <Loader />;
  return (
    <div className="column">
      {!account ? (
        <>
          <section className="banner">
            <div className="eyebrow">Restaurant dashboard</div>
            <h1>
              {user
                ? stores.length +
                  " restaurant" +
                  (stores.length === 1 ? "" : "s")
                : "Manage your restaurant"}
            </h1>
            {user && <a href="/restaurant">Register a restaurant →</a>}
          </section>
          {!user && (
            <article>
              <p>Continue with your restaurant’s Google account.</p>
              <GoogleSignIn />
            </article>
          )}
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
                <button>Manage location →</button>
              </Form>
            </article>
          ))}
          <details className="creator">
            <summary>Existing restaurant key</summary>
            <Form submit={(v) => show("", v.key)}>
              <label>
                Private key
                <input type="password" name="key" required />
              </label>
              <button>Open restaurant</button>
            </Form>
          </details>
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
          {notice && <p role="status">{notice}</p>}
          {account.approved !== 1 ? (
            <p>
              {account.approved === 0
                ? "Awaiting approval"
                : "Application rejected"}
            </p>
          ) : (
            <>
              <Creator save={(v) => act("create", v)} />
              <h2>Receipt review</h2>
              <p>
                Check the restaurant, purchase date and transaction against your
                records. Approve only matching, unused receipts.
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
                <summary>Campaigns ({account.campaigns.length})</summary>
                {account.campaigns.map((c) => (
                  <article key={c.id}>
                    <Details item={c} />
                    {c.paused && "Paused"}
                  </article>
                ))}
              </details>
              <details className="creator">
                <summary>Video submissions ({account.entries.length})</summary>
                {account.entries.map((e) => (
                  <article key={e.id}>
                    <h3>
                      {e.title} · {e.status}
                    </h3>
                    <a href={e.url} target="_blank" rel="noreferrer">
                      Watch video ↗
                    </a>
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
    </div>
  );
}
