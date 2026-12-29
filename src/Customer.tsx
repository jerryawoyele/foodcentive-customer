import { ProfileClips } from "./Browse";
import { ProfileCampaigns } from "./Join";
import { areaLabel } from "./Area";
import Settings from "./Settings";
import EmailSignIn from "./EmailSignIn";
import { PageSkeleton } from "./ui";
import { createContext, useEffect, useRef, useState, useContext } from "react";
import GoogleSignIn from "./GoogleSignIn";
import { api, Form, Icon } from "./ui";
export type User = {
  owned: number[];
  bagCount: number;
  autoplay: boolean;
  motion: boolean;
  id: number;
  area: string;
  promptArea: boolean;
  handle?: string;
  bio: string;
  color: number;
  business?: boolean;
  accountType: "restaurant" | "customer";
  requestState?: "pending" | "approved" | "rejected";
  requestedType?: string;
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
    id: number;
    ref: string | null;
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
export function SaveVideo({ story }: { story: string }) {
  const { user, like } = useContext(Customer);
  const liked = !!user?.likes.includes(story);
  return (
    <button
      className="heart"
      aria-label={liked ? "Remove from saved reviews" : "Save video"}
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
        <path d="M6 3H18V21L12 16L6 21Z" />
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
  if (user === undefined)
    return location.pathname === "/settings" ? (
      <PageSkeleton kind="settings" />
    ) : (
      <PageSkeleton kind="profile" />
    );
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
        <h1>{location.pathname === "/sign-in" ? "Sign in" : "Your profile"}</h1>
        <p>
          {new URLSearchParams(location.search).has("checkout")
            ? "Sign in to keep your bag, confirm delivery details and track your request. You’ll review the total before submitting."
            : "Sign in to save videos, join campaigns and track your entries."}
        </p>
        <GoogleSignIn />
        <EmailSignIn />
      </article>
    </div>
  );
}

function SocialProfile({ user }: { user: User }) {
  const editor = useRef<HTMLDialogElement>(null);
  const [tab, select] = useState(
      location.hash === "#campaigns"
        ? "Campaigns"
        : new URLSearchParams(location.search).has("liked") ||
            new URLSearchParams(location.search).has("saved")
          ? "Saved"
          : "Videos",
    ),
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
      {user.admin && (
        <a className="manage" href="/restaurant">
          <Icon name="Register" />
          <span>Switch to Restaurant</span>
          <Icon name="Arrow" />
        </a>
      )}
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
          <div className="profile-actions">
            <button
              onClick={() => {
                paint(user.color);
                editor.current?.showModal();
              }}
            >
              Edit profile
            </button>
            <a
              href="/settings"
              aria-label="Account settings"
              title="Account settings"
            >
              <Icon name="Gear" />
            </a>
          </div>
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
            [
              "Campaigns",
              new Set([...joins.map((j) => j.campaign), ...(user.owned || [])])
                .size,
            ],
            ["Saved", user.likes.length],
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
          <ProfileClips key="posts" />
        ) : (
          <article>
            <h2>Your videos</h2>
            <p>Your submitted videos will appear here.</p>
            <a href="/campaigns">Explore campaigns →</a>
          </article>
        ))}
      {tab === "Saved" &&
        (user.likes.length ? (
          <>
            <h2>Saved reviews</h2>
            <ProfileClips key="likes" liked />
          </>
        ) : (
          <article>
            <h2>Saved reviews</h2>
            <p>Open a video, expand its details and tap the bookmark.</p>
            <a href="/trending">Explore Trending →</a>
          </article>
        ))}
      {tab === "Campaigns" && <ProfileCampaigns />}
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

export function TypePicker({ restaurant = false }: { restaurant?: boolean }) {
  return (
    <div className="type-picker">
      <div role="group" aria-label="Account type">
        <a href="/profile" aria-current={!restaurant ? "page" : undefined}>
          <Icon name="Profile" /> Customer
        </a>
        <a href="/restaurant" aria-current={restaurant ? "page" : undefined}>
          <Icon name="Register" /> Restaurant
        </a>
      </div>
      <small>
        Choose your account type when joining. Existing accounts keep their
        current type.
      </small>
    </div>
  );
}
