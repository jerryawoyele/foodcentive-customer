import { lazy, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { api, Form, Icon, CopyCode } from "./ui";
import dish from "../dish0.jpg";
import "./theme.css";
const Join = lazy(() => import("./Join"));
const Owner = lazy(() => import("./Owner"));
const route =
  location.hash === "#owner"
    ? "/dashboard"
    : location.pathname === "/explore.html"
      ? "/campaigns"
      : location.pathname;
function Register() {
  const [saved, setSaved] = useState<{ key: string; reference: string }>();
  return (
    <div className="split">
      <section className="spread">
        <div className="eyebrow">For restaurants · Lagos</div>
        <h1>
          Get Lagos
          <br />
          <em>
            talking about
            <br />
            your food.
          </em>
        </h1>
        <p>Launch a campaign and reward diners for sharing video reviews.</p>
        <div className="platter">
          <img
            src={dish}
            alt="Jollof rice, grilled chicken and plantain"
            fetchPriority="high"
          />
          <span className="stamp">
            ALL OF
            <br />
            LAGOS
          </span>
        </div>
      </section>
      <article>
        {saved ? (
          <div role="status">
            <div className="eyebrow">{saved.reference}</div>
            <h2>Application received</h2>
            <p>
              Save this private sign-in key now. It’s shown once. Keep it
              separate from diner codes.
            </p>
            <CopyCode value={saved.key} />
            <p>Campaigns become available after your restaurant is approved.</p>
            <a className="pill" href="/dashboard">
              Restaurant dashboard ↗
            </a>
          </div>
        ) : (
          <Form
            submit={async (values) =>
              setSaved(
                await api<{ key: string; reference: string }>(
                  "restaurants",
                  values,
                ),
              )
            }
          >
            <h2>Register your restaurant</h2>
            <p>
              Already registered? <a href="/dashboard">Sign in</a>
            </p>
            <label>
              Restaurant name
              <input
                required
                name="restaurant"
                autoComplete="organization"
                maxLength={100}
                placeholder="Restaurant or branch name"
              />
            </label>
            <div className="pair">
              <label>
                Area in Lagos
                <input
                  required
                  name="area"
                  maxLength={80}
                  placeholder="Epe, Ikeja, Lekki…"
                />
              </label>
              <label>
                Contact name
                <input
                  required
                  name="contact"
                  autoComplete="name"
                  maxLength={80}
                  placeholder="Owner or manager"
                />
              </label>
            </div>
            <label>
              Phone number
              <input
                required
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={24}
                placeholder="0801 234 5678"
              />
            </label>
            <label>
              Email address
              <input
                required
                type="email"
                name="email"
                autoComplete="email"
                maxLength={160}
                placeholder="you@restaurant.com"
              />
            </label>
            <small>
              By registering, you agree that FoodCentive can store these details
              and contact you about your application.
            </small>
            <button>Register restaurant →</button>
          </Form>
        )}
      </article>
    </div>
  );
}
function App() {
  return (
    <>
      <header>
        <a className="brand" href="/">
          <img src="/favicon.svg" width="36" height="36" alt="" />
          FoodCentive
        </a>
        <nav>
          {[
            ["/", "Register"],
            ["/campaigns", "Campaigns"],
            ["/dashboard", "Dashboard"],
          ].map(([url, label]) => (
            <a
              href={url}
              key={url}
              aria-current={route === url ? "page" : undefined}
            >
              <Icon name={label} />
              <span>{label}</span>
            </a>
          ))}
        </nav>
        <span className="location">
          <Icon name="Pin" /> Lagos, NG
        </span>
      </header>
      <main>
        <Suspense fallback={<p role="status">Loading…</p>}>
          {route === "/dashboard" ? (
            <Owner />
          ) : route === "/campaigns" ? (
            <Join />
          ) : (
            <Register />
          )}
        </Suspense>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
