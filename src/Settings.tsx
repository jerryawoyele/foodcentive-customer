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
              ? "Business account"
              : "Customer account"}
        </p>
        <a className="profile-link" href="/profile?edit=1">
          Edit profile <Icon name="Arrow" />
        </a>
      </article>
      <article>
        <h2>Preferences</h2>
        <Form
          submit={async (v) => {
            await api("preferences", {
              area,
              autoplay: !!v.autoplay,
              motion: !!v.motion,
            });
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
          <label className="pref">
            <span>
              Reduce motion
              <small>
                Switch videos without smooth scrolling and limit animations.
              </small>
            </span>
            <input type="checkbox" name="motion" defaultChecked={user.motion} />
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
