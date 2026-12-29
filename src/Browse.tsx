import sampleMeals from "../sample-meals.json";
import { VideoOrder, Menu, Food, menuSelection } from "./Shop";
import Choice from "./Choice";
import { TabSkeleton, PageSkeleton } from "./ui";
import {
  useLayoutEffect,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Customer, SaveVideo } from "./Customer";
import { api, Icon } from "./ui";
type Store = { ref: string; restaurant: string; area: string };
type Story = Store & {
  campaign?: number;
  meal?: number;
  status?: string;
  has_artwork?: boolean;
  id: number;
  title: string;
  url: string;
  score: number;
};
type Catalog = { restaurants: Store[]; stories: Story[] };
const images = import.meta.glob<string>("../dish*.jpg", {
  eager: true,
  import: "default",
});
const posters = import.meta.glob<string>("../preview*.jpg", {
  eager: true,
  import: "default",
});
const poster = (id: number) => posters["../preview" + id + ".jpg"];
const clips = import.meta.glob<string>("../reel*.mp4", {
  eager: true,
  import: "default",
});
const samples = sampleMeals
  .filter((_, i) => i % 2 === 0)
  .map((m, id) => ({
    id,
    ref: m.ref,
    restaurant: m.restaurant,
    area: m.area,
    url: "",
    score: 0,
    title: m.name,
    meal: m.id,
    price: m.price,
  }));
const defaults = [
  "All meals",
  "Rice",
  "Burgers",
  "Shawarma",
  "Pizza",
  "Suya",
  "Salads",
];
const prices = samples.map((s) => s.price);
const key = (s: Story) => (s.url ? "video-" + s.id : s.ref);
const photo = (s: Story) => images["../dish" + s.id + ".jpg"];
const storeLink = (s: Store) =>
  "/discover?restaurant=" + encodeURIComponent(s.ref);

