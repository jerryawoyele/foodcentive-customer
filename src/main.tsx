import { Footer, Info, pages } from "./Info";
import { Checkout, FoodProvider, Kitchen, Orders, BagButton } from "./Shop";

import { flushSync } from "react-dom";
import Area from "./Area";
import { PageSkeleton } from "./ui";
import { lazy, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { api, Icon } from "./ui";

import "./theme.css";
const Admin = lazy(() => import("./Admin"));
import Join from "./Join";
const Owner = lazy(() => import("./Owner"));
import { useEffect, useRef } from "react";
import { Customer, Profile, type User } from "./Customer";
import Browse from "./Browse";
import "./customer.css";
import "./interface.css";
import "./refresh.css";
import "./social.css";
import "./shop.css";
import "./home.css";
import { Wallet } from "./Wallet";
import { Complaints } from "./Info";
const Register = lazy(() => import("./Register"));
window.addEventListener("keydown", (e) => {
  if (e.key === "Tab") document.body.classList.add("keyboard");
});
window.addEventListener(
  "pointerdown",
  () => document.body.classList.remove("keyboard"),
  true,
);

let outside: HTMLDialogElement | null = null;
function backdrop(e: MouseEvent) {
  const dialog = e.target;
  if (!(dialog instanceof HTMLDialogElement)) return null;
  const r = dialog.getBoundingClientRect();
  return e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
    ? dialog
    : null;
}
document.addEventListener(
  "pointerdown",
  (e) => {
    outside = backdrop(e);
  },
  true,
);
document.addEventListener(
  "click",
  (e) => {
    const d = backdrop(e);
    if (
      d &&
      d === outside &&
      d.open &&
      !d.querySelector("fieldset:disabled") &&
      d.dispatchEvent(new Event("cancel", { cancelable: true }))
    )
      d.close();
    outside = null;
  },
  true,
);

const customerPages = new Set([
  "/",
  "/index.html",
  "/wallet",
  "/complaints",
  "/orders",
  "/bag",
  "/sign-in",
  "/admin",
  "/settings",
  ...pages,
  "/checkout",
  "/trending",
  "/discover",
  "/profile",
  "/campaigns",
]);
const campaignPath = /^\/campaigns\/(\d+)\/?$/;
const internalPage = (path: string) =>
  customerPages.has(path) || campaignPath.test(path);
const pageKey = () => location.pathname + location.search + location.hash;
type Notice = {
  id: number;
  message: string;
  destination: string;
  created: string;
  unread: boolean;
};
function Notifications({
  user,
  restaurant,
}: {
  user?: User | null;
  restaurant: boolean;
}) {
  const latest = useRef(0);
  const [updates, set] = useState<Notice[]>(),
    [open, setOpen] = useState(false),
    [failed, fail] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [location.href]);
  const unread = updates?.some((n) => n.unread);
  useEffect(() => {
    if (!user) return;
    let live = true,
      busy = false;
    async function check() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const { items } = await api<{ items: Notice[] }>("notifications", {
          restaurant,
        });
        if (live) {
          const newest = Math.max(0, ...items.map((item) => item.id));
          if (restaurant && newest > latest.current)
            window.dispatchEvent(new Event("restaurant-orders-changed"));
          latest.current = Math.max(latest.current, newest);
          set(items);
          fail(false);
        }
      } catch {
        if (live) fail(true);
      } finally {
        busy = false;
      }
    }
    check();
    const timer = setInterval(check, 6000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [open, user?.id, restaurant]);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (e.target instanceof Node && !box.current?.contains(e.target))
        setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        box.current?.querySelector("button")?.focus();
      }
    }
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="feature-tools" ref={box}>
      {open && (
        <div
          className="notice-backdrop"
          aria-hidden="true"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }}
        />
      )}
      <button
        aria-label={unread ? "Notifications, unread updates" : "Notifications"}
        title="Notifications"
        aria-expanded={open}
        aria-controls={open ? "feature-list" : undefined}
        onClick={() => setOpen(!open)}
      >
        <Icon name="Notifications" />
        {unread && <span className="notice-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div id="feature-list">
          <strong>Notifications</strong>
          {!user ? (
            <a href="/profile">Sign in to see updates</a>
          ) : (
            <>
              {failed && (
                <p role="status">Can’t refresh notifications. Retrying…</p>
              )}
              {!updates && !failed && <p>Checking for updates…</p>}
              {updates?.length === 0 && <p>No notifications yet.</p>}
              {updates?.map((n) => (
                <a
                  href={n.destination}
                  key={n.id}
                  className={n.unread ? "notice unread" : "notice"}
                  onClick={async (e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)
                      return;
                    e.preventDefault();
                    if (n.unread)
                      try {
                        await api("notifications", { read: n.id, restaurant });
                      } catch {
                        /* An unsuccessful acknowledgement stays unread. */
                      }
                    location.assign(n.destination);
                  }}
                >
                  <span>
                    {n.unread && <small>Unread · </small>}
                    {n.message}
                  </span>
                  <time dateTime={n.created}>
                    {new Date(n.created).toLocaleString("en-NG", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                </a>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
const invite = new URLSearchParams(location.search).get("invite");
if (invite && /^[A-F0-9]{12}$/i.test(invite))
  sessionStorage.setItem("fc-invite", invite);
function App() {
  const [page, setPage] = useState(pageKey);
  const detail = campaignPath.exec(location.pathname);
  const route = detail
    ? "/campaigns"
    : location.hash === "#owner"
      ? "/dashboard"
      : location.pathname === "/explore.html"
        ? "/campaigns"
        : location.pathname;
  const restaurant = [
    "/restaurant",
    "/restaurant-campaigns",
    "/menu",
    "/restaurant-orders",
    "/dashboard",
  ].includes(route);
  const links = restaurant
    ? [
        ["/dashboard", "Dashboard"],
        ["/menu", "Menu"],
        ["/restaurant-orders", "Orders"],
        ["/restaurant-campaigns", "Campaigns"],
        ["/restaurant", "Profile"],
      ]
    : [
        ["/", "Home"],
        ["/orders", "Orders"],
        ["/wallet", "Wallet"],
        ["/campaigns", "Campaigns"],
        ["/profile", "Profiles"],
      ];

  useEffect(() => {
    if (restaurant || !internalPage(location.pathname)) return;
    function switchPage() {
      document
        .querySelectorAll<HTMLDialogElement>("dialog[open]")
        .forEach((d) => d.close());
      flushSync(() => setPage(pageKey()));
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    function navigate(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !link ||
        link.target ||
        link.hasAttribute("download") ||
        link.origin !== location.origin ||
        (link.hash && link.hash !== "#campaigns") ||
        !internalPage(link.pathname) ||
        link.href === location.href
      )
        return;
      event.preventDefault();
      const story =
        document.querySelector<HTMLElement>(".reels")?.dataset.story;
      if (story) history.replaceState({ ...history.state, story }, "");
      history.pushState({ fromFoodCentive: true }, "", link.href);
      switchPage();
    }
    document.addEventListener("click", navigate);
    window.addEventListener("popstate", switchPage);
    return () => {
      document.removeEventListener("click", navigate);
      window.removeEventListener("popstate", switchPage);
    };
  }, []);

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
        const search = new URLSearchParams(location.search);
        if (route === "/sign-in" && r.user) {
          location.replace(
            search.has("checkout")
              ? "/checkout"
              : search.has("invitePage")
                ? "/campaigns?view=invite"
                : search.has("wallet")
                  ? "/wallet"
                  : "/profile",
          );
          return;
        }
        if (
          route === "/profile" &&
          r.user &&
          (search.has("orders") || search.has("dish"))
        ) {
          const dish = Number(search.get("dish"));
          location.replace(dish ? "/bag?dish=" + dish : "/orders");
          return;
        }
        const resume = new URLSearchParams(location.search).get("campaign");
        if (route === "/profile" && r.user && resume && /^\d+$/.test(resume)) {
          location.replace("/campaigns/" + resume);
          return;
        }
        if (route === "/settings" && !r.user) {
          location.replace("/profile");
          return;
        }
        document.documentElement.classList.toggle(
          "less-motion",
          !!r.user?.motion,
        );
        sessionStorage.setItem(
          "fc-area",
          r.user ? r.user.area : sessionStorage.getItem("guest-area") || "",
        );
        sessionStorage.setItem(
          "fc-profile",
          !r.user
            ? "guest"
            : r.user.admin || r.user.business
              ? "manager"
              : "customer",
        );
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
        <Area />
        {(!restaurant || user?.business) && (
          <Notifications
            restaurant={restaurant}
            user={user}
            key={user?.id ?? "guest"}
          />
        )}
        {!restaurant && <BagButton />}
        <nav aria-label={restaurant ? "Restaurant" : "Customer"}>
          {links.map(([url, label]) => (
            <a
              key={url}
              href={url}
              aria-current={
                url ===
                (["/checkout", "/bag"].includes(route)
                  ? "/orders"
                  : ["/trending", "/index.html", "/discover"].includes(route)
                    ? "/"
                    : route)
                  ? "page"
                  : undefined
              }
            >
              <Icon name={label} />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </header>
      <main
        className={
          (route === "/" || route === "/trending" || route === "/index.html") &&
          new URLSearchParams(location.search).has("story")
            ? "trending"
            : ["/", "/trending", "/index.html"].includes(route)
              ? "grid-page"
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
        <Suspense
          key={page}
          fallback={
            route === "/campaigns" ? (
              <PageSkeleton kind={detail ? "detail" : "campaigns"} />
            ) : (
              <PageSkeleton
                kind={
                  route === "/admin"
                    ? "admin"
                    : route === "/restaurant"
                      ? "restaurant"
                      : "workspace"
                }
              />
            )
          }
        >
          {route === "/wallet" ? (
            <Wallet />
          ) : route === "/complaints" ? (
            <Complaints />
          ) : route === "/checkout" ? (
            <Checkout />
          ) : route === "/orders" || route === "/bag" ? (
            <FoodProvider>
              <Orders />
            </FoodProvider>
          ) : route === "/menu" || route === "/restaurant-orders" ? (
            <Kitchen orders={route === "/restaurant-orders"} />
          ) : route === "/admin" ? (
            <>
              <a className="back-link" href="/profile">
                <Icon name="Back" /> Back to profile
              </a>
              <Admin />
            </>
          ) : route === "/restaurant" ? (
            <Register />
          ) : restaurant ? (
            <Owner />
          ) : route === "/campaigns" ? (
            <Join id={detail?.[1]} />
          ) : route === "/sign-in" ||
            route === "/profile" ||
            route === "/settings" ? (
            <FoodProvider>
              <Profile />
            </FoodProvider>
          ) : pages.includes(route) || !customerPages.has(route) ? (
            <Info route={route} />
          ) : (
            <FoodProvider>
              <Browse discover={route === "/discover"} />
            </FoodProvider>
          )}
        </Suspense>
      </main>
      {route === "/profile" && <Footer />}
      <dialog aria-labelledby="prompt-title" ref={modal}>
        <span className="badge-icon">
          <Icon name="Profile" />
        </span>
        <h2 id="prompt-title">Sign in to continue</h2>
        <p>
          {detail
            ? "Sign in so we can link your entry, proof and review status to your account. You’ll return to this campaign."
            : "Sign in to save videos to your profile. You can browse and build a bag without an account."}
        </p>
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
