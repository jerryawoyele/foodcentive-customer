import EmailSignIn from "./EmailSignIn";
import { Loader } from "./ui";
import { createContext, useContext } from "react";
import GoogleSignIn from "./GoogleSignIn";
import { api, Form, Icon } from "./ui";
export type User = {
  business?: boolean;
  joins: { campaign: number; decision: string; purchased: string }[];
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
  if (user)
    return (
      <div className="column">
        {user.business && !user.admin && <ManageRestaurant />}
        {user.admin && (
          <a className="manage" href="/admin">
            <Icon name="Dashboard" />
            <span>Open admin dashboard</span>
            <Icon name="Arrow" />
          </a>
        )}
        <section className="banner">
          <div className="eyebrow">
            {user.admin ? "Admin profile" : "Customer profile"}
          </div>
          <h1>{user.name}</h1>
          {user.email}
          <Form
            submit={async () => {
              await api("logout");
              location.assign("/");
            }}
          >
            <button>Sign out</button>
          </Form>
        </section>
        <h2>Liked videos ({user.likes.length})</h2>
        {user.likes.length ? (
          <a href="/?liked=1">Watch liked videos →</a>
        ) : (
          <p>Tap the heart on a video to save it here.</p>
        )}
        <h2>My campaigns</h2>
        {user.joins.some(
          (j) => !user.entries.some((e) => e.campaign === j.campaign),
        ) && (
          <p>
            <a href="/campaigns?filter=Joined">
              Check receipts and finish joined campaigns →
            </a>
          </p>
        )}
        {user.entries.length ? (
          user.entries.map((e) => (
            <article key={e.url}>
              <div className="eyebrow">
                {e.restaurant} · {e.status}
              </div>
              <h3>{e.title}</h3>
              <a href={e.url} target="_blank" rel="noreferrer">
                View video ↗
              </a>
            </article>
          ))
        ) : (
          <a href="/campaigns">Explore campaigns →</a>
        )}
      </div>
    );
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
