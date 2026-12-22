import { api, Form, CopyCode } from "./ui";
import dish from "../dish0.jpg";
import "./theme.css";
import { useState } from "react";
export default function Register() {
  const [saved, setSaved] = useState<{ key: string; reference: string }>();
  return (
    <div className="split">
      <section className="spread">
        <div className="eyebrow">For restaurants</div>
        <h1>
          Get people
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
            ACROSS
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
                Location (neighbourhood)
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
