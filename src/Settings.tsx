import { useState } from "react";
import type { User } from "./Customer";
import { Form, api, Icon } from "./ui";
import { AreaSelect } from "./Area";
export default function Settings({ user }: { user: User }) {
  const [area, change] = useState(user.area);
  return (
    <div className="column settings">
      <a className="back-link" href="/profile">
        <Icon name="Back" />
        Profile
      </a>
      <h1>Account settings</h1>
      <article>
        <h2>Account</h2>
        <strong>{user.name}</strong>
        <p>
          @{user.handle || "user_" + user.id} · {user.email}
        </p>
        <p>
          {user.admin
            ? "Administrator"
            : user.business
              ? "Restaurant account"
              : "Customer account"}
        </p>
        <a className="profile-link" href="/profile?edit=1">
          Edit profile <Icon name="Arrow" />
        </a>
      </article>
      <article>
        {!user.admin && (
          <section className="account-request">
            <h2>Account type</h2>
            {user.requestState === "pending" ? (
              <p role="status">
                Your request to switch to a {user.requestedType} account is
                awaiting admin review.
              </p>
            ) : (
              <>
                {user.requestState === "rejected" && (
                  <p>
                    Your last request was declined. You can submit a new
                    request.
                  </p>
                )}
                {user.requestState === "approved" && (
                  <p>Your account change was approved.</p>
                )}
                <p>
                  Changes require admin approval.{" "}
                  {user.business
                    ? "Switching to customer pauses your restaurant listings and removes management access."
                    : "Restaurant accounts can set up a menu and submit a storefront for review."}
                </p>
                <Form
                  submit={async () => {
                    await api("preferences", {
                      op: "requestRole",
                      to: user.business ? "customer" : "restaurant",
                    });
                    location.reload();
                  }}
                >
                  <button>
                    Request {user.business ? "customer" : "restaurant"} account
                  </button>
                </Form>
              </>
            )}
          </section>
        )}
        <h2>Preferences</h2>
        <Form
          submit={async (v) => {
            await api("preferences", {
              area,
              autoplay: !!v.autoplay,
              motion: false,
            });
            sessionStorage.setItem("fc-area", area);
            location.replace("/settings?saved=1");
          }}
        >
          <AreaSelect
            area={area}
            change={(v) => {
              change(v);
            }}
          />
          <p>
            Select Not Set to clear your area. Use the pin in the header to
            detect your city.
          </p>
          <label className="pref">
            <span>
              Autoplay videos<small>Play the active video on Trending.</small>
            </span>
            <input
              type="checkbox"
              name="autoplay"
              defaultChecked={user.autoplay}
            />
          </label>

          <button>Save preferences</button>
        </Form>
        {new URLSearchParams(location.search).has("saved") && (
          <p role="status">Preferences saved.</p>
        )}
      </article>
      <article>
        <h2>Sessions</h2>
        <Form
          submit={async (_, action) => {
            if (
              action === "logout-all" &&
              !confirm("Sign out on all devices, including this one?")
            )
              return;
            await api(action);
            location.replace("/profile");
          }}
        >
          <button value="logout">Sign out</button>
          <button className="dismiss" value="logout-all">
            Sign out on all devices
          </button>
        </Form>
      </article>
    </div>
  );
}