function Reel({ story: s, active }: { story: Story; active: boolean }) {
  const { user } = useContext(Customer);
  const meal = useContext(Food).meals?.find(
    (m) => m.id === s.meal && m.ref === s.ref,
  );
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false),
    [details, setDetails] = useState(false);
  useEffect(() => {
    const clip = video.current;
    if (!active) {
      setPlaying(false);
      setDetails(false);
    } else if (
      clip &&
      user !== undefined &&
      user?.autoplay !== false &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      clip.play().catch(() => {});
  }, [active, user?.autoplay, user === undefined]);
  useEffect(() => {
    if (!active || !details) return;
    const viewer = bar.current?.closest("dialog");
    function dismiss(event: Event) {
      event.preventDefault();
      setDetails(false);
    }
    viewer?.addEventListener("cancel", dismiss);
    return () => viewer?.removeEventListener("cancel", dismiss);
  }, [active, details]);
  return (
    <section className="reel" aria-label={s.title} aria-hidden={!active}>
      {s.url ? (
        active ? (
          <div className="social-player">
            <iframe
              src={embed(s.url)}
              title={s.title}
              allowFullScreen
              loading="lazy"
            />
            <a href={s.url} target="_blank" rel="noreferrer">
              Open original ↗
            </a>
          </div>
        ) : null
      ) : (
        <>
          <img className="ambient" src={photo(s)} alt="" loading="lazy" />
          <img
            className="still"
            width={540}
            height={960}
            src={poster(s.id)}
            alt=""
            loading={active ? "eager" : "lazy"}
          />
          {active && (
            <video
              ref={video}
              src={clips["../reel" + s.id + ".mp4"]}
              playsInline
              muted
              loop
              preload="none"
              width={540}
              height={960}
              poster={poster(s.id)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.duration)
                  v.parentElement?.style.setProperty(
                    "--played",
                    String(v.currentTime / v.duration),
                  );
              }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
          )}
          <button
            className="play"
            aria-label={
              details
                ? "Close video details"
                : playing
                  ? "Pause video"
                  : "Play video"
            }
            onClick={() => {
              if (details) return setDetails(false);
              const v = video.current;
              if (v) v.paused ? v.play().catch(() => {}) : v.pause();
            }}
          >
            {!playing && active ? "▶" : ""}
          </button>
          <span className="sample">Sample story</span>
          <span className="timeline" aria-hidden="true" />
        </>
      )}
      {s.url && details && (
        <button
          className="play"
          aria-label="Close video details"
          onClick={() => setDetails(false)}
        />
      )}
      <div ref={bar} className="reelbar">
        {details && (
          <div className="more">
            {(!s.status || s.status === "Approved") && (
              <SaveVideo story={key(s)} />
            )}
            <h3>{s.title}</h3>
            <p>
              {s.url
                ? (s.status || "Approved") + " campaign entry"
                : [
                    "The rice tastes properly smoky. Get extra plantain!",
                    "Crispy edges, soft bun. Worth the mess.",
                    "The garlic sauce made this wrap.",
                    "Big slices with a lovely thin crust.",
                    "Ask for extra onions and yaji.",
                    "Fresh greens and a generous scoop of avocado.",
                  ][s.id]}
            </p>
            {s.ref && s.ref !== "social" ? (
              <a
                href={
                  storeLink(s) +
                  "&video=" +
                  encodeURIComponent(key(s)) +
                  "&source=" +
                  (location.pathname === "/profile"
                    ? s.status
                      ? "posts"
                      : "liked"
                    : location.pathname === "/discover"
                      ? "discover"
                      : location.pathname === "/trending"
                        ? "trending"
                        : "home")
                }
              >
                View restaurant ↗
              </a>
            ) : s.campaign ? (
              <a href={"/campaigns/" + s.campaign}>View campaign ↗</a>
            ) : null}
          </div>
        )}
        <button
          className="kitchen"
          aria-expanded={details}
          onClick={() => setDetails(!details)}
        >
          <span className="venue">
            {s.restaurant}
            <small>
              {meal && (
                <b className="reel-price">
                  ₦{meal.price.toLocaleString("en-NG")}
                </b>
              )}
              {s.area}
            </small>
          </span>
          <span className="chevron">
            <Icon name="Up" />
          </span>
        </button>
        {active && s.meal ? <VideoOrder id={s.meal} store={s.ref} /> : null}
      </div>
    </section>
  );
}
function Feed({ items, initial }: { items: Story[]; initial?: number }) {
  const reels = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(initial ?? 0);
  const current = useRef(0);

  const frame = useRef(0);
  function jump(i: number, instant = false) {
    const el = reels.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    const top = Math.min(items.length - 1, Math.max(0, i)) * el.clientHeight;
    const from = el.scrollTop,
      start = performance.now();
    el.style.scrollSnapType = "none";
    function step(now: number) {
      if (!el) return;
      const t =
        instant || matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 1
          : Math.min(1, Math.max(0, (now - start) / 320));
      el.scrollTop = from + (top - from) * (1 - (1 - t) ** 3);
      if (t < 1) frame.current = requestAnimationFrame(step);
      else {
        frame.current = 0;
        el.style.removeProperty("scroll-snap-type");
      }
    }
    step(start);
  }
  useLayoutEffect(() => {
    const target =
      history.state?.story ?? new URLSearchParams(location.search).get("story");
    const start = initial ?? items.findIndex((s) => key(s) === target);
    if (start > 0) {
      current.current = start;
      jump(start, true);
      setIndex(start);
    }
    function arrows(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]:not(.watch-dialog)")) return;
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(e.key)) {
        e.preventDefault();
        const el = reels.current!;
        jump(
          Math.round(el.scrollTop / el.clientHeight) +
            (e.key.endsWith("Up") ? -1 : 1),
        );
      }
    }
    const el = reels.current;
    if (!el) return;
    const nested = (target: EventTarget | null) => {
      if (target instanceof Element && target.closest(".dish-modal"))
        return true;
      const panel =
        target instanceof Element ? target.closest(".reelbar") : null;
      return panel && panel.scrollHeight > panel.clientHeight;
    };
    // Collapse the momentum tail of a trackpad flick into a single page.
    let distance = 0,
      last = 0,
      consumed = false;
    function wheel(e: WheelEvent) {
      if (
        e.ctrlKey ||
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ||
        nested(e.target) ||
        !e.cancelable
      )
        return;
      e.preventDefault();
      const now = performance.now();
      if (now - last > 115) {
        distance = 0;
        consumed = false;
      }
      last = now;
      if (consumed) return;
      distance +=
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el!.clientHeight : 1);
      if (Math.abs(distance) < 24) return;
      consumed = true;
      jump(current.current + Math.sign(distance));
    }
    const viewer = el.closest<HTMLDialogElement>("dialog.watch-dialog");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let dismissTimer = 0;
    let closing = false;
    function pull(dx: number, dy: number) {
      if (!viewer || closing) return;
      window.clearTimeout(dismissTimer);
      const fraction = Math.min(1, Math.hypot(dx, dy) / viewer.clientWidth);
      viewer.dataset.pull = "drag";
      if (!reduced.matches) {
        viewer.style.transform =
          "translate3d(" +
          dx * 0.55 +
          "px," +
          dy * 0.55 +
          "px,0) scale(" +
          (1 - fraction * 0.45) +
          ")";
        viewer.style.borderRadius = 24 + fraction * 32 + "px";
      }
      viewer.style.opacity = String(1 - fraction * 0.4);
    }
    function resetPull() {
      window.clearTimeout(dismissTimer);
      closing = false;
      if (!viewer) return;
      delete viewer.dataset.pull;
      viewer.style.removeProperty("transform");
      viewer.style.removeProperty("opacity");
      viewer.style.removeProperty("border-radius");
    }
    function releasePull(dx: number, dy: number, elapsed: number) {
      if (!viewer || closing) return;
      const distance = Math.hypot(dx, dy);
      closing =
        distance >= Math.min(150, viewer.clientWidth * 0.24) ||
        (distance >= 38 && distance / Math.max(1, elapsed) > 0.55);
      const direction = Math.max(1, distance);
      viewer.dataset.pull = closing ? "close" : "return";
      viewer.style.opacity = closing ? "0" : "1";
      viewer.style.removeProperty("border-radius");
      viewer.style.transform =
        closing && !reduced.matches
          ? "translate3d(" +
            (dx / direction) * 38 +
            "%," +
            (dy / direction) * 38 +
            "%,0) scale(0.4)"
          : "none";
      window.clearTimeout(dismissTimer);
      dismissTimer = window.setTimeout(
        () => {
          if (closing) viewer.close();
          resetPull();
        },
        reduced.matches ? 0 : 210,
      );
    }
    let settleTimer = 0;
    let drag:
      | {
          x: number;
          y: number;
          start: number;
          time: number;
          moving: boolean;
          sideways?: boolean;
        }
      | undefined;
    function canPull(target: EventTarget | null) {
      return (
        viewer &&
        !closing &&
        target instanceof Element &&
        !target.closest(".reelbar, a, .dish-modal")
      );
    }
    // A vertical swipe in the middle still scrolls the feed. The side
    // strips also accept straight up/down pulls for dismissal.
    function isPull(startX: number, dx: number, dy: number) {
      if (!viewer) return false;
      const bounds = viewer.getBoundingClientRect();
      const edge = Math.min(48, bounds.width * 0.12);
      return (
        startX - bounds.left < edge ||
        bounds.right - startX < edge ||
        Math.abs(dx) >= Math.abs(dy) * 0.65
      );
    }
    function begin(e: TouchEvent) {
      if (e.touches.length !== 1 || nested(e.target)) {
        finish();
        return;
      }
      const t = e.touches[0];
      drag = {
        x: t.clientX,
        y: t.clientY,
        start: current.current,
        time: e.timeStamp,
        moving: false,
      };
    }
    function move(e: TouchEvent) {
      if (!drag || e.touches.length !== 1 || !e.cancelable) return;
      const dx = e.touches[0].clientX - drag.x;
      const dy = drag.y - e.touches[0].clientY;
      if (
        !drag.moving &&
        !drag.sideways &&
        Math.hypot(dx, dy) >= 6 &&
        isPull(drag.x, dx, dy) &&
        canPull(e.target)
      )
        drag.sideways = true;
      if (drag.sideways) {
        e.preventDefault();
        pull(dx, -dy);
        return;
      }
      if (!drag.moving) {
        if (Math.abs(dy) < 6) return;
        if (Math.abs(dy) < Math.abs(dx)) {
          if (Math.abs(dx) < 8) return;
          drag = undefined;
          return;
        }
        cancelAnimationFrame(frame.current);
        frame.current = 0;
        drag.moving = true;
        el!.style.scrollSnapType = "none";
      }
      e.preventDefault();
      const h = el!.clientHeight;
      el!.scrollTop = drag.start * h + Math.max(-h, Math.min(h, dy));
    }
    function finish(e?: TouchEvent) {
      const swipe = drag;
      drag = undefined;
      if (swipe?.sideways) {
        releasePull(
          e?.type === "touchend" ? e.changedTouches[0].clientX - swipe.x : 0,
          e?.type === "touchend" ? e.changedTouches[0].clientY - swipe.y : 0,
          (e?.timeStamp || 0) - swipe.time,
        );
        return;
      }
      if (!swipe?.moving) return;
      const dy =
        e?.type === "touchend" ? swipe.y - e.changedTouches[0].clientY : 0;
      const speed =
        Math.abs(dy) / Math.max(1, (e?.timeStamp || 0) - swipe.time);
      const advance =
        Math.abs(dy) > el!.clientHeight * 0.23 ||
        (Math.abs(dy) > 24 && speed > 0.35);
      const target = swipe.start + (advance ? Math.sign(dy) : 0);
      // Keep snapping disabled during the settle animation so the browser
      // doesn't first jump to the closest edge.
      jump(target);
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(restore, 650);
    }
    function restore() {
      if (!drag?.moving && !frame.current)
        el!.style.removeProperty("scroll-snap-type");
    }
    let mouse:
      | { id: number; x: number; y: number; time: number; moving: boolean }
      | undefined;
    function pointerStart(e: PointerEvent) {
      if (e.pointerType === "touch" || e.button !== 0 || !canPull(e.target))
        return;
      mouse = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        time: e.timeStamp,
        moving: false,
      };
    }
    function pointerMove(e: PointerEvent) {
      if (!mouse || e.pointerId !== mouse.id) return;
      const dx = e.clientX - mouse.x;
      if (!mouse.moving) {
        if (Math.max(Math.abs(dx), Math.abs(e.clientY - mouse.y)) < 8) return;
        if (!isPull(mouse.x, dx, e.clientY - mouse.y)) {
          mouse = undefined;
          return;
        }
        mouse.moving = true;
        el!.setPointerCapture(e.pointerId);
      }
      pull(dx, e.clientY - mouse.y);
    }
    function pointerEnd(e: PointerEvent) {
      if (!mouse || e.pointerId !== mouse.id) return;
      if (mouse.moving)
        releasePull(
          e.type === "pointerup" ? e.clientX - mouse.x : 0,
          e.type === "pointerup" ? e.clientY - mouse.y : 0,
          e.timeStamp - mouse.time,
        );
      mouse = undefined;
    }
    function pointerLeave() {
      if (!mouse?.moving) mouse = undefined;
    }
    el.addEventListener("pointerdown", pointerStart);
    el.addEventListener("pointermove", pointerMove);
    el.addEventListener("pointerup", pointerEnd);
    el.addEventListener("pointercancel", pointerEnd);
    el.addEventListener("lostpointercapture", pointerEnd);
    el.addEventListener("pointerleave", pointerLeave);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", begin, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", finish);
    el.addEventListener("touchcancel", finish);
    el.addEventListener("scrollend", restore);
    const resize = new ResizeObserver(() => jump(current.current, true));
    if (reels.current) resize.observe(reels.current);
    window.addEventListener("keydown", arrows);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame.current);
      window.clearTimeout(settleTimer);
      resetPull();
      el.removeEventListener("pointerdown", pointerStart);
      el.removeEventListener("pointermove", pointerMove);
      el.removeEventListener("pointerup", pointerEnd);
      el.removeEventListener("pointercancel", pointerEnd);
      el.removeEventListener("lostpointercapture", pointerEnd);
      el.removeEventListener("pointerleave", pointerLeave);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchstart", begin);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", finish);
      el.removeEventListener("touchcancel", finish);
      el.removeEventListener("scrollend", restore);
      window.removeEventListener("keydown", arrows);
    };
  }, [items.length]);
  if (!items.length)
    return (
      <p>
        No videos here yet. <a href="/">See Trending</a>
      </p>
    );
  return (
    <div className="stage">
      <div
        className="reels"
        data-story={items[index] ? key(items[index]) : undefined}
        ref={reels}
        aria-label="Review feed"
        onScroll={(e) => {
          const el = e.currentTarget;
          current.current = Math.max(
            0,
            Math.min(
              items.length - 1,
              Math.round(el.scrollTop / el.clientHeight),
            ),
          );
          setIndex(current.current);
        }}
      >
        {items.map((s, i) =>
          Math.abs(index - i) <= 1 ? (
            <Reel story={s} key={key(s)} active={index === i} />
          ) : (
            <div key={key(s)} className="reel" aria-hidden="true" />
          ),
        )}
      </div>
      <div className="rocker" role="group" aria-label="Video navigation">
        <button
          aria-label="Previous review"
          disabled={!index}
          onClick={() => jump(index - 1)}
        >
          <Icon name="Up" />
        </button>

        <button
          aria-label="Next review"
          disabled={index === items.length - 1}
          onClick={() => jump(index + 1)}
        >
          <Icon name="Down" />
        </button>
      </div>
    </div>
  );
}
function embed(link: string) {
  const u = new URL(link);
  const id = u.pathname.split("/").filter(Boolean).pop();
  if (u.hostname === "youtu.be")
    return "https://www.youtube-nocookie.com/embed/" + id;
  if (u.hostname === "www.instagram.com")
    return "https://www.instagram.com/reel/" + id + "/embed/";
  if (u.hostname === "www.tiktok.com")
    return "https://www.tiktok.com/player/v1/" + id;
}

