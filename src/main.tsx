import Area from "./Area";
import { Loader } from "./ui";
import { lazy, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { api, Icon } from "./ui";

import "./theme.css";
const Admin = lazy(() => import("./Admin"));
const Join = lazy(() => import("./Join"));
const Owner = lazy(() => import("./Owner"));
const detail = /^\/campaigns\/(\d+)\/?$/.exec(location.pathname);
const route = detail
  ? "/campaigns"
  : location.hash === "#owner"
    ? "/dashboard"
    : location.pathname === "/explore.html"
      ? "/campaigns"
      : location.pathname;
import { useEffect, useRef } from "react";
import { Customer, Profile, type User } from "./Customer";
import Browse from "./Browse";
import "./customer.css";
import "./interface.css";
import "./refresh.css";
import "./social.css";
const Register = lazy(() => import("./Register"));
const restaurant = [
  "/restaurant",
  "/restaurant-campaigns",
  "/dashboard",
].includes(route);
const links = restaurant
  ? [
      ["/dashboard", "Dashboard"],
      ["/restaurant-campaigns", "Campaigns"],
      ["/restaurant", "Profile"],
    ]
  : [
      ["/", "Trending"],
      ["/discover", "Discover"],
      ["/campaigns", "Campaigns"],
      ["/profile", "Profile"],
    ];
window.addEventListener("keydown", (e) => {
  if (e.key === "Tab") document.body.classList.add("keyboard");
});
window.addEventListener(
  "pointerdown",
  () => document.body.classList.remove("keyboard"),
  true,
);
function App() {
  const [user, setUser] = useState<User | null>(),
    [error, setError] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const pending = useRef(new Set<string>());
  useEffect(() => {
    api<{ user: User | null; offline?: boolean }>("profile")
      .then((r) => {
        if (restaurant && route !== "/restaurant" && !r.user?.business) {
          location.replace("/restaurant");
          return;
        }
        const resume = new URLSearchParams(location.search).get("campaign");
        if (route === "/profile" && r.user && resume && /^\d+$/.test(resume)) {
          location.replace("/campaigns/" + resume);
          return;
        }
        setUser(r.user);
        if (r.offline)
          setError(
            "Preview mode. Only sample content is available while the service is offline.",
          );
      })
      .catch(() => {
        if (restaurant && route !== "/restaurant") {
          location.replace("/restaurant");
          return;
        }
        setUser(null);
        setError("Unable to load your account. Refresh to try again.");
      });
  }, []);
  function prompt() {
    modal.current?.showModal();
  }
  async function like(story: string) {
    if (!user) return prompt();
    if (pending.current.has(story)) return;
    pending.current.add(story);
    try {
      const liked = !user.likes.includes(story);
      await api("like", { story, liked });
      setUser(
        (u) =>
          u && {
            ...u,
            likes: liked
              ? [...u.likes, story]
              : u.likes.filter((id) => id !== story),
          },
      );
    } catch (e) {
      setError(String(e));
    } finally {
      pending.current.delete(story);
    }
  }
  return (
    <Customer.Provider value={{ user, prompt, like }}>
      <header>
        <a className="brand" href={restaurant ? "/restaurant" : "/"}>
          <img src="/favicon.svg" width="36" height="36" alt="" />
          FoodCentive
        </a>
        <nav aria-label={restaurant ? "Restaurant" : "Customer"}>
          {links.map(([url, label]) => (
            <a
              key={url}
              href={url}
              aria-current={
                url ===
                (route === "/trending" || route === "/index.html" ? "/" : route)
                  ? "page"
                  : undefined
              }
            >
              <Icon name={label} />
              <span>{label}</span>
            </a>
          ))}
        </nav>
        <Area />
      </header>
      <main
        className={
          route === "/" || route === "/trending" || route === "/index.html"
            ? "trending"
            : ""
        }
      >
        {restaurant && (
          <div className="return-row">
            <a href="/">
              <Icon name="Back" /> Customer
            </a>
            <span>Restaurant mode</span>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <Suspense fallback={<Loader />}>
          {route === "/admin" ? (
            <Admin />
          ) : route === "/restaurant" ? (
            <Register />
          ) : restaurant ? (
            <Owner />
          ) : route === "/campaigns" ? (
            <Join id={detail?.[1]} />
          ) : route === "/profile" ? (
            <Profile />
          ) : (
            <Browse discover={route === "/discover"} />
          )}
        </Suspense>
      </main>
      <dialog aria-labelledby="prompt-title" ref={modal}>
        <span className="badge-icon">
          <Icon name="Profile" />
        </span>
        <h2 id="prompt-title">Sign in to continue</h2>
        <p>Sign in to set your area, like videos and join campaigns.</p>
        <a
          className="pill"
          href={detail ? "/profile?campaign=" + detail[1] : "/profile"}
        >
          Sign In
        </a>

        <button className="dismiss" onClick={() => modal.current?.close()}>
          Keep Browsing
        </button>
      </dialog>
    </Customer.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
