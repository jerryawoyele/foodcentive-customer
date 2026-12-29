import { WatchVideo } from "./Browse";
import { Inbox } from "./Info";
import { Spending } from "./Budget";
import Choice from "./Choice";
import { Creator, Proof } from "./CampaignTools";
import { PageSkeleton } from "./ui";
import { useState, useEffect, useContext, useRef } from "react";
import { Customer } from "./Customer";
import GoogleSignIn from "./GoogleSignIn";
import { api, Icon } from "./ui";
import "./admin.css";

const sections = [
  "restaurants",
  "customers",
  "campaigns",
  "videos",
  "events",
] as const;
type Section = (typeof sections)[number];
const titles = {
  restaurants: "Restaurants",
  customers: "Customers",
  campaigns: "Campaigns",
  videos: "Videos",
  events: "Activity",
};
type Row = {
  account_type: string;
  role_request: string;
  request_state: string;
  request_number: number;
  assisted?: boolean;
  address?: string;
  meals?: number;
  created_by?: number;
  id: number | string;
  restaurant: string;
  contact: string;
  area: string;
  email: string;
  phone: string;
  approved: number;
  name: string;
  suspended: boolean;
  submissions: number;
  likes: number;
  title: string;
  budget?: number;
  spent?: number;
  terms: string;
  start: string;
  end: string;
  paused: boolean;
  receipts: number;
  url: string;
  published: string;
  status: string;
  code: string;
  purchased: string;
  receipt: string;
  decision: string;
  created: string;
  category: string;
  target: string;
};
type Snapshot = Record<Section, Row[]> & {
  revision: string;
  actor: number;
  today: string;
};
type Change = {
  category: Section | "account";
  target: string | number;
  decision: string;
  previous: string | number | boolean;
  label: string;
};
const label = (s: string) => s[0].toUpperCase() + s.slice(1);
function status(tab: Section, r: Row, today: string) {
  switch (tab) {
    case "restaurants":
      return r.approved === 1
        ? "Approved"
        : r.approved === -1
          ? "Rejected"
          : "Pending";
    case "customers":
      return r.suspended ? "Suspended" : "Active";
    case "campaigns":
      return r.approved !== 1
        ? "Restricted"
        : r.paused
          ? "Paused"
          : r.start > today
            ? "Scheduled"
            : r.end < today
              ? "Ended"
              : "Active";
    case "videos":
      return r.status;
    case "events":
      return label(r.decision);
  }
}
const explanations: Record<string, string> = {
  restaurants:
    "Approval lists the restaurant and lets its team publish campaigns. Rejection hides its listing and stops new entries.",
  customers:
    "Suspension signs the customer out and hides their public videos. Restoring access lets them sign in again.",
  campaigns:
    "Pausing stops new entries and hides the campaign. Resuming makes it available during its scheduled dates.",
  videos:
    "Check the original creator, restaurant and publication date. Approved links can appear in Trending. Rejected links are hidden.",
};
export default function Admin() {
  const { user } = useContext(Customer);
  const [data, setData] = useState<Snapshot>(),
    [tab, setTab] = useState<Section>(
      location.hash === "#campaigns" ? "campaigns" : "restaurants",
    );
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All"),
    [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [change, setChange] = useState<Change>();
  const dialog = useRef<HTMLDialogElement>(null);

  const generation = useRef(0),
    pending = useRef(false),
    revision = useRef(""),
    [delayed, warn] = useState(false);
  async function load(action?: Change, background = false) {
    if (background && (pending.current || document.hidden)) return;
    const request = ++generation.current;
    pending.current = true;
    if (!background) {
      setBusy(true);
      setError("");
      setNotice("");
    }
    try {
      if (action) {
        await api("admin", action);
        setNotice(
          "Decision saved. Public pages may take up to 90 seconds to refresh.",
        );
        dialog.current?.close();
      }
      const snapshot = await api<Snapshot | { unchanged: true }>(
        "admin",
        background ? { revision: revision.current } : {},
      );
      if (request !== generation.current) return;
      if (!("unchanged" in snapshot)) {
        revision.current = snapshot.revision;
        setData(snapshot);
      }
      warn(false);
    } catch (e) {
      if (request !== generation.current) return;
      const message = e instanceof Error ? e.message : "Please retry.";
      if (
        message === "Administrator access required." ||
        message === "Please sign in."
      ) {
        location.reload();
        return;
      }
      warn(true);
      if (!background) {
        setError(message);
        dialog.current?.close();
      }
    } finally {
      if (request === generation.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    if (!user?.admin) return;
    void load();
    const sync = () => void load(undefined, true);
    const timer = setInterval(sync, 5000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [user?.admin]);
  if (user === undefined || (user?.admin && !data && !error))
    return <PageSkeleton kind="admin" />;
  if (!user?.admin)
    return (
      <section className="column account">
        <article className="google-profile">
          <div className="eyebrow">FoodCentive · Admin</div>
          <h1>Admin access</h1>
          {user ? (
            <>
              <p>This account doesn’t have admin access.</p>
            </>
          ) : (
            <>
              <p>Continue with your authorized Google account.</p>
              <GoogleSignIn />
            </>
          )}
        </article>
      </section>
    );
  const rows = data?.[tab] ?? [];
  const today = data?.today || "";
  const options = Array.from(new Set(rows.map((r) => status(tab, r, today))));
  if (filter !== "All" && !options.includes(filter)) options.push(filter);
  const matches = rows.filter(
    (r) =>
      (filter === "All" || status(tab, r, today) === filter) &&
      Object.values(r)
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const last = Math.max(0, Math.ceil(matches.length / 15) - 1),
    current = Math.min(page, last);
  function action(
    r: Row,
    decision: string,
    previous: Change["previous"],
    name: string,
  ) {
    return (
      <button
        disabled={busy}
        className={
          ["reject", "suspend", "pause"].includes(decision) ? "negative" : ""
        }
        onClick={() => {
          setChange({
            category: tab,
            target: r.id,
            decision,
            previous,
            label: name,
          });
          dialog.current?.showModal();
        }}
      >
        {label(decision)}
      </button>
    );
  }
  return (
    <div className="admin">
      <div className="admin-title">
        <div>
          <div className="eyebrow">FoodCentive · Admin</div>
          <h1>Dashboard</h1>
          <a className="jump-link" href="/restaurant">
            Switch to Restaurant →
          </a>
        </div>
        <div className="admin-sync">
          <small>{delayed ? "Reconnecting…" : "Auto-updates every 5s"}</small>
          <button
            className="sync-button"
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
            disabled={busy}
            onClick={() => load()}
          >
            <Icon name="Refresh" />
          </button>
        </div>
      </div>
      <Inbox />
      {data?.customers.some((r) => r.request_state === "pending") && (
        <section className="account-requests">
          <h2>Account change requests</h2>
          {data.customers
            .filter((r) => r.request_state === "pending")
            .map((r) => (
              <article className="admin-row" key={r.id}>
                <div>
                  <h3>{r.name}</h3>
                  <p>{r.email}</p>
                  <b>
                    {label(r.account_type)} → {label(r.role_request)}
                  </b>
                </div>
                <div className="decisions">
                  {["approve", "reject"].map((decision) => (
                    <button
                      disabled={busy || r.suspended || r.id === data.actor}
                      className={decision === "reject" ? "negative" : ""}
                      key={decision}
                      onClick={() => {
                        setChange({
                          category: "account",
                          decision,
                          target: r.id,
                          previous: r.request_number,
                          label: r.email + " → " + r.role_request,
                        });
                        dialog.current?.showModal();
                      }}
                    >
                      {label(decision)}
                    </button>
                  ))}
                </div>
              </article>
            ))}
        </section>
      )}
      <div className="admin-tabs">
        {sections.map((s) => (
          <button
            key={s}
            aria-pressed={tab === s}
            onClick={() => {
              setTab(s);
              setQuery("");
              setFilter("All");
              setPage(0);
              setNotice("");
            }}
          >
            {titles[s]}
            <strong>{data?.[s].length ?? "–"}</strong>
            {s === "restaurants" || s === "videos" ? (
              <small>
                {data?.[s].filter((r) => status(s, r, today) === "Pending")
                  .length ?? 0}{" "}
                pending
              </small>
            ) : s === "events" ? (
              <small>Latest 100</small>
            ) : (
              <small>
                {data?.[s].filter((r) => status(s, r, today) === "Active")
                  .length ?? 0}{" "}
                active
              </small>
            )}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {tab === "campaigns" && (
        <Creator
          social
          save={async (v) => {
            await api("social", v);
            await load();
            setNotice("Social campaign published.");
            setFilter("All");
            setQuery("");
            setPage(0);
          }}
        />
      )}
      <div className="admin-tools">
        <h2>{titles[tab]}</h2>
        <div className="search">
          <Icon name="Search" />
          <input
            type="search"
            placeholder={"Search " + titles[tab].toLowerCase()}
            aria-label="Search records"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <Choice
          label="Filter by status"
          value={filter}
          choose={(v) => {
            setFilter(v);
            setPage(0);
          }}
          options={[["All", "All statuses"], ...options.map((o) => [o, o])]}
        />{" "}
      </div>
      {data && !matches.length && (
        <p className="empty">
          {rows.length ? "No records match these filters." : "No records yet."}
        </p>
      )}
      {matches.slice(current * 15, current * 15 + 15).map((r) => {
        const state = status(tab, r, today);
        return (
          <article className="admin-row" key={tab + r.id}>
            <span className="state" data-state={state}>
              {state}
            </span>
            {tab === "restaurants" && (
              <>
                <div>
                  <h3>{r.restaurant}</h3>
                  {r.area} · {r.contact}
                  <p>
                    {r.address} · {r.meals || 0} meals
                  </p>
                  {r.assisted && <SourceMenu id={r.id} />}
                  <small>
                    {r.email} · {r.phone} · {r.id}
                  </small>
                </div>
                <div className="decisions">
                  {r.approved !== 1 &&
                    action(r, "approve", r.approved, r.restaurant)}
                  {r.approved !== -1 &&
                    action(r, "reject", r.approved, r.restaurant)}
                </div>
              </>
            )}
            {tab === "customers" && (
              <>
                <div>
                  <h3>{r.name}</h3>
                  {r.email}
                  <small>
                    {label(r.account_type)} · {r.submissions} submissions ·{" "}
                    {r.likes} likes
                  </small>
                </div>
                <div className="decisions">
                  {r.id === data?.actor
                    ? "Your account"
                    : action(
                        r,
                        r.suspended ? "restore" : "suspend",
                        r.suspended,
                        r.email,
                      )}
                </div>
              </>
            )}
            {tab === "campaigns" && (
              <>
                <div>
                  <h3>{r.title}</h3>
                  {r.restaurant} · {r.area}
                  <small>
                    {r.start} – {r.end} ·{" "}
                    {r.budget && (
                      <>₦{r.budget.toLocaleString("en-NG")} budget · </>
                    )}
                    {r.receipts} joins · {r.submissions} entries
                  </small>
                  <details>
                    <summary>Reward terms</summary>
                    {r.terms}
                  </details>
                  {r.created_by != null && r.created_by === data?.actor && (
                    <Creator
                      key={JSON.stringify(r)}
                      social
                      initial={{ ...r, id: Number(r.id) }}
                      save={async (v) => {
                        await api("social", v);
                        await load();
                        setNotice("Campaign updated.");
                      }}
                    />
                  )}
                  <Spending
                    item={{ ...r, id: Number(r.id) }}
                    refresh={() => load()}
                  />
                </div>
                <div className="decisions">
                  {action(r, r.paused ? "resume" : "pause", r.paused, r.title)}
                </div>
              </>
            )}
            {tab === "videos" && (
              <>
                <div>
                  <h3>
                    {r.restaurant} · {r.title}
                  </h3>
                  {r.email} · Receipt {r.receipt}
                  {r.purchased && <Proof code={r.code} />}
                  <small>
                    Campaign {r.start} – {r.end} · Reported publication{" "}
                    {r.published}
                  </small>
                  <WatchVideo
                    video={{
                      id: Number(r.id),
                      url: r.url,
                      title: r.title,
                      restaurant: r.restaurant,
                      status: r.status,
                    }}
                  >
                    Watch video
                  </WatchVideo>
                </div>
                <div className="decisions">
                  {state !== "Approved" &&
                    action(r, "approve", state, r.title + " · " + r.email)}
                  {state !== "Rejected" &&
                    action(r, "reject", state, r.title + " · " + r.email)}
                </div>
              </>
            )}
            {tab === "events" && (
              <div>
                <h3>
                  {r.category} · {r.target}
                </h3>
                {r.name} ·{" "}
                {new Date(r.created).toLocaleString("en-GB", {
                  timeZone: "Africa/Lagos",
                })}{" "}
                WAT
              </div>
            )}
          </article>
        );
      })}
      {last > 0 && (
        <div className="decisions">
          <button disabled={!current} onClick={() => setPage(current - 1)}>
            Previous
          </button>
          {current + 1} / {last + 1}
          <button
            disabled={current === last}
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
        </div>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="decision-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        {change && (
          <>
            <h2 id="decision-title">
              {label(change.decision)} {change.label}?
            </h2>
            <p>
              {change.category === "account"
                ? "Approval changes the account type. Moving to customer pauses approved listings until reviewed again. Rejection keeps the current type."
                : explanations[change.category]}
            </p>
            <button disabled={busy} onClick={() => load(change)}>
              Confirm {change.decision}
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
          </>
        )}
      </dialog>
    </div>
  );
}

function SourceMenu({ id }: { id: string | number }) {
  const [error, fail] = useState("");
  return (
    <>
      <button
        className="dismiss"
        onClick={async () => {
          try {
            const { menu_file } = await api<{ menu_file: string }>("shop", {
              op: "sourceMenu",
              ref: id,
            });
            const a = document.createElement("a");
            a.href = menu_file;
            a.download =
              "menu-" +
              id +
              "." +
              (menu_file.startsWith("data:application")
                ? "pdf"
                : menu_file.startsWith("data:image/png")
                  ? "png"
                  : "jpg");
            a.click();
          } catch (e) {
            fail(String(e));
          }
        }}
      >
        Download menu · Setup help requested
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
