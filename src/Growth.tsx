import "./growth.css";
import { useEffect, useState, useContext, useRef, type ReactNode } from "react";
import { Customer } from "./Customer";
import { api, Icon, Form } from "./ui";
import "./growth.css";
type Rules = Record<string, number>;
type EventRow = {
  kind: string;
  source: string;
  points: number;
  cash: number;
  state: string;
  created: string;
  title?: string;
  email?: string;
};
type Summary = {
  stats: {
    code: string;
    points: number;
    earned: number;
    pending: number;
    rank: number;
    orders: number;
    videos: number;
    verified: number;
    referrals: number;
    views: number;
    progress: number;
  };
  rules: Rules;
  activity: EventRow[];
  invites: { name: string; state: string; videos: number }[];
  videos: {
    id: number;
    campaign: number;
    title: string;
    views: number;
    orders: number;
    earned: number;
    status: string;
  }[];
};
type Rank = { rank: number; name: string; points: number; mine: boolean };
const actions: Record<string, string> = {
  signup: "Verified referral",
  firstVideo: "Referral’s first approved review",
  firstOrder: "Referral’s first confirmed sale",
  video: "Approved review",
  sale: "Confirmed sale",
  weekly: "Weekly challenge",
  prize: "Monthly leaderboard prize",
};
const naira = (v: number) => "₦" + Number(v).toLocaleString("en-NG");
const get = <T,>(op: string, extra = {}) => api<T>("growth", { op, ...extra });
function useGrowth<T>(op: string, period = "", enabled = true) {
  const [data, set] = useState<T>(),
    [error, fail] = useState(""),
    [retry, bump] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true,
      busy = false;
    set(undefined);
    fail("");
    async function load() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const value = await get<T>(op, { period });
        if (live) {
          set(value);
          fail("");
        }
      } catch (e) {
        if (live) fail(String(e));
      } finally {
        busy = false;
      }
    }
    load();
    const timer = setInterval(load, 20000);
    document.addEventListener("visibilitychange", load);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [op, period, enabled, retry]);
  return {
    data,
    status: error ? (
      <p role="alert">
        {error}{" "}
        <button className="dismiss" onClick={() => bump((n) => n + 1)}>
          Retry
        </button>
      </p>
    ) : enabled && !data ? (
      <div
        className="growth-loading"
        role="status"
        aria-label="Loading creator details"
      />
    ) : null,
  };
}
function Activity({ rows }: { rows: EventRow[] }) {
  return rows.length ? (
    <>
      {rows.map((e, i) => (
        <div className="growth-line" key={i}>
          <div>
            <b>{actions[e.kind]}</b>
            <small>
              {e.email || e.title} ·{" "}
              {new Date(e.created).toLocaleDateString("en-GB")}
            </small>
          </div>
          <div>
            {e.points} pts {e.cash > 0 && " · " + naira(e.cash)}
            <small>{e.state}</small>
          </div>
        </div>
      ))}
    </>
  ) : (
    <p>Reward activity will appear here.</p>
  );
}
export function Board() {
  const [period, choose] = useState("week");
  const { data, status } = useGrowth<{ results: Rank[] }>("board", period);
  return (
    <article className="creator-panel">
      <h2>Top creators</h2>
      <div className="growth-tabs">
        {[
          ["week", "Weekly"],
          ["month", "Monthly"],
          ["all", "All time"],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-pressed={period === id}
            onClick={() => choose(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <p>Approved points only. Weeks start Monday, Lagos time.</p>
      {status}
      {data?.results.map((r) => (
        <div
          className={"growth-line ranking" + (r.mine ? " mine" : "")}
          key={r.rank}
        >
          <b>#{r.rank}</b>
          <span>
            {r.name}
            {r.mine ? " · You" : ""}
          </span>
          <strong>{r.points.toLocaleString()} pts</strong>
        </div>
      ))}
      {data && !data.results.length && (
        <p>No ranked creators yet. Publish a campaign review to get started.</p>
      )}
    </article>
  );
}
export function InvitePage() {
  const { user } = useContext(Customer);
  const { data, status } = useGrowth<Summary>("mine", String(user?.id), !!user);
  if (user === null)
    return (
      <article className="creator-panel">
        <h2>Invite &amp; Earn</h2>
        <p>
          Sign in to get your personal link and earn rewards when friends join
          and share reviews.
        </p>
        <a className="pill" href="/sign-in?invitePage=1">
          Sign in
        </a>
      </article>
    );
  return (
    <>
      {status}
      {user && data && <Invite data={data} />}
    </>
  );
}
function Invite({ data }: { data: Summary }) {
  const [result, show] = useState("");
  const link = location.origin + "/campaigns?invite=" + data.stats.code;
  return (
    <article className="creator-panel">
      <h2>Invite &amp; Earn</h2>
      <p>
        Share your link before a friend signs up. Their first verified signup,
        approved video and confirmed sale can each earn you rewards after
        review.
      </p>
      <div className="invite-box">
        <input
          readOnly
          value={link}
          aria-label="Personal invite link"
          onFocus={(e) => e.target.select()}
        />
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              show("Link copied");
            } catch {
              show("Select and copy your link above.");
            }
          }}
        >
          Copy
        </button>
      </div>
      <div role="status">{result}</div>
      <div className="growth-actions">
        <a
          href={
            "https://wa.me/?text=" +
            encodeURIComponent(
              "Join me on FoodCentive and share your food reviews! " + link,
            )
          }
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp ↗
        </a>
        {typeof navigator.share === "function" && (
          <button
            onClick={() =>
              navigator
                .share({ title: "Join FoodCentive", url: link })
                .catch(() => {})
            }
          >
            Share link
          </button>
        )}
      </div>
      <h3>My referrals · {data.stats.referrals}</h3>
      {data.invites.map((r, i) => (
        <div className="growth-line" key={i}>
          <b>{r.name}</b>
          <span>
            {r.videos} reviews · {r.state}
          </span>
        </div>
      ))}
    </article>
  );
}
function Dashboard({ data }: { data: Summary }) {
  const { stats: s, rules: r } = data;
  const { user } = useContext(Customer);
  const badges = [
    s.videos > 0 && "First review",
    s.videos >= r.creatorBadge && "Rising creator",
    s.verified >= r.referrerBadge && "Top referrer",
    s.points >= r.ambassadorBadge && "Ambassador",
  ].filter(Boolean);
  return (
    <div className="creator-dash">
      <article className="creator-panel">
        <h2>Creator dashboard</h2>
        <div className="creator-metrics">
          {[
            ["Pending rewards", naira(s.pending)],
            ["Approved reviews", s.videos],
            ["Unique views", s.views],
            ["Confirmed sales", s.orders],
            ["Referrals", s.referrals],
            ["Approved referrals", s.verified],
          ].map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <b>{value}</b>
            </div>
          ))}
        </div>
        <p>
          Views count signed-in viewers once per review after two seconds. Your
          own views are excluded.
        </p>
        <div className="badges">
          {badges.map((b) => (
            <span key={String(b)}>{b}</span>
          ))}
        </div>
        <h3>
          This week · {s.progress}/{r.weeklyGoal}
        </h3>
        <progress max={r.weeklyGoal} value={s.progress} />
        <p>
          Get {r.weeklyGoal} campaign reviews approved in a week for {r.weekly}{" "}
          points
          {r.weeklyCash > 0
            ? " and " + naira(r.weeklyCash) + " test credit"
            : ""}
          .
        </p>
        <details>
          <summary>How rewards work</summary>
          <p>
            The first eligible meal added from an approved video earns
            attribution for that order. The campaign must be active at checkout.
            Self-orders, restaurant owner orders and sample orders don’t
            qualify. Sales require admin confirmation.
          </p>
          {Object.keys(actions)
            .filter((k) => k !== "prize")
            .map((k) => (
              <div className="growth-line" key={k}>
                <span>{actions[k]}</span>
                <b>
                  {r[k]} pts · {naira(r[k + "Cash"])}
                </b>
              </div>
            ))}
          <p>
            Default rates shown. Campaign rates may vary. Cash amounts are test
            credits, subject to approval and budget limits. Points have no cash
            value.
          </p>
        </details>
      </article>
      <article className="creator-panel">
        <h2>My campaigns</h2>
        {!user?.joins.length && <p>Join a campaign to track it here.</p>}
        {user?.joins.map((j) => (
          <a
            className="growth-line"
            key={j.campaign}
            href={"/campaigns/" + j.campaign + "?from=profile"}
          >
            <b>{j.title}</b>
            <span>
              {j.closes <
              new Date(Date.now() + 3600000).toISOString().slice(0, 10)
                ? "Ended"
                : "Active"}{" "}
              · {j.closes} ↗
            </span>
          </a>
        ))}
      </article>
      <article className="creator-panel">
        <h2>Review performance</h2>
        {!data.videos.length && <p>Your submitted reviews will appear here.</p>}
        {data.videos.map((v) => (
          <div className="growth-line" key={v.id}>
            <div>
              <b>
                {v.title} · #{v.id}
              </b>
              <small>
                {v.status} · {v.views} views · {v.orders} sales
              </small>
            </div>
            <strong>{naira(v.earned)}</strong>
          </div>
        ))}
      </article>
      <article className="creator-panel">
        <h2>Recent rewards</h2>
        <Activity rows={data.activity} />
      </article>
    </div>
  );
}
export function GrowthHub({ children }: { children: ReactNode }) {
  const { user, prompt } = useContext(Customer);
  const [page, go] = useState("Campaigns");
  const { data, status } = useGrowth<Summary>("mine", String(user?.id), !!user);
  const s = data?.stats;
  const invited = !user && sessionStorage.getItem("fc-invite");
  return (
    <div className="growth">
      <section className="creator-hero">
        <div>
          <small>CREATOR HUB</small>
          <h1>
            {user
              ? s
                ? naira(s.earned)
                : "…"
              : invited
                ? "You’re invited"
                : "Creator campaigns"}
          </h1>
          {user ? (
            <p>
              Test earnings · {s?.points ?? "…"} points ·{" "}
              {s?.rank ? "Rank #" + s.rank : "Unranked"}
            </p>
          ) : (
            <p>
              Discover campaigns, publish reviews and invite fellow creators.
            </p>
          )}
          <div className="growth-actions">
            <a className="leaderboard-link" href="/campaigns?view=leaderboard">
              Leaderboard
            </a>
            <a className="invite-link" href="/campaigns?view=invite">
              Invite &amp; Earn
            </a>
            {user ? (
              <a href="/wallet">Wallet ↗</a>
            ) : (
              <a href="/profile">Sign in ↗</a>
            )}
          </div>
        </div>
        <Icon name="Campaigns" />
      </section>
      <div className="growth-tabs">
        {["Campaigns", "Dashboard"].map((name) => (
          <button
            key={name}
            aria-pressed={page === name}
            onClick={() =>
              name === "Dashboard" && !user ? prompt() : go(name)
            }
          >
            {name}
          </button>
        ))}
      </div>
      {page === "Campaigns" ? (
        children
      ) : (
        <>
          {status}
          {data && <Dashboard data={data} />}
        </>
      )}
    </div>
  );
}
type AdminData = {
  rules: Rules;
  stats: { referrals: number; active: number; repeat: number; spent: number };
  queue: (EventRow & {
    id: number;
    friend: string;
    blocked: boolean;
    suspended: boolean;
    referrals: number;
  })[];
  sales: {
    id: number;
    email: string;
    restaurant: string;
    total: string;
    title: string;
  }[];
  rates: {
    id: number;
    title: string;
    video: number | null;
    sale: number | null;
  }[];
  recent: EventRow[];
};
const labels: Record<string, string> = {
  weeklyGoal: "Reviews per week",
  firstPrize: "Monthly winner · ₦",
  secondPrize: "Second place · ₦",
  thirdPrize: "Third place · ₦",
  monthlyCap: "Monthly credit limit · ₦",
  creatorBadge: "Rising creator · approved reviews",
  referrerBadge: "Top referrer · approved referrals",
  ambassadorBadge: "Ambassador · points",
};
function Controls() {
  const [data, set] = useState<AdminData>(),
    [error, fail] = useState(""),
    [status, say] = useState(""),
    [campaign, pick] = useState(""),
    [busy, wait] = useState(false);
  const generation = useRef(0);
  async function load() {
    const n = ++generation.current;
    try {
      const result = await get<AdminData>("admin");
      if (generation.current === n) {
        set(result);
        fail("");
      }
    } catch (e) {
      if (generation.current === n) fail(String(e));
    }
  }
  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 15000);
    return () => {
      generation.current++;
      clearInterval(timer);
    };
  }, []);
  async function act(op: string, payload: object, message: string) {
    if (busy) return;
    wait(true);
    say("");
    fail("");
    try {
      const result = await get<{ count?: number }>(op, payload);
      say(
        result.count === undefined ? message : result.count + " prizes queued.",
      );
      await load();
    } catch (e) {
      fail(String(e));
      throw e;
    } finally {
      wait(false);
    }
  }
  if (!data) return <p>{error || "Loading growth settings…"}</p>;
  const r = data.rules;
  const rate = data.rates.find((v) => String(v.id) === campaign);
  const field = (k: string, label: string, value = r[k]) => (
    <label key={k}>
      {label}
      <input
        name={k}
        type="number"
        inputMode="numeric"
        min={/Badge|Goal/.test(k) ? 1 : 0}
        max={k === "monthlyCap" ? 999999999 : 1000000}
        required
        defaultValue={value}
      />
    </label>
  );
  function decision(id: number, op: string, description: string) {
    return (
      <div className="growth-actions">
        {["approved", "rejected"].map((state) => (
          <button
            disabled={busy}
            key={state}
            onClick={() => {
              const label =
                state === "approved"
                  ? op === "order"
                    ? "Confirm completion"
                    : "Approve"
                  : "Reject";
              if (confirm(label + " — " + description + "?"))
                void act(op, { id, state }, "Decision saved.").catch(() => {});
            }}
          >
            {state === "approved"
              ? op === "order"
                ? "Confirm completion"
                : "Approve"
              : "Reject"}
          </button>
        ))}
      </div>
    );
  }
  return (
    <section className="growth controls">
      <div className="creator-metrics">
        <div>
          <small>Referred signups</small>
          <b>{data.stats.referrals}</b>
        </div>
        <div>
          <small>Published a review</small>
          <b>{data.stats.active}</b>
        </div>
        <div>
          <small>Published twice or more</small>
          <b>{data.stats.repeat}</b>
        </div>
        <div>
          <small>Credited this month</small>
          <b>{naira(data.stats.spent)}</b>
        </div>
        <div>
          <small>Monthly cap</small>
          <b>{naira(r.monthlyCap)}</b>
        </div>
      </div>
      <p>
        Amounts are test naira. Approved credits count against the Lagos
        calendar month. Campaign earnings also reduce that campaign’s available
        budget.
      </p>
      <div role="status">{status}</div>
      {error && <p role="alert">{error}</p>}
      <details>
        <summary>Reward rules & limits</summary>
        <Form
          submit={async (v) => {
            const rules = Object.fromEntries(
              Object.keys(r).map((k) => [k, Number(v[k])]),
            );
            await act(
              "settings",
              { rules },
              "Rules saved for future activity.",
            );
          }}
        >
          <p>
            Zero disables a reward. Referral and cash rewards require review.
            Existing events keep their original rates.
          </p>
          {Object.entries(actions)
            .filter(([k]) => k !== "prize")
            .map(([key, label]) => (
              <div key={key}>
                <h3>{label}</h3>
                <div className="growth-fields">
                  {field(key, "Points")}
                  {field(key + "Cash", "Test credit · ₦")}
                </div>
              </div>
            ))}
          <div className="growth-fields">
            {Object.entries(labels).map(([k, label]) => field(k, label))}
          </div>
          <button disabled={busy}>Save reward settings</button>
        </Form>
      </details>
      <details>
        <summary>Campaign reward overrides</summary>
        <label>
          Campaign
          <select value={campaign} onChange={(e) => pick(e.target.value)}>
            <option value="">Select a campaign</option>
            {data.rates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} · #{c.id}
              </option>
            ))}
          </select>
        </label>
        {rate && (
          <Form
            key={campaign}
            submit={async (v) =>
              act(
                "rates",
                {
                  campaign: rate.id,
                  video: Number(v.video),
                  sale: Number(v.sale),
                },
                "Campaign rates saved.",
              )
            }
          >
            <div className="growth-fields">
              {field(
                "video",
                "Per approved review · ₦",
                rate.video ?? r.videoCash,
              )}
              {field(
                "sale",
                "Per confirmed order · ₦",
                rate.sale ?? r.saleCash,
              )}
            </div>
            <button disabled={busy}>Save campaign rates</button>
          </Form>
        )}
      </details>
      <details>
        <summary>Monthly leaderboard prizes</summary>
        <p>
          Queue the previous month’s top three using the saved prizes. Review
          each award before crediting the wallet.
        </p>
        <button
          disabled={busy}
          onClick={() => void act("prizes", {}, "").catch(() => {})}
        >
          Queue prizes for review
        </button>
      </details>
      <details>
        <summary>Confirm orders · {data.sales.length}</summary>
        <p>
          Confirm only independently verified completed purchases. Rejection
          declines attribution only.
        </p>
        {data.sales.map((s) => (
          <article key={s.id}>
            <b>
              #{s.id} · {s.restaurant} · {naira(Number(s.total))}
            </b>
            <p>
              {s.title} · {s.email}
            </p>
            {decision(s.id, "order", "order #" + s.id)}
          </article>
        ))}
      </details>
      <details>
        <summary>Review rewards · {data.queue.length}</summary>
        <p>
          Compare the referrer and new account before approval. Approve the
          signup before its milestones. Suspended accounts are blocked.
        </p>
        {data.queue.map((q) => (
          <article key={q.id}>
            <b>
              {actions[q.kind]} · {q.points} points · {naira(q.cash)}
            </b>
            <p>
              {q.email} {q.title && " · " + q.title} · {q.source}
            </p>
            {q.friend && (
              <p>
                Referred {q.friend} · {q.referrals} referrals
              </p>
            )}
            {(q.blocked || q.suspended || (q.referrals >= 10 && q.friend)) && (
              <strong>
                {q.blocked || q.suspended
                  ? "Suspended account"
                  : "High referral volume — review before approving"}
              </strong>
            )}
            {decision(
              q.id,
              "reward",
              q.email + " · " + q.points + " pts · " + naira(q.cash),
            )}
          </article>
        ))}
      </details>
      <details>
        <summary>Recent decisions</summary>
        <Activity rows={data.recent} />
      </details>
    </section>
  );
}
export function GrowthAdmin() {
  const [open, toggle] = useState(false);
  return (
    <details
      className="creator growth-admin"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>Creator growth</summary>
      {open && <Controls />}
    </details>
  );
}
