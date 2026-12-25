import { Balance } from "./Budget";
import { Creator } from "./CampaignTools";
import { useContext, useEffect, useState } from "react";
import { Customer } from "./Customer";
import { api, Icon, Form, Loader, TabSkeleton, type Listing } from "./ui";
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
  const initial = new URLSearchParams(location.search).get("filter") || "All";

  const [filter, choose] = useState(
    ["Restaurant", "Social", "Joined"].includes(initial) ? initial : "All",
  );
  const [published, notify] = useState(false);
  const { user } = useContext(Customer);
  const [list, set] = useState<Listing[]>(),
    [error, fail] = useState("");
  useEffect(() => {
    api<{ campaigns: Listing[] }>(
      "discover",
      user?.admin ? { fresh: true } : {},
    )
      .then((r) => set(r.campaigns))
      .catch((e) => fail(String(e)));
  }, [user?.admin]);
  if (error) return <p role="alert">{error}</p>;
  if (!list || user === undefined) return <Loader />;

  if (id) {
    const c = list.find((item) => String(item.id) === id);
    const back = "/campaigns" + (filter === "All" ? "" : "?filter=" + filter);
    return c ? (
      <CampaignPage campaign={c} back={back} />
    ) : (
      <div className="column">
        <article>
          <h1>Campaign unavailable</h1>
          <p>This campaign may have ended or been paused.</p>
          <a href="/campaigns">Browse open campaigns →</a>
        </article>
      </div>
    );
  }
  const visible = list
    .filter(
      (c) =>
        filter === "All" ||
        (filter === "Joined"
          ? user?.joins.some((j) => j.campaign === c.id)
          : filter === "Social"
            ? c.ref === null
            : c.ref !== null),
    )
    .sort((a, b) => a.end.localeCompare(b.end));
  return (
    <div className="campaign-board">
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
          <h1>Today’s campaigns</h1>
          <p>Pick a brief, check the reward and share your video.</p>
        </div>
        <div className="open-total">
          <strong>{list.length}</strong> open now
        </div>
      </section>
      {user?.admin && (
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
      {!visible.length && (
        <article>
          {filter === "Joined"
            ? "You haven’t joined any open campaigns yet."
            : "No active campaigns in this view."}{" "}
          {filter !== "All" && (
            <button className="dismiss" onClick={() => choose("All")}>
              View all campaigns
            </button>
          )}
        </article>
      )}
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
              href={
                "/campaigns/" +
                c.id +
                (filter === "All" ? "" : "?filter=" + filter)
              }
            >
              {c.has_artwork ? (
                <img alt="" loading="lazy" src={"/api/artwork?id=" + c.id} />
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
    <div className="profile-briefs">
      {!active.length && !archived.length && (
        <article>
          <h2>Open campaigns</h2>
          <p>Join a campaign to track your progress here.</p>
        </article>
      )}
      {(joined.size ? active : list).map((c) => (
        <CampaignPage key={c.id} campaign={c} back="" />
      ))}
      {archived.map((j) => (
        <article key={j.campaign}>
          <div className="eyebrow">Inactive · {j.closes}</div>
          <h3>{j.title}</h3>
          {user.entries.find((e) => e.campaign === j.campaign)?.status ||
            j.decision}
        </article>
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
            All campaigns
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
        </div>
      </section>
      <div className="campaign-columns">
        <article className="brief-card">
          <h2>Brief and reward terms</h2>
          <p>{c.terms}</p>
          {c.has_artwork && (
            <div className="artwork">
              {" "}
              <img
                loading="lazy"
                alt={c.title + " campaign artwork"}
                src={"/api/artwork?id=" + c.id}
              />
            </div>
          )}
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
              <a href={entry.url} target="_blank" rel="noreferrer">
                View your video ↗
              </a>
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
