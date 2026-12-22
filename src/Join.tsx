import { Customer } from "./Customer";
import { useContext, useEffect, useState } from "react";
import { api, Icon, Details, Form, type Listing } from "./ui";
export default function Join() {
  const { user, prompt } = useContext(Customer);
  const [list, setList] = useState<Listing[]>(),
    [query, setQuery] = useState(""),
    [failed, setFailed] = useState(false);
  const [purchase, setPurchase] = useState<{
      code: string;
      campaign: Listing;
    }>(),
    [message, setMessage] = useState("");
  useEffect(() => {
    api<{ campaigns: Listing[] }>("discover")
      .then((r) => setList(r.campaigns))
      .catch(() => setFailed(true));
  }, []);
  const matches = list?.filter((c) =>
    [c.restaurant, c.title, c.area]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="column campaigns">
      <section className="banner">
        <div className="eyebrow">Lagos · Campaigns</div>
        <h1>
          Share your <em>food story.</em>
        </h1>
        <ol className="steps">
          <li>Ask for a code after paying at the restaurant.</li>
          <li>Publish your video during the campaign.</li>
          <li>Submit your code and video link here.</li>
        </ol>
        {!user && <button onClick={prompt}>Join a campaign →</button>}
      </section>
      {user && (
        <article id="join">
          <>
            {purchase ? (
              <Form
                key="video"
                submit={async (values) => {
                  await api("submit", { ...values, code: purchase.code });
                  setMessage(
                    "Video submitted for review. Keep your purchase code to check the status.",
                  );
                  setPurchase(undefined);
                }}
              >
                <div className="eyebrow">
                  Purchase verified · {purchase.campaign.restaurant}
                </div>
                <Details item={purchase.campaign} />
                <p>Submitting as {user?.email}</p>
                <label>
                  Public TikTok, Instagram Reel or YouTube link
                  <input
                    type="url"
                    required
                    name="url"
                    placeholder="https://"
                  />
                </label>
                <label>
                  Original publication date in Lagos
                  <input
                    type="date"
                    required
                    name="published"
                    min={purchase.campaign.start}
                    max={purchase.campaign.end}
                  />
                </label>
                <button>Submit video</button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setPurchase(undefined)}
                >
                  Change code
                </button>
              </Form>
            ) : (
              <Form
                key="code"
                submit={async ({ code }, action) => {
                  setMessage("");
                  if (action === "status")
                    setMessage(
                      "Entry status · " +
                        (await api<{ status: string }>("status", { code }))
                          .status,
                    );
                  else
                    setPurchase({
                      code,
                      campaign: (
                        await api<{ campaign: Listing }>("verify", { code })
                      ).campaign,
                    });
                }}
              >
                <label>
                  Purchase code
                  <input
                    required
                    name="code"
                    maxLength={16}
                    autoComplete="off"
                    placeholder="Enter your restaurant code"
                  />
                </label>
                <div className="actions">
                  <button>Verify purchase</button>
                  <button className="secondary" value="status">
                    Check status
                  </button>
                </div>
              </Form>
            )}
            {message && <p role="status">{message}</p>}
          </>
        </article>
      )}
      <h2>Active campaigns</h2>
      <div className="search">
        <Icon name="Search" />
        <input
          type="search"
          aria-label="Search campaigns"
          placeholder="Campaign, area or restaurant"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {failed ? (
        <p role="alert">
          Campaigns unavailable. <a href="/campaigns">Retry</a>
        </p>
      ) : !matches ? (
        <p>Loading campaigns…</p>
      ) : !matches.length ? (
        <p className="empty">
          {query
            ? "No matching campaigns."
            : "No active campaigns in Lagos yet."}
          {!query && <a href="/discover">Explore restaurants →</a>}
        </p>
      ) : (
        matches.map((c) => (
          <article key={c.id}>
            <div className="eyebrow">
              {c.restaurant} · {c.area}
            </div>
            <Details item={c} />
            <button
              onClick={() =>
                user
                  ? document
                      .querySelector<HTMLInputElement>('[name="code"]')
                      ?.focus()
                  : prompt()
              }
            >
              Join campaign
            </button>
          </article>
        ))
      )}
    </div>
  );
}
