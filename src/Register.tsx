import { useContext, useState } from "react";
import { Customer } from "./Customer";
import GoogleSignIn from "./GoogleSignIn";
import { api, Form, Loader } from "./ui";
export default function Register() {
  const { user } = useContext(Customer);
  const [draft, set] = useState<{ restaurant: string; email: string } | null>(
    () => JSON.parse(sessionStorage.getItem("registration") || "null"),
  );
  function reset() {
    sessionStorage.removeItem("registration");
    set(null);
  }
  if (user === undefined) return <Loader />;
  return (
    <div className="column">
      <article>
        <div className="eyebrow">FoodCentive for restaurants</div>
        {!draft ? (
          <>
            <h1>Register your restaurant</h1>
            <p>Use a business email connected to Google.</p>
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
                  defaultValue={user?.business ? user.email : ""}
                  maxLength={160}
                />
              </label>
              <button>Continue →</button>
            </Form>
          </>
        ) : (
          <>
            <h1>{draft.restaurant}</h1>
            {!user ? (
              <>
                <p>Verify {draft.email} with Google to start onboarding.</p>
                <GoogleSignIn />
              </>
            ) : !user.business || user.email !== draft.email ? (
              <>
                <p>
                  Use a business domain and sign in with the same address you
                  entered.
                </p>
                <Form
                  submit={async () => {
                    await api("logout");
                    location.reload();
                  }}
                >
                  <button>Switch Google account</button>
                </Form>
              </>
            ) : (
              <>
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
      </article>
      <a href="/dashboard">Already registered? Open dashboard →</a>
    </div>
  );
}
