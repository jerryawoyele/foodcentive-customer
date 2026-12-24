import { areaLabel } from "./Area";
import Settings from "./Settings";
import EmailSignIn from "./EmailSignIn";
import { Loader } from "./ui";
import { createContext, useEffect, useRef, useState, useContext } from "react";
import GoogleSignIn from "./GoogleSignIn";
import { api, Form, Icon } from "./ui";
export type User = {
  autoplay: boolean;
  motion: boolean;
  id: number;
  area: string;
  handle?: string;
  bio: string;
  color: number;
  business?: boolean;
  joins: {
    title: string;
    closes: string;
    campaign: number;
    decision: string;
    purchased: string;
  }[];
  admin?: boolean;
  name: string;
  email: string;
  likes: string[];
  entries: {
    campaign: number;
    title: string;
    restaurant: string;
    url: string;
    status: string;
  }[];
};
export const Customer = createContext<{
  user: User | null | undefined;
  prompt: () => void;
  like: (story: string) => void;
}>({ user: undefined, prompt: () => {}, like: () => {} });
export function Heart({ story }: { story: string }) {
  const { user, like } = useContext(Customer);
  const liked = !!user?.likes.includes(story);
  return (
    <button
      className="heart"
      aria-label={liked ? "Unlike video" : "Like video"}
      aria-pressed={liked}
      onClick={() => like(story)}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
        fill={liked ? "currentColor" : "none"}
      >
        <path d="M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z" />
      </svg>
    </button>
  );
}
function ManageRestaurant() {
  return (
    <a className="manage" href="/restaurant">
      <Icon name="Register" />
      <span>Manage a Restaurant</span>
      <Icon name="Arrow" />
    </a>
  );
}
export function Profile() {
  const { user } = useContext(Customer);
  if (user === undefined) return <Loader />;
  if (user && location.pathname === "/settings")
    return <Settings user={user} />;
  if (user) return <SocialProfile user={user} />;
  return (
    <div className="column account">
      <ManageRestaurant />
      <article className="signin google-profile">
        <span className="badge-icon">
          <Icon name="Profile" />
        </span>
        <h1>Your profile</h1>
        <p>Sign in to like videos, join campaigns and track your entries.</p>
        <GoogleSignIn />
        <EmailSignIn />
      </article>
    </div>
  );
}

function SocialProfile({ user }: { user: User }) {
  const editor = useRef<HTMLDialogElement>(null);
  const [tab, select] = useState("Videos"),
    [color, paint] = useState(user.color);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("edit")) {
      editor.current?.showModal();
      history.replaceState(null, "", "/profile");
    }
  }, []);
  const joins = user.joins.filter(
    (j, i, a) => a.findIndex((x) => x.campaign === j.campaign) === i,
  );
  const colors = ["#dfff65", "#d9ccff", "#ffba93", "#8de1cb", "#ffb9cd"];
  return (
    <div className="column social-home">
      {user.admin ? (
        <a className="manage" href="/admin">
          <Icon name="Dashboard" />
          <span>Open admin dashboard</span>
          <Icon name="Arrow" />
        </a>
      ) : user.business ? (
        <ManageRestaurant />
      ) : null}
      <article className="identity">
        <div
          className="cover"
          style={{ backgroundColor: colors[user.color] }}
        />
        <div className="persona">
          <span
            className="monogram"
            style={{ backgroundColor: colors[user.color] }}
          >
            {user.name
              .split(/\s+/)
              .slice(0, 2)
              .map((x) => x[0])
              .join("")
              .toUpperCase()}
          </span>
          <button
            onClick={() => {
              paint(user.color);
              editor.current?.showModal();
            }}
          >
            Edit profile
          </button>
        </div>
        <h1>{user.name}</h1>
        <div className="byline">
          @{user.handle || "user_" + user.id}
          {user.area && " · " + areaLabel(user.area)}
        </div>
        {user.bio && <p>{user.bio}</p>}
        <div className="counts">
          {[
            ["Videos", user.entries.length],
            ["Campaigns", joins.length],
            ["Liked", user.likes.length],
          ].map(([name, total]) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => select(String(name))}
            >
              <b>{total}</b>
              {name}
            </button>
          ))}
        </div>
      </article>
      {tab === "Videos" &&
        (user.entries.length ? (
          user.entries.map((e) => (
            <article key={e.url}>
              <div className="eyebrow">
                {e.restaurant} · {e.status}
              </div>
              <h3>{e.title}</h3>
              <a href={e.url} target="_blank" rel="noreferrer">
                Watch video ↗
              </a>
            </article>
          ))
        ) : (
          <article>
            <h2>Your videos</h2>
            <p>Join a campaign and submit your first video to see it here.</p>
            <a href="/campaigns">Explore campaigns →</a>
          </article>
        ))}
      {tab === "Liked" && (
        <article>
          <h2>Liked videos</h2>
          <p>
            Keep your favourite food finds here by tapping the heart on
            Trending.
          </p>
          <a href={user.likes.length ? "/?liked=1" : "/"}>
            {user.likes.length ? "Watch liked videos" : "Explore Trending"} →
          </a>
        </article>
      )}
      {tab === "Campaigns" &&
        (joins.length ? (
          joins.map((j) => (
            <article key={j.campaign}>
              <div className="eyebrow">
                {user.entries.find((e) => e.campaign === j.campaign)?.status ||
                  (j.decision === "Approved"
                    ? "Joined"
                    : "Receipt " + j.decision)}
              </div>
              <h3>{j.title}</h3>
              {j.closes >=
              new Date(Date.now() + 3600000).toISOString().slice(0, 10) ? (
                <a href={"/campaigns/" + j.campaign}>Open campaign →</a>
              ) : (
                "Ended"
              )}
            </article>
          ))
        ) : (
          <article>
            <a href="/campaigns">Find your first campaign →</a>
          </article>
        ))}
      <a className="settings-link" href="/settings">
        Account settings <Icon name="Arrow" />
      </a>
      <dialog ref={editor} aria-label="Edit profile" className="campaign-modal">
        <div className="modal-head">
          <h2>Edit profile</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => editor.current?.close()}
          >
            ×
          </button>
        </div>
        <Form
          submit={async (v) => {
            await api("save-profile", { ...v, color });
            location.reload();
          }}
        >
          <label>
            Display name
            <input
              required
              maxLength={60}
              name="name"
              defaultValue={user.name}
            />
          </label>
          <label>
            Username
            <input
              name="handle"
              maxLength={25}
              defaultValue={user.handle || ""}
              placeholder="e.g. lagosfoodie"
            />
          </label>
          <label>
            Bio
            <textarea
              name="bio"
              maxLength={160}
              defaultValue={user.bio}
              placeholder="What’s your favourite dish?"
            />
          </label>
          <p>Profile colour</p>
          <div className="swatches">
            {colors.map((v, i) => (
              <button
                key={v}
                type="button"
                aria-label={["Lime", "Lavender", "Peach", "Mint", "Pink"][i]}
                aria-pressed={color === i}
                style={{ background: v }}
                onClick={() => paint(i)}
              >
                {color === i ? "✓" : ""}
              </button>
            ))}
          </div>
          <button>Save changes</button>
        </Form>
      </dialog>
    </div>
  );
}
