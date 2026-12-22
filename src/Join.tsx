import { Creator } from "./CampaignTools";
import { useContext, useEffect, useState } from "react";
import { Customer } from "./Customer";
import { api, Details, Form, Loader, type Listing } from "./ui";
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
export default function Join() {
  const [filter, choose] = useState("All");
  const [published, notify] = useState(false);
  const { user, prompt } = useContext(Customer);
  const [list, set] = useState<Listing[]>(),
    [error, fail] = useState("");
  useEffect(() => {
    api<{ campaigns: Listing[] }>("discover")
      .then((r) => set(r.campaigns))
      .catch((e) => fail(String(e)));
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (!list || user === undefined) return <Loader />;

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
      <div className="brief-grid">
        {visible.map((c) => {
          const proof = user?.joins.find((j) => j.campaign === c.id),
            entry = user?.entries.find((e) => e.campaign === c.id);
          const today = new Date(Date.now() + 3600000)
            .toISOString()
            .slice(0, 10);
          async function send(route: string, v: object) {
            await api(route, { id: c.id, ...v });
            history.replaceState(null, "", "/campaigns#item-" + c.id);
            location.reload();
          }
          return (
            <article className="brief-card" key={c.id} id={"item-" + c.id}>
              <div className="brief-meta">
                <b>{c.ref ? "Restaurant" : "Social"}</b>
                <span>
                  {c.end === today
                    ? "Ends today"
                    : "Ends " +
                      new Date(c.end + "T00:00:00Z").toLocaleDateString(
                        "en-GB",
                        {
                          day: "numeric",
                          month: "short",
                          timeZone: "Africa/Lagos",
                        },
                      )}
                </span>
              </div>
              <div className="eyebrow">
                {c.restaurant} · {c.area}
              </div>
              <Details item={c} />
              {c.ref === null && <p>No purchase needed</p>}
              {c.has_artwork && (
                <a
                  className="artwork"
                  href={"/api/artwork?id=" + c.id}
                  download={"FoodCentive-" + c.id + ".jpg"}
                >
                  <img
                    loading="lazy"
                    alt={c.title + " campaign artwork"}
                    src={"/api/artwork?id=" + c.id}
                  />
                  Download artwork ↓
                </a>
              )}
              {c.asset && (
                <p>
                  <a href={c.asset} target="_blank" rel="noreferrer">
                    Open media kit ↗
                  </a>{" "}
                </p>
              )}
              {entry ? (
                <p>Video · {entry.status}</p>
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
                  {proof && (
                    <p>Receipt rejected. Upload another valid receipt.</p>
                  )}
                  <details className="creator">
                    <summary>Join with a receipt →</summary>
                    <p>
                      Show the restaurant, transaction number and date. Hide
                      payment details. The restaurant must approve your receipt
                      before you link a video. Submit both before the campaign
                      ends.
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
          );
        })}
      </div>
    </div>
  );
}
