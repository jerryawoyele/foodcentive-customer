import { Board, GrowthHub, InvitePage } from "./Growth";
import { WatchVideo } from "./Browse";
import { Balance } from "./Budget";
import { Creator } from "./CampaignTools";
import { useContext, useEffect, useState } from "react";
import { Customer } from "./Customer";
import { api, Icon, Form, PageSkeleton, TabSkeleton, type Listing } from "./ui";
async function compress(file: File) {
  if (!file?.size || file.size > 15000000)
    throw Error("Select a receipt photo under 15 MB.");
  const img = await createImageBitmap(file).catch(() => {
    throw Error("Use a JPEG or PNG photo.");
  });
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 1700 / Math.max(img.width, img.height));
  canvas.width = img.width * scale;
  canvas.height = img.height * scale;
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  const result = canvas.toDataURL("image/jpeg", 0.82);
  if (result.length > 2900000) throw Error("Crop the receipt and try again.");
  return result;
}

function formatDate(date: string, year = false) {
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: year ? "numeric" : undefined,
    timeZone: "Africa/Lagos",
  });
}
export default function Join({ id }: { id?: string }) {
  const view = id ? null : new URLSearchParams(location.search).get("view");
  const standalone = view === "leaderboard" || view === "invite";
  const initial = new URLSearchParams(location.search).get("filter") || "All";

  const [filter, choose] = useState(
    ["Restaurant", "Social", "Joined"].includes(initial) ? initial : "All",
  );
  const [published, notify] = useState(false);
  const { user } = useContext(Customer);
  const [list, set] = useState<Listing[]>(),
    [error, fail] = useState("");
  useEffect(() => {
    if (standalone) return;
    api<{ campaigns: Listing[] }>(
      "discover",
      user?.admin ? { fresh: true } : {},
    )
      .then((r) => set(r.campaigns))
      .catch((e) => fail(String(e)));
  }, [user?.admin, standalone]);
  if (standalone)
    return (
      <div className="campaign-board growth">
        <a className="review-back" href="/campaigns">
          <Icon name="Back" /> Back
        </a>
        {view === "invite" ? <InvitePage /> : <Board />}
      </div>
    );
  if (error) return <p role="alert">{error}</p>;
  if (
    id &&
    (!list ||
      (user === undefined && new URLSearchParams(location.search).has("from")))
  )
    return <PageSkeleton kind={id ? "detail" : "campaigns"} />;

  const query = new URLSearchParams(location.search);
  const ref = query.get("restaurant");
  const fromProfile = query.get("from") === "profile";
  const suffix = ref
    ? location.search
    : filter === "All"
      ? ""
      : "?filter=" + filter;
  const scoped = ref ? (list || []).filter((c) => c.ref === ref) : list || [];
  if (id) {
    const c = scoped.find((item) => String(item.id) === id);
    const back = fromProfile
      ? "/profile#campaigns"
      : ref && query.get("tab") === "campaigns"
        ? "/discover" + suffix
        : "/campaigns" + suffix;
    const previous = user?.joins.find((j) => String(j.campaign) === id);
    if (!c && previous && fromProfile)
      return (
        <div className="column">
          <a className="back-link" href={back}>
            <Icon name="Back" />
            Profile campaigns
          </a>
          <article>
            <div className="eyebrow">Inactive · {previous.closes}</div>
            <h1>{previous.title}</h1>
            <p>
              {user?.entries.find((e) => e.campaign === previous.campaign)
                ?.status || previous.decision}
            </p>
          </article>
        </div>
      );
    return c ? (
      <CampaignPage campaign={c} back={back} />
    ) : (
      <div className="column">
        <article>
          <h1>Campaign unavailable</h1>
          <p>This campaign may have ended or been paused.</p>
          <a href={back}>Back to campaigns</a>
        </article>
      </div>
    );
  }
  const visible = scoped
    .filter(
      (c) =>
        !!ref ||
        filter === "All" ||
        (filter === "Joined"
          ? user?.joins.some((j) => j.campaign === c.id)
          : filter === "Social"
            ? c.ref === null
            : c.ref !== null),
    )
    .sort((a, b) => a.end.localeCompare(b.end));
  const content = (
    <>
      {ref && (
        <>
          <a className="back-link" href={"/discover" + location.search}>
            <Icon name="Back" />
            Back to restaurant
          </a>
          <section className="banner campaign-hero">
            <div>
              <div className="eyebrow">
                Creator hub ·{" "}
                {new Date().toLocaleDateString("en-GB", {
                  timeZone: "Africa/Lagos",
                  weekday: "long",
                  day: "numeric",
                  month: "short",
                })}
              </div>
              <h1>
                {ref
                  ? (scoped[0]?.restaurant || "Restaurant") + " campaigns"
                  : "Today’s campaigns"}
              </h1>
              <p>Pick a brief, check the reward and share your video.</p>
            </div>
            <div className="open-total">
              <strong>{list ? scoped.length : "…"}</strong> open now
            </div>
          </section>
        </>
      )}
      {!ref && user?.admin && (
        <>
          <Creator
            social
            save={async (v) => {
              await api("social", v);
              notify(true);
            }}
          />
          {published && (
            <p role="status">
              Campaign published.{" "}
              <a href="/admin#campaigns">Manage campaigns →</a>
            </p>
          )}
        </>
      )}
      {!ref && (
        <div className="filters">
          {["All", "Restaurant", "Social", ...(user ? ["Joined"] : [])].map(
            (f) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => choose(f)}
              >
                {f}
              </button>
            ),
          )}
        </div>
      )}
      {!list || (filter === "Joined" && user === undefined) ? (
        <TabSkeleton campaign />
      ) : (
        !visible.length && (
          <article>
            {ref
              ? "This restaurant has no active campaigns."
              : filter === "Joined"
                ? "You haven’t joined any open campaigns yet."
                : "No active campaigns in this view."}{" "}
            {!ref && filter !== "All" && (
              <button className="dismiss" onClick={() => choose("All")}>
                View all campaigns
              </button>
            )}
          </article>
        )
      )}
      <CampaignCards visible={visible} suffix={suffix} />
    </>
  );
  return (
    <div className={ref ? "campaign-board scoped-campaigns" : "campaign-board"}>
      {ref ? content : <GrowthHub>{content}</GrowthHub>}
    </div>
  );
}