function coverFor(s: Story) {
  return !s.url
    ? poster(s.id)
    : s.has_artwork
      ? "/api/artwork?id=" + s.campaign
      : s.url.startsWith("https://youtu.be/")
        ? "https://i.ytimg.com/vi/" + s.url.split("/").pop() + "/hqdefault.jpg"
        : null;
}
function ClipPlaceholder() {
  return (
    <div className="clip-placeholder" aria-hidden="true">
      <span className="clip-frame" />
      <span />
      <span />
    </div>
  );
}

function useViewer(items: Story[], resume = true) {
  const viewer = useRef<HTMLDialogElement>(null);
  const [selected, pick] = useState<number | null>(null);
  const [playlist, setPlaylist] = useState<Story[]>([]);
  function open(i: number) {
    setPlaylist(items);
    viewer.current?.showModal();
    pick(i);
  }
  useEffect(() => {
    if (!resume) return;
    const target =
      history.state?.story ?? new URLSearchParams(location.search).get("watch");
    if (!target) return;
    const index = items.findIndex((s) => key(s) === target);
    if (index < 0) return;
    const url = new URL(location.href);
    url.searchParams.delete("watch");
    history.replaceState({ ...history.state, story: null }, "", url);
    open(index);
  }, [items]);
  return {
    open,
    selected,
    dialog: (
      <dialog
        ref={viewer}
        className="watch-dialog"
        aria-label="Video viewer"
        onClose={(event) => {
          if (event.target === event.currentTarget) pick(null);
        }}
      >
        <button
          className="exit-player"
          aria-label="Close video"
          onClick={() => viewer.current?.close()}
        >
          <Icon name="Close" />
        </button>
        {selected !== null && (
          <div className="trending">
            <Feed items={playlist} initial={selected} />
          </div>
        )}
      </dialog>
    ),
  };
}
export function WatchVideo({
  video,
  children,
}: {
  video: Pick<Story, "id" | "url" | "title" | "restaurant" | "status"> &
    Partial<Pick<Story, "ref" | "area" | "campaign">>;
  children: React.ReactNode;
}) {
  const { open, dialog } = useViewer(
    [{ ref: "", area: "", score: 0, ...video }],
    false,
  );
  return (
    <>
      <button type="button" className="watch-link" onClick={() => open(0)}>
        {children}
      </button>
      {dialog}
    </>
  );
}
function DiscoverMeals({
  items,
  ...options
}: {
  items: Story[];
  search: string;
  category: string;
  sort: string;
  heading: React.ReactNode;
}) {
  const { meals } = useContext(Food);
  const linked = (story: Story, meal: { id: number; ref: string }) =>
    story.meal === meal.id && story.ref === meal.ref;
  const standalone = items.filter((s) => !meals?.some((m) => linked(s, m)));
  const playlist = [
    ...(menuSelection(meals, options) ?? []).flatMap((m) =>
      items.filter((s) => linked(s, m)),
    ),
    ...standalone,
  ];
  const { grid, card, dialog } = useVideoCards(playlist, playlist.length);
  function watch(s: Story) {
    return (
      <div key={key(s)} className="meal-preview">
        {card(
          s,
          playlist.indexOf(s),
          s.url ? <strong>{s.title}</strong> : null,
        )}
      </div>
    );
  }
  return (
    <div ref={grid}>
      <Menu
        {...options}
        preview={(m) => items.filter((s) => linked(s, m)).map(watch)}
      >
        {standalone.length > 0 &&
          standalone.map((s) => (
            <article key={key(s)}>
              {watch(s)}
              <a href={storeLink(s)}>
                {s.restaurant} · {s.area}
              </a>
              <SaveVideo story={key(s)} />
            </article>
          ))}
      </Menu>
      {dialog}
    </div>
  );
}
function useVideoCards(
  items: Story[],
  ready: number,
  onCover?: (id: string) => void,
) {
  const { selected, open, dialog } = useViewer(items);

  const { user } = useContext(Customer);
  const grid = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [automatic, setAutomatic] = useState(false);
  const [foreground, setForeground] = useState(!document.hidden);
  const enabled =
    selected === null &&
    foreground &&
    user !== undefined &&
    user?.autoplay !== false;
  const [visible, setVisible] = useState<number[]>([]);
  const played = useRef(new Set<number>());
  const failed = useRef(new Set<number>());
  const chosen = useRef<number | null>(null);
  const holdTimer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  function cancelHold() {
    window.clearTimeout(holdTimer.current);
  }
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion:reduce)");
    function update() {
      setForeground(!document.hidden);
      setAutomatic(!reduce.matches);
    }
    update();
    reduce.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      cancelHold();
      reduce.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const identity = items.map(key).join("|");
  useLayoutEffect(() => {
    played.current.clear();
    failed.current.clear();
    chosen.current = null;
    cancelHold();
    setVisible([]);
    setPreview(null);
  }, [identity]);
  useEffect(() => {
    if (!enabled) {
      cancelHold();
      chosen.current = null;
      setPreview(null);
      setVisible([]);
      return;
    }
    const header = document.querySelector("header");
    const nav = header?.querySelector("nav");
    const frames = grid.current?.querySelectorAll<HTMLElement>(
      ".clip-frame[data-index]",
    );
    let observer: IntersectionObserver;
    function observeGrid() {
      observer?.disconnect();
      const top = header?.offsetHeight ?? 0;
      const bottom =
        nav && getComputedStyle(nav).position === "fixed"
          ? nav.offsetHeight
          : 0;
      // A tall card may never fit completely in a landscape viewport.
      const height = Math.max(1, window.innerHeight - top - bottom);
      const frameHeight = frames?.[0]?.offsetHeight || height;
      const threshold = Math.min(0.55, (0.55 * height) / frameHeight);
      const inView = new Set<number>();
      const current = new IntersectionObserver(
        (entries) => {
          if (observer !== current) return;
          for (const entry of entries) {
            const i = Number((entry.target as HTMLElement).dataset.index);
            if (entry.isIntersecting && entry.intersectionRatio >= threshold) {
              inView.add(i);
            } else {
              inView.delete(i);
              if (chosen.current === i) chosen.current = null;
            }
          }
          setVisible([...inView]);
        },
        {
          threshold: [0, threshold],
          rootMargin: "-" + top + "px 0px -" + bottom + "px",
        },
      );
      observer = current;
      frames?.forEach((frame) => observer.observe(frame));
    }
    observeGrid();
    window.addEventListener("resize", observeGrid);
    return () => {
      window.removeEventListener("resize", observeGrid);
      observer.disconnect();
    };
  }, [enabled, ready, identity]);

  function playable(i: number) {
    const story = items[i];
    return (
      story &&
      (!story.url || (embed(story.url) && !story.url.includes("instagram.com")))
    );
  }
  function prioritize(i: number) {
    if (!enabled || !playable(i)) return;
    chosen.current = i;
    failed.current.delete(i);
    played.current.add(i);
    setPreview(i);
  }
  // Draw without replacement among visible cards. Never reorder the grid.
  function advance() {
    chosen.current = null;
    const choices =
      automatic && enabled
        ? visible.filter(
            (i) => playable(i) && !failed.current.has(i) && i !== preview,
          )
        : [];
    if (!choices.length) {
      setPreview(null);
      return;
    }
    const firstPreview = played.current.size === 0;
    let pool = choices.filter((i) => !played.current.has(i));
    if (!pool.length) {
      played.current.clear();
      pool = choices;
    }
    const next = firstPreview
      ? Math.min(...pool)
      : pool[Math.floor(Math.random() * pool.length)];
    played.current.add(next);
    setPreview(next);
  }
  useEffect(() => {
    if (!enabled || chosen.current !== null) return;
    if (!automatic) {
      setPreview(null);
      return;
    }
    if (preview === null || !visible.includes(preview)) advance();
  }, [enabled, automatic, visible, preview, ready]);
  const external = preview === null ? null : items[preview]?.url;
  const nextPreview = useRef(advance);
  useLayoutEffect(() => {
    nextPreview.current = advance;
  });
  // Embedded players don't expose a native ended event to the parent page.
  useEffect(() => {
    if (!enabled || preview === null) return;
    const node =
      grid.current?.querySelector<HTMLVideoElement>("video.grid-preview");
    const timer = window.setTimeout(
      () => {
        if (!node || node.paused || node.readyState < 2) nextPreview.current();
      },
      external ? 8000 : 12000,
    );
    return () => window.clearTimeout(timer);
  }, [enabled, preview, external]);

  function card(s: Story, i: number, caption?: React.ReactNode) {
    const cover = coverFor(s);
    return (
      <button
        type="button"
        key={key(s)}
        className="clip-card"
        aria-label={caption ? undefined : "Watch " + s.title}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse" || e.pointerType === "pen")
            prioritize(i);
        }}
        onPointerDown={(e) => {
          cancelHold();
          held.current = false;
          if (!e.isPrimary || !enabled || !playable(i)) return;
          holdTimer.current = window.setTimeout(() => {
            held.current = true;
            prioritize(i);
          }, 250);
        }}
        onPointerUp={cancelHold}
        onPointerCancel={cancelHold}
        onPointerLeave={cancelHold}
        onContextMenu={(e) => {
          if (held.current) e.preventDefault();
        }}
        onClick={(e) => {
          if (e.detail && held.current) {
            held.current = false;
            return;
          }
          open(i);
        }}
      >
        <span className="clip-frame" data-index={i}>
          {cover ? (
            <img
              loading={i < 2 ? "eager" : "lazy"}
              fetchPriority={i < 2 ? "high" : "low"}
              onLoad={() => onCover?.(key(s))}
              onError={(e) => {
                e.currentTarget.hidden = true;
                onCover?.(key(s));
              }}
              decoding="async"
              src={cover}
              alt=""
            />
          ) : (
            <span className="clip-label">{s.restaurant}</span>
          )}

          {enabled &&
            preview === i &&
            (!s.url ? (
              <video
                className="grid-preview"
                muted
                playsInline
                autoPlay
                loop={
                  automatic &&
                  !visible.some(
                    (j) => j !== i && playable(j) && !failed.current.has(j),
                  )
                }
                onEnded={advance}
                onError={() => {
                  failed.current.add(i);
                  advance();
                }}
                src={clips["../reel" + s.id + ".mp4"]}
              />
            ) : embed(s.url) && !s.url.includes("instagram.com") ? (
              <iframe
                className="grid-preview"
                tabIndex={-1}
                title={s.title}
                aria-hidden="true"
                allow="autoplay"
                src={
                  embed(s.url) +
                  "?autoplay=1&mute=1&muted=1&controls=0&playsinline=1"
                }
              />
            ) : null)}
          <svg className="clip-badge" viewBox="0 0 24 24" aria-hidden="true">
            <rect width="22" height="22" x="1" y="1" rx="6" fill="white" />
            <path fill="#25172d" d="M9 6.5v11L18 12z" />
          </svg>
        </span>
        {caption}
      </button>
    );
  }
  return { grid, dialog, card };
}
export function VideoGrid({
  items,
  profile = false,
}: {
  items: Story[];
  profile?: boolean;
}) {
  const [limit, more] = useState(12);
  const { meals: menu } = useContext(Food);
  const count = Math.min(limit, items.length);
  const [released, release] = useState(2);
  const ready = Math.min(released, count);
  const [finished, finish] = useState<Set<string>>(() => new Set());
  const settled = items
    .slice(Math.max(0, ready - 2), ready)
    .every((s) => !coverFor(s) || finished.has(key(s)));
  // Only request the next pair near the viewport. Don't stall on a slow image.
  useEffect(() => {
    if (ready >= count) return;
    const next = grid.current?.querySelector(".clip-placeholder");
    if (!next) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(timer);
        if (entry.isIntersecting)
          timer = window.setTimeout(
            () => release(ready + 2),
            settled ? 80 : 1800,
          );
      },
      { rootMargin: "240px" },
    );
    observer.observe(next);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [ready, count, settled]);

  const { grid, dialog, card } = useVideoCards(items, ready, (id) =>
    finish((old) => new Set(old).add(id)),
  );
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const next = sentinel.current;
    if (!next || limit >= items.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          more((n) => n + 12);
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(next);
    return () => observer.disconnect();
  }, [limit, items.length]);

  return (
    <>
      <div ref={grid} className={"clip-grid" + (profile ? " compact" : "")}>
        {items.slice(0, limit).map((s, i) => {
          if (i >= ready) return <ClipPlaceholder key={key(s)} />;
          return (
            <div key={key(s)} className="clip-item">
              {card(
                s,
                i,
                <>
                  {" "}
                  <strong>{s.title}</strong>
                  {s.meal &&
                    menu
                      ?.filter((m) => m.id === s.meal && m.ref === s.ref)
                      .map((m) => (
                        <span className="clip-price" key={m.id}>
                          ₦{m.price.toLocaleString("en-NG")}
                          {m.id < 0 ? " · Sample" : ""}
                        </span>
                      ))}
                  <small>{s.status || s.restaurant}</small>
                </>,
              )}
            </div>
          );
        })}
      </div>
      <div ref={sentinel} />
      {dialog}
    </>
  );
}
export function ProfileClips({ liked = false }: { liked?: boolean }) {
  const { user } = useContext(Customer);
  const [list, set] = useState<Story[]>();
  const [error, fail] = useState(false);
  useEffect(() => {
    if (liked)
      api<Catalog>("browse")
        .then((c) => set([...c.stories, ...samples]))
        .catch(() => fail(true));
  }, [liked]);
  if (!user) return null;
  if (liked && error) return <p role="alert">Unable to load saved videos.</p>;
  if (liked && !list) return <TabSkeleton />;
  const items = liked
    ? list!.filter((s) => user.likes.includes(key(s)))
    : user.entries.map((e) => ({
        ...e,
        ref: e.ref || "social",
        area: "",
        score: 0,
      }));
  return items.length ? (
    <VideoGrid items={items} profile />
  ) : (
    <p>No videos available yet.</p>
  );
}
export default function Browse({ discover }: { discover: boolean }) {
  const query = new URLSearchParams(location.search);
  const { user } = useContext(Customer);
  const [catalog, setCatalog] = useState<Catalog>(),
    [failed, setFailed] = useState(false);
  const [search, setSearch] = useState(""),
    [category, setCategory] = useState(0),
    [sort, setSort] = useState("");
  useEffect(() => {
    api<Catalog>("browse")
      .then(setCatalog)
      .catch(() => setFailed(true));
  }, []);
  const { meals: live } = useContext(Food);
  const categories = [
    ...new Set([...defaults, ...(live || []).map((m) => m.category)]),
  ];
  const controls = (
    <>
      {" "}
      <div className="discovery-top">
        <div className="search">
          <Icon name="Search" />
          <input
            type="search"
            aria-label="Search by location, meal or restaurant"
            placeholder="Area, meal or restaurant"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <div className="chips">
        {categories.map((c, i) => (
          <button
            key={c}
            aria-pressed={category === i}
            onClick={() => setCategory(i)}
          >
            {c}
          </button>
        ))}
      </div>
    </>
  );
  if (
    !discover &&
    location.pathname !== "/trending" &&
    !query.has("story") &&
    !query.has("liked")
  )
    return <Home catalog={catalog} failed={failed} />;
  if (failed)
    return (
      <p role="alert">
        Unable to load restaurants. <a href={location.href}>Retry</a>
      </p>
    );
  if (!catalog || (query.has("liked") && user === undefined))
    return discover ? (
      query.has("restaurant") ? (
        <PageSkeleton kind="discover" />
      ) : (
        <div className="directory">
          {controls}
          <Menu
            heading={<h2>Meals & videos</h2>}
            search={search}
            category={category ? categories[category] : ""}
            sort={sort}
          />
          <h2>Restaurants</h2>
          <div className="shop-pending">
            <span />
            <span />
          </div>
        </div>
      )
    ) : query.has("story") ? (
      <PageSkeleton kind="video" />
    ) : (
      <div className="clip-grid" role="status" aria-label="Loading videos">
        {Array.from({ length: 6 }, (_, i) => (
          <ClipPlaceholder key={i} />
        ))}
      </div>
    );
  const stories = [
    ...catalog.stories.filter((s) => !discover || s.ref),
    ...samples,
  ];
  if (!discover && !query.has("story"))
    return (
      <>
        {" "}
        <div className="fc-line">
          <h1>Trending</h1>
          <a href="/">← Home</a>
        </div>
        <VideoGrid
          items={
            query.has("liked")
              ? stories.filter((s) => user?.likes.includes(key(s)))
              : stories
          }
        />
      </>
    );
  if (!discover)
    return (
      <Feed
        items={
          query.has("liked")
            ? stories.filter((s) => user?.likes.includes(key(s)))
            : stories
        }
      />
    );
  const stores = [...catalog.restaurants, ...samples];
  const store = stores.find((s) => s.ref === query.get("restaurant"));
  const video = query.get("video");
  const source = query.get("source");
  const origin =
    source === "posts"
      ? "/profile"
      : source === "liked"
        ? "/profile?saved"
        : source === "discover"
          ? "/discover"
          : source === "trending"
            ? "/trending"
            : "/";
  const back = video
    ? origin +
      (origin.includes("?") ? "&" : "?") +
      "watch=" +
      encodeURIComponent(video)
    : "/discover";
  const match = (s: Store) =>
    [
      s.restaurant,
      s.area,
      ...(live || [])
        .filter((m) => m.ref === s.ref)
        .map((m) => m.name + " " + m.category),
      ...stories.filter((x) => x.ref === s.ref).map((x) => x.title),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()) &&
    (!category ||
      s.ref === "sample-" + (category - 1) ||
      live?.some(
        (m) =>
          m.ref === s.ref &&
          m.category.toLowerCase().includes(categories[category].toLowerCase()),
      ));
  const restaurants = stores.filter(match);
  const meals = stories.filter(
    (s) => (!store || s.ref === store.ref) && match(s),
  );
  if (sort === "price")
    meals.sort(
      (a, b) =>
        (a.url ? Infinity : prices[a.id]) - (b.url ? Infinity : prices[b.id]),
    );
  if (sort === "name") meals.sort((a, b) => a.title.localeCompare(b.title));
  return (
    <div className="directory">
      {store ? (
        <>
          <section className="venue-card">
            <div>
              <a className="back-link" href={back}>
                <Icon name="Back" />{" "}
                {video ? "Back to video" : "All restaurants"}
              </a>
              <h1>{store.restaurant}</h1>
              <p>
                <Icon name="Pin" />
                {store.area}
                {store.ref.startsWith("sample-") && (
                  <small>Sample restaurant</small>
                )}
              </p>
              <a className="jump-link" href={"/campaigns" + location.search}>
                Browse campaigns <Icon name="Arrow" />
              </a>
            </div>
            {meals[0] && !meals[0].url ? (
              <img src={photo(meals[0])} alt={meals[0].title} />
            ) : (
              <span className="venue-logo">
                <Icon name="Register" />
              </span>
            )}
          </section>
          <RestaurantInfo key={store.ref} store={store.ref} />
        </>
      ) : (
        <>
          {controls}
          <DiscoverMeals
            items={meals}
            search={search}
            category={category ? categories[category] : ""}
            sort={sort}
            heading={
              <div className="sort">
                <h2>Meals & videos</h2>
                <Choice
                  label="Sort meals"
                  value={sort}
                  choose={setSort}
                  options={[
                    ["", "Trending"],
                    ["price", "Lowest price"],
                    ["name", "A–Z"],
                  ]}
                />
              </div>
            }
          />
          <h2>
            Restaurants <span className="count">{restaurants.length}</span>
          </h2>
          <div className="shops">
            {restaurants.map((s) => (
              <a key={s.ref} href={storeLink(s)}>
                {s.ref.startsWith("sample-") ? (
                  <img
                    loading="lazy"
                    src={images["../dish" + s.ref.slice(7) + ".jpg"]}
                    alt=""
                  />
                ) : (
                  <b>
                    {s.restaurant
                      .split(" ")
                      .map((x) => x[0])
                      .join("")
                      .slice(0, 2)}
                  </b>
                )}
                <span>
                  {s.restaurant}
                  <small>
                    {s.area}
                    {s.ref.startsWith("sample-") ? " · Sample" : ""}
                  </small>
                </span>
                <Icon name="Arrow" />
              </a>
            ))}
          </div>
          {!restaurants.length && (
            <div className="empty">
              No restaurants match your search.{" "}
              <button
                onClick={() => {
                  setSearch("");
                  setCategory(0);
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </>
      )}
      {store && <Menu store={store.ref} sort={sort} />}
      {store && (
        <>
          <div className="sort">
            <h2>Video reviews</h2>
            <Choice
              label="Sort meals"
              value={sort}
              choose={setSort}
              options={[
                ["", "Trending"],
                ["price", "Lowest price"],
                ["name", "A–Z"],
              ]}
            />
          </div>
          <VideoGrid items={meals} />
          {!meals.length && <p>No videos available yet.</p>}
        </>
      )}
    </div>
  );
}

function RestaurantInfo({ store }: { store: string }) {
  type Public = {
    logo?: string;
    cover?: string;
    about: string;
    hours: string[];
    cuisines: string[];
    prep: number;
    address: string;
  };
  const [info, set] = useState<Public>();
  useEffect(() => {
    if (!store.startsWith("sample-"))
      api<{ info: Public }>("shop", { op: "storefront", ref: store })
        .then((r) => set(r.info))
        .catch(() => {});
  }, [store]);
  if (!info?.hours) return null;
  return (
    <article style={{ marginBlock: 18 }}>
      {info.cover && (
        <img
          src={info.cover}
          alt=""
          style={{
            width: "100%",
            height: 200,
            objectFit: "cover",
            borderRadius: 16,
          }}
        />
      )}
      {info.logo && (
        <img
          src={info.logo}
          width="68"
          height="68"
          alt="Restaurant logo"
          style={{ objectFit: "cover", borderRadius: 18 }}
        />
      )}
      <p>{info.about}</p>
      <b>
        {info.cuisines.join(" · ")} · {info.prep} min prep
      </b>
      <p>{info.address}</p>
      <details>
        <summary>Opening hours</summary>
        {info.hours.map((h, i) => (
          <p key={i}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]} ·{" "}
            {h || "Closed"}
          </p>
        ))}
      </details>
    </article>
  );
}

function Home({ catalog, failed }: { catalog?: Catalog; failed: boolean }) {
  const { meals } = useContext(Food);
  const [search, find] = useState(""),
    [category, choose] = useState(""),
    [byStore, toggle] = useState(false),
    [sort, order] = useState("");
  const query = search.trim().toLowerCase();
  const categories = [...new Set((meals || []).map((m) => m.category))];
  const matching = menuSelection(meals, { search, category, sort }) || [];
  const stores = [...(catalog?.restaurants || []), ...samples].filter(
    (s) =>
      (!category &&
        [s.restaurant, s.area].join(" ").toLowerCase().includes(query)) ||
      matching.some((m) => m.ref === s.ref),
  );
  const found = new Set(menuSelection(meals, { search })?.map((m) => m.id));
  const stories = [...(catalog?.stories || []), ...samples].filter(
    (s) =>
      [s.title, s.area, s.restaurant].join(" ").toLowerCase().includes(query) ||
      (!!s.meal && found.has(s.meal)),
  );
  function reset() {
    choose("");
    find("");
  }
  return (
    <div className="fc-home">
      <div className="fc-line fc-tools">
        <div className="search">
          <Icon name="Search" />
          <input
            type="search"
            aria-label="Search meals, restaurants or areas"
            placeholder="Search food or area"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        </div>
        <a href="/campaigns">
          <Icon name="Campaigns" />
          Campaigns
        </a>
      </div>
      <section aria-label="Stories" className="fc-stories">
        <div className="fc-line">
          <h2>Stories</h2>
          <a href="/trending">
            See more <Icon name="Arrow" />
          </a>
        </div>
        {!catalog && !failed ? (
          <div className="clip-grid" role="status" aria-label="Loading stories">
            {Array.from({ length: 6 }, (_, i) => (
              <ClipPlaceholder key={i} />
            ))}
          </div>
        ) : stories.length ? (
          <VideoGrid items={stories.slice(0, 12)} />
        ) : (
          <p>
            No matching stories. <a href="/trending">View all videos</a>
          </p>
        )}
        {failed && (
          <p role="alert">
            Only sample stories are available. <a href="/">Retry</a>
          </p>
        )}
      </section>
      <div className="fc-line fc-browse">
        <div className="fc-switch" role="group" aria-label="Browse by">
          {["Category", "Restaurant"].map((v, i) => (
            <button
              key={v}
              aria-pressed={byStore === !!i}
              onClick={() => toggle(!!i)}
            >
              {v}
            </button>
          ))}
        </div>
        {!byStore && (
          <Choice
            label="Sort meals"
            value={sort}
            choose={order}
            options={[
              ["", "Trending"],
              ["price", "Lowest price"],
              ["name", "A–Z"],
            ]}
          />
        )}
      </div>
      <div className="chips">
        {["", ...categories].map((c) => (
          <button
            key={c}
            aria-pressed={category === c}
            onClick={() => choose(c)}
          >
            {c || "All"}
          </button>
        ))}
      </div>
      {byStore ? (
        <div className="shops">
          {stores.map((s) => {
            const items = matching.filter((m) => m.ref === s.ref);
            const item = items.find((m) => m.has_photo);
            return (
              <a key={s.ref} href={storeLink(s)}>
                {s.ref.startsWith("sample-") ? (
                  <img
                    src={images["../dish" + s.ref.slice(7) + ".jpg"]}
                    loading="lazy"
                    alt=""
                  />
                ) : item ? (
                  <img
                    loading="lazy"
                    src={
                      "/api/meal-photo?id=" + item.id + "&v=" + item.revision
                    }
                    alt=""
                  />
                ) : (
                  <b>{s.restaurant.slice(0, 2)}</b>
                )}
                <span>
                  {s.restaurant}
                  <small>
                    {s.area}
                    {s.ref.startsWith("sample-") ? " · Sample" : ""} ·{" "}
                    {items.length} {items.length === 1 ? "meal" : "meals"}
                  </small>
                </span>
                <Icon name="Arrow" />
              </a>
            );
          })}
        </div>
      ) : (
        <Menu
          heading={<></>}
          search={search}
          category={category}
          sort={sort}
          preview={(m) => {
            const sample = samples.find((s) => s.meal === m.id);
            return sample ? (
              <img
                className="fc-photo"
                loading="lazy"
                alt={sample.title}
                src={photo(sample)}
              />
            ) : null;
          }}
        />
      )}
      {!(byStore ? stores : matching).length && (
        <div className="fc-empty">
          {byStore ? "No matching restaurants. " : ""}
          <button onClick={reset}>Clear filters</button>
        </div>
      )}
    </div>
  );
}
