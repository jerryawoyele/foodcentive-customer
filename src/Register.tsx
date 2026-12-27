import EmailSignIn from "./EmailSignIn";
import { useContext, useState } from "react";
import { Customer } from "./Customer";
import GoogleSignIn from "./GoogleSignIn";
import { api, Form, PageSkeleton } from "./ui";
export default function Register() {
  const { user } = useContext(Customer);
  const [draft, set] = useState<{ restaurant: string; email: string } | null>(
    () => JSON.parse(sessionStorage.getItem("registration") || "null"),
  );
  function reset() {
    sessionStorage.removeItem("registration");
    set(null);
  }
  if (user === undefined) return <PageSkeleton kind="restaurant" />;

  const logout = (
    <Form
      submit={async () => {
        await api("logout");
        reset();
        location.reload();
      }}
    >
      <button className="dismiss">
        {user?.business ? "Sign out" : "Switch account"}
      </button>
    </Form>
  );
  if (!user?.business)
    return (
      <div className="column account">
        <article className="google-profile">
          <div className="eyebrow">Restaurant profile</div>
          <h1>Register your restaurant</h1>
          <p>
            Reach diners across Lagos. Show your menu in creator videos, receive
            meal requests and run campaigns.
          </p>
          <p>
            <strong>How it works</strong>
            <br />
            Verify a business email, submit your restaurant for review and add
            your meals. Approved restaurants can publish their menus.
          </p>
          <p>
            <strong>Pilot pricing</strong>
            <br />
            No payment is collected at registration. Live ordering and delivery
            are pending. Commission rates have not been announced.
          </p>
          <a href="/contact">Ask about joining →</a>
          <h2>Register or sign in</h2>
          {user ? (
            <>
              <p>
                {user.email} is a personal account. Switch to a business email
                to manage locations and campaigns.
              </p>
              {logout}
            </>
          ) : (
            <>
              <p>
                Sign in or create an account with your restaurant’s business
                email. Use Google or get a one-time code.
              </p>
              <GoogleSignIn />
              <EmailSignIn business />
            </>
          )}
        </article>
      </div>
    );
  return (
    <div className="column">
      <section className="banner">
        <div className="eyebrow">Restaurant profile</div>
        <h1>{user.name}</h1>
        <p>{user.email}</p>
        <a className="jump-link" href="/dashboard">
          Open dashboard →
        </a>
      </section>
      <details className="creator" open={!!draft}>
        <summary>Register a restaurant</summary>
        {!draft ? (
          <>
            <p>Your verified email will manage this location.</p>
            <Form
              submit={async (v) => {
                const d = {
                  restaurant: v.restaurant.trim(),
                  email: v.email.trim().toLowerCase(),
                };
                if (!d.restaurant) throw Error("Enter a business name.");
                sessionStorage.setItem("registration", JSON.stringify(d));
                set(d);
              }}
            >
              <label>
                Business name
                <input
                  name="restaurant"
                  autoComplete="organization"
                  required
                  maxLength={100}
                />
              </label>
              <label>
                Business email
                <input
                  name="email"
                  type="email"
                  required
                  readOnly
                  value={user.email}
                  maxLength={160}
                />
              </label>
              <button>Continue →</button>
            </Form>
          </>
        ) : (
          <>
            <h1>{draft.restaurant}</h1>
            {user.email !== draft.email ? (
              <p>
                These details belong to another account. Edit them to continue.
              </p>
            ) : (
              <>
                {" "}
                <p>Verified · {user.email}</p>
                <h2>Set up your location</h2>
                <Form
                  submit={async (v) => {
                    await api("restaurants", { ...draft, ...v });
                    reset();
                    location.assign("/dashboard");
                  }}
                >
                  <label>
                    Neighbourhood in Lagos
                    <input name="area" required maxLength={80} />
                  </label>
                  <label>
                    Contact name
                    <input
                      name="contact"
                      required
                      defaultValue={user.name}
                      maxLength={80}
                    />
                  </label>
                  <label>
                    Mobile number
                    <input
                      type="tel"
                      name="phone"
                      required
                      placeholder="0801 234 5678"
                    />
                  </label>
                  <button>Submit for approval</button>
                </Form>
              </>
            )}
            <button className="dismiss" onClick={reset}>
              Edit business details
            </button>
          </>
        )}
      </details>
      <details className="creator">
        <summary>Link an existing restaurant</summary>
        <p>Use the original key for a restaurant registered with this email.</p>
        <Form
          submit={async (v) => {
            await api("claim", {}, v.key);
            location.assign("/dashboard");
          }}
        >
          <label>
            Restaurant key
            <input name="key" type="password" required />
          </label>
          <button>Link restaurant</button>
        </Form>
      </details>
      {logout}
    </div>
  );
}
