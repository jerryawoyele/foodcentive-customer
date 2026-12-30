import { Customer } from "./Customer";
import { useContext, useEffect, useState } from "react";
import { api, Form, Icon } from "./ui";
const titles: Record<string, string> = {
  "/about": "About FoodCentive",
  "/contact": "Contact",
  "/terms": "Terms",
  "/privacy": "Privacy",
  "/payments": "Payments & refunds",
};
export const pages = Object.keys(titles);
export function Footer() {
  return (
    <footer className="site-end">
      <div className="end-links">
        <a href="/complaints">Make a complaint</a>
        {pages.map((path) => (
          <a key={path} href={path}>
            {titles[path]}
          </a>
        ))}
      </div>
    </footer>
  );
}
function Contact() {
  const [ticket, set] = useState<number>();
  return ticket ? (
    <p role="status">
      Message #{ticket} received. Keep this reference for follow-up.
    </p>
  ) : (
    <Form
      submit={async (v) => set((await api<{ id: number }>("contact", v)).id)}
    >
      <p>
        Send a question to the FoodCentive team about an order, your account,
        privacy or a restaurant partnership. Include your order number if
        relevant. Never send payment details or sign-in codes.
      </p>
      <label>
        Reply email
        <input
          name="email"
          type="email"
          maxLength={160}
          required
          autoComplete="email"
        />
      </label>
      <label>
        Message
        <textarea
          name="message"
          required
          minLength={8}
          maxLength={1000}
          rows={5}
        />
      </label>
      <small>
        We store your email and message for the team to review.{" "}
        <a href="/privacy">Privacy</a>
      </small>
      <button>Send message</button>
    </Form>
  );
}
export function Info({ route }: { route: string }) {
  return (
    <div className="column commerce info-page">
      <button
        type="button"
        className="back-link info-back"
        onClick={() => {
          if (
            history.state?.fromFoodCentive ||
            (history.length > 1 &&
              document.referrer.startsWith(location.origin + "/"))
          ) {
            history.back();
          } else {
            location.replace("/profile");
          }
        }}
      >
        <Icon name="Back" /> Back
      </button>
      <article>
        <div className="eyebrow">FoodCentive · Lagos pilot</div>
        <h1>{titles[route] || "404 · Page not found"}</h1>
        {route === "/contact" ? (
          <Contact />
        ) : route === "/about" ? (
          <>
            <p>
              FoodCentive connects diners, creators and restaurants in Lagos.
              Watch a dish being made, explore menus or take part in a creator
              campaign.
            </p>
            <p>
              Sample restaurants are fictional. Their orders stay in your test
              history. Only approved restaurants can publish live menus and
              receive unpaid availability requests.
            </p>
            <a className="jump-link" href="/restaurant">
              Register your restaurant →
            </a>
          </>
        ) : route === "/terms" ? (
          <>
            <h2>Using the pilot</h2>
            <p>
              Use accurate account and order information. An availability
              request does not confirm a purchase or book delivery. Sample
              orders do not qualify as proof of purchase.
            </p>
            <h2>Campaigns</h2>
            <p>
              Follow the published brief and disclose sponsorship. Submit only
              original work you can share and authentic receipts. Approved
              submissions may appear publicly. Entries are reviewed and
              participation alone does not guarantee a reward.
            </p>
            <p>
              Fraudulent activity can lead to rejection or account suspension.
              Contact us to question a decision.
            </p>
          </>
        ) : route === "/privacy" ? (
          <>
            <h2>Browsing</h2>
            <p>
              Your guest bag and selected area are kept in this tab. We use
              cookies for sign-in and sessions. If you request an approximate
              area we use network location, without requesting GPS. Embedded
              video providers can receive your network information.
            </p>
            <h2>Your account</h2>
            <p>
              We store account details, preferences, saved videos, order history
              and campaign activity. We use Google for Google sign-in and Resend
              for email codes. Cloudflare and Vercel serve the app and Neon
              hosts the database.
            </p>
            <h2>What others see</h2>
            <p>
              Approved videos and aggregate restaurant ratings may be public.
              Restaurants receive order items and kitchen notes and can review
              campaign receipts. Non-sample requests store the delivery address
              and phone number. Sample orders omit those two fields. Keep
              personal details out of notes.
            </p>
            <p>
              Administrators review submissions and support messages. Contact us
              to request access, correction or deletion of your data.
            </p>
          </>
        ) : route === "/payments" ? (
          <>
            <h2>Who do I pay?</h2>
            <p>
              No one through this pilot. FoodCentive does not take payment or
              dispatch riders yet. Do not transfer money to anyone requesting
              payment for a sample order.
            </p>
            <h2>What does the total include?</h2>
            <p>
              Meals and extras plus a flat ₦1,500 sample delivery estimate.
              There is no service fee or minimum order during this test.
              Delivery times and distances are unavailable until live quotes are
              connected.
            </p>
            <h2>Cancellations and refunds</h2>
            <p>
              Cancel an eligible unpaid request from{" "}
              <a href="/orders">Orders</a>. No money changes hands on
              FoodCentive, so there is no platform charge to refund. For a
              purchase made directly with a restaurant, contact that restaurant.
              Report unexpected payment requests to us.
            </p>
          </>
        ) : (
          <p>This link doesn’t lead to a FoodCentive page.</p>
        )}
        {route !== "/contact" && (
          <p>
            <a href="/contact">Contact FoodCentive →</a>
          </p>
        )}
      </article>
    </div>
  );
}
type Message = { id: number; email: string; message: string; created: string };
export function Inbox() {
  const [rows, set] = useState<Message[]>(),
    [error, fail] = useState(""),
    [open, toggle] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true,
      pending = false;
    async function read() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const result = await api<{ messages: Message[] }>("contact", {
          inbox: true,
        });
        if (active) {
          set(result.messages);
          fail("");
        }
      } catch {
        if (active) fail("Unable to load messages. Retrying…");
      } finally {
        pending = false;
      }
    }
    void read();
    const timer = setInterval(read, 5000);
    document.addEventListener("visibilitychange", read);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", read);
    };
  }, [open]);
  return (
    <details className="creator" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Contact inbox</summary>
      {error ||
        (!rows
          ? "Loading…"
          : !rows.length
            ? "No messages yet."
            : rows.map((m) => (
                <article key={m.id} style={{ overflowWrap: "anywhere" }}>
                  <strong>
                    #{m.id} · {m.email}
                  </strong>{" "}
                  · {new Date(m.created).toLocaleString("en-NG")}
                  <p>{m.message}</p>
                </article>
              )))}
    </details>
  );
}

