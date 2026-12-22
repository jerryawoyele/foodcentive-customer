import { Icon } from "./ui";
import { useState } from "react";
import {
  api,
  CopyCode,
  Details,
  Form,
  type Account,
  type Campaign,
} from "./ui";
function Issue({ item, token }: { item: Campaign; token: string }) {
  const [code, setCode] = useState("");
  return (
    <article>
      <Details item={item} />
      {item.paused ? (
        <p>Paused by administrator</p>
      ) : (
        <details>
          <summary>Verify a paid purchase</summary>
          <Form
            submit={async (values) => {
              setCode("");
              setCode(
                (
                  await api<{ code: string }>(
                    "issue",
                    { id: item.id, ...values },
                    token,
                  )
                ).code,
              );
            }}
          >
            <label>
              Paid receipt number
              <input
                required
                name="receipt"
                maxLength={64}
                onChange={() => setCode("")}
              />
            </label>
            <button>Issue purchase code</button>
          </Form>
          {code && (
            <div role="status">
              Give this code only to the diner{" "}
              <CopyCode key={code} value={code} />
            </div>
          )}
        </details>
      )}
    </article>
  );
}
export default function Owner() {
  const [session, setSession] = useState<{ token: string; account: Account }>();
  async function load(token: string) {
    const account = await api<Account>("dashboard", {}, token);
    setSession({ token, account });
  }
  if (!session)
    return (
      <div className="column account owner-login">
        <article className="signin">
          <Form submit={({ key }) => load(key.trim())}>
            <span className="badge-icon">
              <Icon name="Key" />
            </span>
            <div className="eyebrow">Restaurant dashboard</div>
            <h1>
              Welcome <em>back.</em>
            </h1>
            <p>Use the private key you saved when you registered.</p>
            <label>
              Private restaurant key
              <input
                type="password"
                name="key"
                required
                autoComplete="current-password"
              />
            </label>
            <button>Sign in</button>
            <p>
              New here? <a href="/restaurant">Register your restaurant</a>
            </p>
          </Form>
        </article>
      </div>
    );
  const { token, account: d } = session;
  return (
    <div className="column">
      <section className="banner">
        <div className="eyebrow">
          {d.area} · {d.ref}
        </div>
        <h1>{d.restaurant}</h1>
        <a href="/dashboard">Sign out</a>
      </section>
      {d.approved === -1 ? (
        <article>
          This restaurant application was rejected. Campaign access is closed.
        </article>
      ) : !d.approved ? (
        <article>
          Awaiting restaurant verification. Sign in again after approval.
        </article>
      ) : (
        <>
          <article className="create-panel">
            <details open={!d.campaigns.length}>
              <summary>Create campaign</summary>
              <Form
                submit={async (values) => {
                  await api("create", values, token);
                  await load(token);
                }}
              >
                <p>Both dates are included, in Lagos time.</p>
                <label>
                  Campaign title
                  <input name="title" maxLength={80} required />
                </label>
                <label>
                  Reward and eligibility rules
                  <textarea name="terms" maxLength={500} required />
                </label>
                <div className="pair">
                  <label>
                    Start
                    <input type="date" name="start" required />
                  </label>
                  <label>
                    End
                    <input type="date" name="end" required />
                  </label>
                </div>
                <button>Publish campaign</button>
              </Form>
            </details>
          </article>
          <h2>Campaigns ({d.campaigns.length})</h2>
          {d.campaigns.map((c) => (
            <Issue item={c} token={token} key={c.id} />
          ))}
          <h2>Video entries ({d.entries.length})</h2>
          {!d.entries.length && (
            <p className="empty">
              New submissions will appear here for review.
            </p>
          )}
          <p>
            Confirm the creator, restaurant and original publication date before
            approving.
          </p>
          <Form submit={() => load(token)}>
            <button className="secondary">Refresh entries</button>
          </Form>
          {d.entries.map((e) => (
            <article key={e.id}>
              <div className="eyebrow">{e.status}</div>
              <h3>{e.title}</h3>
              <p>
                {e.start} – {e.end}
                <br />
                Receipt {e.receipt} · {e.email}
              </p>
              <a target="_blank" rel="noreferrer" href={e.url}>
                Original video ↗
              </a>{" "}
              · Reported date {e.published}
              {e.status === "Pending" && (
                <Form
                  submit={async (_, status) => {
                    await api("review", { id: e.id, status }, token);
                    await load(token);
                  }}
                >
                  <button value="Approved">Verified · Approve</button>
                  <button className="secondary" value="Rejected">
                    Reject
                  </button>
                </Form>
              )}
            </article>
          ))}
        </>
      )}
    </div>
  );
}