export function CampaignCards({
  visible,
  suffix,
}: {
  visible: Listing[];
  suffix: string;
}) {
  const { user } = useContext(Customer);
  return (
    <div className="campaign-list">
      {visible.map((c) => {
        const entry = user?.entries.find((e) => e.campaign === c.id);
        const join = user?.joins.find((j) => j.campaign === c.id);
        const progress = entry
          ? "Video " + entry.status.toLowerCase()
          : join?.decision === "Approved"
            ? "Ready to submit"
            : join?.decision === "Pending"
              ? "Receipt pending"
              : join
                ? "Receipt rejected"
                : "";
        return (
          <a
            className="campaign-tile"
            key={c.id}
            id={"item-" + c.id}
            href={"/campaigns/" + c.id + suffix}
          >
            {c.has_artwork ? (
              <span className="tile-icon tile-art">
                <img alt="" loading="lazy" src={"/api/artwork?id=" + c.id} />
              </span>
            ) : (
              <span className="tile-icon">
                <Icon name={c.ref ? "Register" : "Campaigns"} />
              </span>
            )}
            <div className="tile-content">
              <div className="tile-top">
                <b>{c.ref ? "Restaurant" : "Social"}</b>
                <span>Ends {formatDate(c.end)}</span>
              </div>
              <h2>{c.title}</h2>
              <small>
                {c.restaurant}
                {c.ref ? " · " + c.area : ""}
                {progress ? " · " + progress : ""}
              </small>
              <Balance item={c} />
              <div className="tile-bottom">
                <span>
                  {" "}
                  View campaign <Icon name="Arrow" />
                </span>
              </div>
            </div>
          </a>
        );
      })}
    </div>
  );
}
export function ProfileCampaigns() {
  const { user } = useContext(Customer);
  const [list, set] = useState<Listing[]>(),
    [error, fail] = useState(false);
  useEffect(() => {
    api<{ campaigns: Listing[] }>("discover", { fresh: true })
      .then((r) => set(r.campaigns))
      .catch(() => fail(true));
  }, []);
  if (error) return <p role="alert">Could not load campaigns.</p>;
  if (!list || !user) return <TabSkeleton campaign />;
  const joined = new Set([
    ...user.joins.map((j) => j.campaign),
    ...(user.owned || []),
  ]);
  const active = list.filter((c) => joined.has(c.id));
  const archived = user.joins.filter(
    (j, i, a) =>
      !active.some((c) => c.id === j.campaign) &&
      i === a.findIndex((v) => v.campaign === j.campaign),
  );
  return (
    <div className="profile-briefs campaign-board">
      {!active.length && !archived.length && (
        <article>
          <h2>Open campaigns</h2>
          <p>Join a campaign to track your progress here.</p>
        </article>
      )}
      <CampaignCards
        visible={joined.size ? active : list}
        suffix="?from=profile"
      />{" "}
      {archived.map((j) => (
        <a
          className="campaign-tile"
          href={"/campaigns/" + j.campaign + "?from=profile"}
          key={j.campaign}
        >
          <div>
            <div className="eyebrow">Inactive · {j.closes}</div>
            <h3>{j.title}</h3>
            {user.entries.find((e) => e.campaign === j.campaign)?.status ||
              j.decision}
          </div>
        </a>
      ))}
    </div>
  );
}
function CampaignPage({
  campaign: c,
  back,
}: {
  campaign: Listing;
  back: string;
}) {
  const { user, prompt } = useContext(Customer);
  const [rated, setRated] = useState(false);
  const [shared, setShared] = useState("");
  useEffect(() => {
    if (location.hash === "#participate")
      document.getElementById("participate")?.scrollIntoView();
  }, []);
  const proof = user?.joins.find((j) => j.campaign === c.id),
    entry = user?.entries.find((e) => e.campaign === c.id);
  const today = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
  async function send(route: string, v: object) {
    await api(route, { id: c.id, ...v });
    history.replaceState(
      null,
      "",
      back
        ? location.pathname + location.search + "#participate"
        : "/profile#campaigns",
    );
    location.reload();
  }
  return (
    <div className="campaign-page">
      <div className="campaign-nav">
        {back && (
          <a className="back-link" href={back}>
            <Icon name="Back" />
            {back.startsWith("/profile")
              ? "Profile campaigns"
              : back.includes("restaurant=")
                ? "Restaurant campaigns"
                : "All campaigns"}
          </a>
        )}
        {user?.admin && user.owned?.includes(c.id) && (
          <Creator
            social
            initial={c}
            save={async (v) => {
              await api("social", v);
              location.reload();
            }}
          />
        )}
        <button
          className="dismiss"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                location.origin + "/campaigns/" + c.id,
              );
              setShared("Link copied");
            } catch {
              setShared("Copy the address from your browser");
            }
          }}
        >
          {shared || "Copy link"}
        </button>
      </div>
      <section className="banner campaign-hero">
        <div>
          <div className="eyebrow">
            {c.restaurant} · {c.area}
          </div>
          <h1>{c.title}</h1>
          <p>
            {formatDate(c.start)} – {formatDate(c.end, true)} · Lagos time
          </p>
          <Balance item={c} />
          {(!!c.video_rate || !!(c.ref && c.sale_rate)) && (
            <p>
              Test rewards ·{" "}
              {[
                c.video_rate
                  ? "₦" + c.video_rate.toLocaleString() + " per approved review"
                  : "",
                c.ref && c.sale_rate
                  ? "₦" + c.sale_rate.toLocaleString() + " per confirmed sale"
                  : "",
              ]
                .filter(Boolean)
                .join(" · ")}
              . Subject to admin approval and available budget.
            </p>
          )}
        </div>
      </section>
      <div className="campaign-columns">
        <article className="brief-card">
          <h2>Brief and reward terms</h2>
          {c.has_artwork && (
            <div className="campaign-poster">
              <img
                alt={c.title + " campaign artwork"}
                src={"/api/artwork?id=" + c.id}
              />
            </div>
          )}
          <p>{c.terms}</p>
          {c.ref &&
            proof?.decision === "Approved" &&
            (rated ? (
              <p role="status">Restaurant rating saved.</p>
            ) : (
              <Form
                submit={async (v) => {
                  await api("shop", {
                    op: "rate",
                    ref: c.ref,
                    stars: Number(v.stars),
                  });
                  setRated(true);
                }}
              >
                <label>
                  Rate {c.restaurant} after your verified visit
                  <select name="stars" required defaultValue="">
                    <option value="" disabled>
                      Select rating
                    </option>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </label>
                <small>
                  One rating per diner. Updating it replaces your previous
                  rating and does not affect rewards.
                </small>
                <button>Save restaurant rating</button>
              </Form>
            ))}
          <h3>Before you participate</h3>
          <p>
            Submissions are linked to your account and reviewed. A video view or
            sample checkout earns no automatic credit. Remaining budget is
            shared across participants.
          </p>
          <p>
            Check the brief for qualifying orders, payout method and timing. If
            any are missing, <a href="/contact">ask for confirmation</a> before
            spending. FoodCentive does not issue automatic payouts.
          </p>
          {c.asset && (
            <p>
              <a href={c.asset} target="_blank" rel="noreferrer">
                Open media kit ↗
              </a>{" "}
            </p>
          )}
        </article>
        <article
          className="brief-card"
          id={back ? "participate" : "participate-" + c.id}
        >
          <h2>
            {entry
              ? "Your submission"
              : proof
                ? "Your progress"
                : "How to join"}
          </h2>
          {!entry && !proof && (
            <p>
              {c.ref
                ? "Buy from " +
                  c.restaurant +
                  " during the campaign and upload your receipt. Once approved, submit your video link."
                : "No purchase needed. Join, publish your video and submit the link before the deadline."}
            </p>
          )}
          {entry ? (
            <>
              <p>Video · {entry.status}</p>
              <WatchVideo
                video={{ ...entry, ref: c.ref || "social", area: c.area }}
              >
                View your video
              </WatchVideo>
            </>
          ) : !user ? (
            <button onClick={prompt}>Join campaign →</button>
          ) : proof?.decision === "Pending" ? (
            <p>
              Receipt under review. Return here after approval to link your
              video.
            </p>
          ) : proof?.decision === "Approved" ? (
            <>
              <p>
                {c.ref === null ? "Joined" : "Receipt approved"} · Submit by{" "}
                {c.end}
              </p>
              <Form submit={(v) => send("submit", v)}>
                <label>
                  TikTok, Instagram Reel or YouTube link
                  <input
                    name="url"
                    type="url"
                    required
                    placeholder="https://"
                  />
                </label>
                <label>
                  Publication date
                  <input
                    type="date"
                    name="published"
                    min={proof.purchased || c.start}
                    max={today}
                    required
                  />
                </label>
                <button>Submit video</button>
              </Form>
            </>
          ) : c.ref === null ? (
            <Form submit={() => send("join", {})}>
              <button>Join campaign →</button>
            </Form>
          ) : (
            <>
              {proof && <p>Receipt rejected. Upload another valid receipt.</p>}
              <details className="creator">
                <summary>Join with a receipt →</summary>
                <p>
                  Show the restaurant, transaction number and date. Hide payment
                  details. The restaurant must approve your receipt before you
                  link a video. Submit both before the campaign ends.
                </p>
                <Form
                  submit={async (v) =>
                    send("join", {
                      purchased: v.purchased,
                      photo: await compress(v.photo as unknown as File),
                    })
                  }
                >
                  <label>
                    Purchase date
                    <input
                      name="purchased"
                      type="date"
                      min={c.start}
                      max={today}
                      required
                    />
                  </label>
                  <label>
                    Receipt photo
                    <input
                      type="file"
                      name="photo"
                      accept="image/jpeg,image/png,image/webp"
                      required
                    />
                  </label>
                  <button>Send for review</button>
                </Form>
              </details>
            </>
          )}
        </article>
      </div>
    </div>
  );
}