export function Wallet() {
  const { user } = useContext(Customer);
  return (
    <div className="column fc-account">
      <section className="fc-wallet">
        <Icon name="Wallet" />
        <small>FoodCentive · NGN</small>
        <h2>Funding coming soon</h2>
        <p>
          Deposits and payments are currently unavailable. No transfer is
          required to use FoodCentive.
        </p>
      </section>
      <article>
        <h2>Activity</h2>
        <p>
          {user
            ? "When payments go live, your wallet transactions will appear here."
            : "Sign in to access your account and campaign activity."}
        </p>
        <a
          className="jump-link"
          href={user ? "/profile#campaigns" : "/profile"}
        >
          {user ? "My campaigns" : "Sign in"} →
        </a>
      </article>
      <a href="/payments">Payments & refunds</a>
    </div>
  );
}
type Ticket = { id: number; created: string; message: string };
export function Complaints() {
  const { user } = useContext(Customer);
  const [topic, pick] = useState("Order"),
    [sent, done] = useState<number>(),
    [history, set] = useState<Ticket[]>(),
    [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    if (user)
      api<{ tickets: Ticket[] }>("contact", { op: "complaints" })
        .then((r) => {
          if (active) set(r.tickets);
        })
        .catch(() => {
          if (active) fail(true);
        });
    return () => {
      active = false;
    };
  }, [user?.id, sent]);
  return (
    <div className="column fc-account">
      <a className="review-back" href="/profile">
        ← Back
      </a>
      <article>
        {sent ? (
          <div role="status">
            <h2>Complaint #{sent} received</h2>
            <p>
              Keep this reference for follow-up. The team can reply by email.
            </p>
            <button onClick={() => done(undefined)}>
              Report another issue
            </button>
          </div>
        ) : (
          <>
            <h2>What happened?</h2>
            <div className="chips">
              {[
                "Order",
                "Restaurant",
                "Wallet",
                "Campaign",
                "Account",
                "Other",
              ].map((t) => (
                <button
                  key={t}
                  aria-pressed={t === topic}
                  onClick={() => pick(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            <Form
              submit={async (v) =>
                done(
                  (
                    await api<{ id: number }>("contact", {
                      ...v,
                      op: "complain",
                      topic,
                    })
                  ).id,
                )
              }
            >
              {user ? (
                <p>Reply to {user.email}</p>
              ) : (
                <label>
                  Reply email
                  <input
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                    maxLength={160}
                  />
                </label>
              )}
              <label>
                Details
                <textarea
                  required
                  minLength={8}
                  name="message"
                  maxLength={900}
                  placeholder={
                    topic === "Order"
                      ? "Include the order number and describe the issue."
                      : "Tell us what went wrong."
                  }
                />
              </label>
              <small>
                Leave out card details, passwords and sign-in codes.
              </small>
              <button>Submit complaint</button>
            </Form>
          </>
        )}
      </article>
      {user && (
        <>
          <h2>Recent complaints</h2>
          {error ? (
            <p role="alert">Couldn't load your history.</p>
          ) : !history ? (
            <p>Loading…</p>
          ) : history.length ? (
            history.map((t) => (
              <article key={t.id}>
                <b>
                  #{t.id} · {new Date(t.created).toLocaleDateString("en-NG")}
                </b>
                <p>{t.message}</p>
              </article>
            ))
          ) : (
            <p>No complaints yet.</p>
          )}
        </>
      )}
    </div>
  );
}
