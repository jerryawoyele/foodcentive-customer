import { createContext, useContext, useState } from "react";
import { api, Form, Icon } from "./ui";
export type User = {
  name: string;
  email: string;
  likes: string[];
  entries: { title: string; restaurant: string; url: string; status: string }[];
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
      <span>Manage Restaurant</span>
      <Icon name="Arrow" />
    </a>
  );
}
export function Profile() {
  const { user } = useContext(Customer);
  const [signup, setSignup] = useState(location.search === "?register");
  const [visible, setVisible] = useState(false);
  if (user === undefined) return <p>Loading profile…</p>;
  if (user)
    return (
      <div className="column">
        <ManageRestaurant />
        <section className="banner">
          <div className="eyebrow">Customer profile</div>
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
      <article className="signin">
        <span className="badge-icon">
          <Icon name="Profile" />
        </span>
        <h1>{signup ? "Create an account" : "Welcome back"}</h1>
        <p>
          {signup
            ? "Save your favourite videos and join campaigns across Lagos."
            : "Sign in to save videos and track your campaigns."}
        </p>
        <Form
          key={String(signup)}
          submit={async (values) => {
            await api(signup ? "signup" : "login", values);
            location.replace("/profile");
          }}
        >
          {signup && (
            <label>
              Name
              <input name="name" autoComplete="name" maxLength={60} required />
            </label>
          )}
          <label>
            Email
            <input type="email" name="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <span className="password">
              <input
                type={visible ? "text" : "password"}
                minLength={10}
                maxLength={128}
                name="password"
                autoComplete={signup ? "new-password" : "current-password"}
                required
              />
              <button
                type="button"
                onClick={() => setVisible(!visible)}
                aria-label={visible ? "Hide password" : "Show password"}
              >
                {visible ? "Hide" : "Show"}
              </button>
            </span>
          </label>
          {signup && <small>Use at least 10 characters.</small>}
          <button>{signup ? "Register" : "Sign in"}</button>
        </Form>
        <button
          className="secondary"
          onClick={() => {
            setVisible(false);
            setSignup(!signup);
          }}
        >
          {signup ? "Already registered? Sign in" : "Create an account"}
        </button>
      </article>
    </div>
  );
}
