import { formatWallet, type WalletData } from "./Wallet";
import { lazy } from "react";
const MenuManager = lazy(() => import("./MenuManager"));
import { WatchVideo } from "./Browse";
import sampleMeals from "../sample-meals.json";
import { createPortal } from "react-dom";
import {
  useEffect,
  useState,
  useRef,
  useContext,
  createContext,
  type ReactNode,
} from "react";
import { Form, api, Icon } from "./ui";
import { Customer } from "./Customer";
export type Extra = { size?: boolean; name: string; price: number };
export type Meal = {
  has_photo?: boolean;
  archived?: boolean;
  featured?: boolean;
  stars?: number;
  votes?: number;
  id: number;
  revision: number;
  name: string;
  ref: string;
  restaurant: string;
  area: string;
  price: number;
  category: string;
  description: string;
  available: boolean;
  extras: Extra[];
};
type Line = Pick<Meal, "id" | "name" | "extras" | "restaurant" | "ref"> & {
  unit: number;
  qty: number;
};
type Bag = { bag: Line[]; version: number };

type GuestLine = Line & { entry?: number; revision: number; choices: number[] };
const guestKey = "fc-guest-bag";
function guest(): GuestLine[] {
  try {
    return JSON.parse(sessionStorage.getItem(guestKey) || "[]");
  } catch {
    return [];
  }
}
function saveGuest(bag: GuestLine[]) {
  sessionStorage.setItem(guestKey, JSON.stringify(bag));
  sync(bag);
  return { bag, version: 0, deliveryFee: 1500 };
}
function addGuest(
  m: Meal,
  qty: number,
  choices: number[],
  unit: number,
  entry?: number,
) {
  const lines = guest();
  if (lines.length && lines[0].ref !== m.ref)
    throw new Error(
      "Your bag contains food from another restaurant. Clear it first.",
    );
  choices = [...choices].sort((a, b) => a - b);
  const existing = lines.find(
    (l) =>
      l.id === m.id &&
      l.revision === m.revision &&
      l.entry === entry &&
      String(l.choices) === String(choices),
  );
  if (existing) existing.qty += qty;
  else
    lines.push({
      id: m.id,
      revision: m.revision,
      ref: m.ref,
      name: m.name,
      restaurant: m.restaurant,
      unit,
      qty,
      choices,
      entry,
      extras: choices.map((i) => m.extras[i]),
    });
  if (lines.length > 20 || (existing?.qty || 0) > 20)
    throw new Error("Maximum 20 items and 20 portions per item.");
  return saveGuest(lines);
}
let importing: Promise<Bag & { deliveryFee: number }> | undefined;
function BagChoice({ version }: { version?: number }) {
  const lines = guest();
  return (
    <article>
      <h2>{version === undefined ? "Guest bag" : "Choose your bag"}</h2>
      <p>
        {count(lines)} guest item(s) from {lines[0]?.restaurant}.{" "}
        {version !== undefined &&
          "Your account already has a saved bag. Choose which one to keep."}
      </p>
      {lines.map((line, i) => (
        <Summary key={i} line={line} />
      ))}
      {version !== undefined && (
        <Form
          submit={async () => {
            await importBag(version, true);
            location.reload();
          }}
        >
          <button>Replace saved bag with guest items</button>
        </Form>
      )}
      <button
        className="dismiss"
        onClick={() => {
          sessionStorage.removeItem(guestKey);
          location.reload();
        }}
      >
        {version === undefined
          ? "Clear guest items"
          : "Keep saved bag and discard guest items"}
      </button>
    </article>
  );
}
async function importBag(version: number, replace = false) {
  const imported = await shop<Bag & { deliveryFee: number }>("import", {
    version,
    replace,
    lines: guest().map(({ id, revision, qty, choices, entry }) => ({
      entry,
      id,
      revision,
      qty,
      extras: choices,
    })),
  });
  sessionStorage.removeItem(guestKey);
  sync(imported.bag);
  return imported;
}
function accountBag() {
  if (importing) return importing;
  importing = shop<Bag & { deliveryFee: number }>("cart")
    .then(async (saved) => {
      const local = guest();
      if (!local.length || saved.bag.length) return saved;
      return importBag(saved.version);
    })
    .finally(() => {
      importing = undefined;
    });
  return importing;
}
type Order = {
  id: number;
  items: Line[];
  status: string;
  total: string;
  delivery_fee: number;
  created: string;
  notes: string;
  restaurant: string;
};
type Store = {
  ref: string;
  restaurant: string;
  approved: number;
  area: string;
};
export type Management = {
  meals: Meal[];
  videos: { id: number; url: string; title: string; meal: number | null }[];
  orders: Order[];
};
export const shop = <T,>(op: string, data = {}) =>
  api<T>("shop", { op, ...data });
const money = (n: number) => "₦" + n.toLocaleString("en-NG");
const menuPath = (ref: string) =>
  "/discover?restaurant=" + encodeURIComponent(ref);
export const Food = createContext<{
  meals?: Meal[];
  error: string;
  loading?: boolean;
}>({
  error: "",
});
export function FoodProvider({ children }: { children: ReactNode }) {
  const [meals, set] = useState<Meal[]>(sampleMeals),
    [loading, finish] = useState(true),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    shop<{ meals: Meal[] }>("menu")
      .then((r) => {
        if (live) set([...r.meals, ...sampleMeals]);
      })
      .catch(() => {
        if (live) fail("Menu unavailable. Reload to try again.");
      })
      .finally(() => {
        if (live) finish(false);
      });
    return () => {
      live = false;
    };
  }, []);
  return (
    <Food.Provider value={{ meals, error, loading }}>{children}</Food.Provider>
  );
}
function Pending() {
  return (
    <div className="shop-pending" role="status" aria-label="Loading items">
      <span />
      <span />
    </div>
  );
}
function count(bag: Line[]) {
  return bag.reduce((n, l) => n + l.qty, 0);
}
function sync(bag: Line[]) {
  window.dispatchEvent(new CustomEvent("bag-count", { detail: count(bag) }));
}
export function BagButton() {
  const { user } = useContext(Customer);
  const [size, set] = useState(0);
  useEffect(() => {
    set(user?.bagCount || count(guest()));
    if (user && guest().length) void accountBag().catch(() => {});
    const update = (e: Event) => set((e as CustomEvent<number>).detail);
    window.addEventListener("bag-count", update);
    return () => window.removeEventListener("bag-count", update);
  }, [user?.id, user?.bagCount, user === null]);
  return (
    <a
      className="bag-link"
      href="/bag"
      aria-label={"Shopping bag, " + size + " items"}
    >
      <Icon name="Orders" />
      {size > 0 && <b>{size}</b>}
    </a>
  );
}
function DecisionInfo({ meal: m }: { meal: Meal }) {
  const { user } = useContext(Customer);
  const [area, choose] = useState(sessionStorage.getItem("guest-area") || "");
  useEffect(() => {
    const update = () => choose(sessionStorage.getItem("guest-area") || "");
    window.addEventListener("area-change", update);
    return () => window.removeEventListener("area-change", update);
  }, []);
  return (
    <small className="meal-meta">
      {(user ? user.area : area) === m.area ? "In your area · " : null}
      {m.stars
        ? "★ " +
          m.stars +
          " / 5 · " +
          m.votes +
          " verified restaurant rating" +
          (m.votes === 1 ? "" : "s")
        : m.id < 0
          ? "Sample · No live delivery"
          : "No verified ratings yet"}
    </small>
  );
}
function Buy({
  entry,
  meal: m,

  auto = false,
}: {
  meal: Meal;

  entry?: number;
  auto?: boolean;
}) {
  const { user } = useContext(Customer);
  const modal = useRef<HTMLDialogElement>(null);
  const [qty, set] = useState(1),
    [extras, pick] = useState<number[]>([]),
    [done, added] = useState(false);
  const unit = m.price + extras.reduce((n, i) => n + m.extras[i].price, 0);

  const [shown, show] = useState(auto);
  function open() {
    pick([]);
    set(1);
    added(false);
    show(true);
  }
  useEffect(() => {
    if (shown) {
      modal.current?.showModal();
      if (auto) history.replaceState(history.state, "", "/bag");
    }
  }, [shown, auto]);
  return (
    <>
      {!auto && (
        <button
          type="button"
          className="meal-plus"
          aria-label={"Add " + m.name + " to bag"}
          title={"Add " + m.name + " · " + money(m.price)}
          onClick={open}
        >
          <svg
            width="22"
            height="22"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M5 12h14M12 5v14" />
          </svg>
        </button>
      )}
      {shown &&
        createPortal(
          <dialog
            onClose={() => show(false)}
            ref={modal}
            className="campaign-modal dish-modal"
            aria-label={m.name}
          >
            <div className="modal-head">
              <h2>{done ? "Added to bag" : m.name}</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => modal.current?.close()}
              />
            </div>
            {done ? (
              <div className="dish-body">
                <p>
                  {qty} × {m.name} · {money(qty * unit)}
                </p>
                <a className="pill" href="/bag">
                  Review bag →
                </a>
                <button
                  className="dismiss"
                  onClick={() => modal.current?.close()}
                >
                  Keep browsing
                </button>
              </div>
            ) : (
              <Form
                submit={async () => {
                  const r = !user
                    ? addGuest(m, qty, extras, unit, entry)
                    : await shop<Bag>("add", {
                        entry,
                        id: m.id,
                        revision: m.revision,
                        qty,
                        extras,
                      });
                  sync(r.bag);
                  added(true);
                }}
              >
                <strong>
                  {m.restaurant} · {money(m.price)}
                  {m.id < 0 ? " · Sample meal" : ""}
                </strong>
                <DecisionInfo meal={m} />
                <p>{m.description}</p>
                {m.extras.some((x) => x.size) && (
                  <label>
                    Portion size
                    <select
                      value={extras.find((i) => m.extras[i].size) ?? ""}
                      onChange={(e) => {
                        const list = extras.filter((i) => !m.extras[i].size);
                        pick(
                          e.target.value === ""
                            ? list
                            : [...list, Number(e.target.value)],
                        );
                      }}
                    >
                      <option value="">Regular · {money(m.price)}</option>
                      {m.extras.map(
                        (x, i) =>
                          x.size && (
                            <option key={i} value={i}>
                              {x.name} · {money(m.price + x.price)}
                            </option>
                          ),
                      )}
                    </select>
                  </label>
                )}
                {m.extras.some((x) => !x.size) && <h3>Extras per portion</h3>}
                {m.extras.map(
                  (x, i) =>
                    !x.size && (
                      <label className="extra" key={i}>
                        <input
                          type="checkbox"
                          checked={extras.includes(i)}
                          onChange={(e) =>
                            pick(
                              e.target.checked
                                ? [...extras, i]
                                : extras.filter((v) => v !== i),
                            )
                          }
                        />
                        {x.name}
                        <b>+{money(x.price)}</b>
                      </label>
                    ),
                )}
                <Stepper qty={qty} change={set} />
                <div className="food-line">
                  <span>
                    {qty} × {money(unit)}
                  </span>
                  <strong>{money(unit * qty)}</strong>
                </div>
                <small>
                  ₦1,500 sample delivery per bag · No service fee or minimum.
                  Live distance and delivery time unavailable.
                </small>
                <button disabled={user === undefined}>
                  Add to bag · {money(unit * qty)}
                </button>
              </Form>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
function Stepper({
  qty,
  change,
}: {
  qty: number;
  change: (n: number) => void;
}) {
  return (
    <div className="stepper">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={qty <= 1}
        onClick={() => change(qty - 1)}
      >
        −
      </button>
      <strong>{qty}</strong>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={qty >= 20}
        onClick={() => change(qty + 1)}
      >
        +
      </button>
    </div>
  );
}
export function VideoOrder({
  id,
  store,
  entry,
}: {
  id: number;
  store: string;
  entry?: number;
}) {
  const m = useContext(Food).meals?.find((x) => x.id === id && x.ref === store);
  return m ? <Buy meal={m} entry={entry} /> : null;
}
export function menuSelection(
  meals: Meal[] | undefined,
  {
    store,
    search = "",
    category = "",
    sort = "",
  }: { store?: string; search?: string; category?: string; sort?: string },
  filter = "",
) {
  const dishes = meals?.filter(
    (m) =>
      (!store || m.ref === store) &&
      [m.name, m.restaurant, m.description, m.category, m.area]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (!category || m.category.toLowerCase().includes(category.toLowerCase())),
  );
  const visible = dishes?.filter((m) => !filter || m.category === filter);
  if (sort === "price") visible?.sort((a, b) => a.price - b.price);
  if (sort === "name") visible?.sort((a, b) => a.name.localeCompare(b.name));
  return visible;
}
export function Menu({
  heading,
  preview,
  children,
  store,
  search = "",
  category = "",
  sort = "",
}: {
  heading?: ReactNode;
  preview?: (meal: Meal) => ReactNode;
  children?: ReactNode;
  store?: string;
  search?: string;
  category?: string;
  sort?: string;
}) {
  const { meals, error, loading } = useContext(Food);
  const [filter, choose] = useState("");

  const visible = menuSelection(
    meals,
    { store, search, category, sort },
    filter,
  );
  return (
    <section className="shop-menu">
      {heading ?? <h2>Menu</h2>}
      {error && <p role="alert">{error}</p>}
      {!visible || (store && !store.startsWith("sample-") && loading) ? (
        <Pending />
      ) : (
        <>
          {!!store && !!meals?.length && (
            <div className="chips">
              {[
                "",
                ...new Set(
                  meals
                    .filter((m) => !store || m.ref === store)
                    .map((m) => m.category),
                ),
              ].map((c) => (
                <button
                  key={c}
                  aria-pressed={filter === c}
                  onClick={() => choose(c)}
                >
                  {c || "All cuisines"}
                </button>
              ))}
            </div>
          )}
          {!children && !visible.length && (
            <p>No available meals match this selection.</p>
          )}
          <div className="dish-grid">
            {visible.map((m) => (
              <article key={m.id}>
                {m.has_photo && (
                  <img
                    loading="lazy"
                    style={{
                      width: "100%",
                      aspectRatio: "16/10",
                      objectFit: "cover",
                      borderRadius: 16,
                    }}
                    src={"/api/meal-photo?id=" + m.id + "&v=" + m.revision}
                    alt={m.name}
                  />
                )}
                {preview?.(m)}
                <div className="eyebrow">
                  {m.category}
                  {m.id < 0 ? " · Sample" : ""}
                </div>
                <h3>{m.name}</h3>
                {!store && (
                  <a href={menuPath(m.ref)}>
                    {m.restaurant} · {m.area}
                  </a>
                )}
                <p>{m.description}</p>
                <DecisionInfo meal={m} />
                <footer>
                  <strong>{money(m.price)}</strong>
                  <Buy meal={m} />
                </footer>
              </article>
            ))}
            {children}
          </div>
        </>
      )}
    </section>
  );
}
function Summary({ line: l }: { line: Line }) {
  return (
    <div className="food-line">
      <div>
        <strong>
          {l.qty} × {l.name}
        </strong>
        <small>{l.extras.map((x) => x.name).join(", ")}</small>
      </div>
      <b>{money(l.unit * l.qty)}</b>
    </div>
  );
}
function Ticket({
  order: o,
  refId,
  reload,
}: {
  order: Order;
  refId?: string;
  reload: () => void;
}) {
  const selected =
    (!refId || new URLSearchParams(location.search).get("store") === refId) &&
    new URLSearchParams(location.search).get("order") === String(o.id);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selected) card.current?.scrollIntoView({ block: "center" });
  }, [selected]);
  return (
    <article ref={card} className={selected ? "notice-order" : undefined}>
      <div className="food-line">
        <strong>
          {o.id < 0 ? "Test #" + Math.abs(o.id) : "#" + o.id} · {o.restaurant}
        </strong>
        <b>{o.status}</b>
      </div>
      <small>{new Date(o.created).toLocaleString("en-NG")}</small>
      {o.items.map((l, i) => (
        <Summary key={i} line={l} />
      ))}
      <p>{o.notes}</p>
      {o.delivery_fee ? (
        <Totals
          subtotal={Number(o.total) - o.delivery_fee}
          fee={o.delivery_fee}
        />
      ) : (
        <strong>Food subtotal · {money(Number(o.total))}</strong>
      )}
      <p>
        {o.id < 0
          ? "Test only. No payment or delivery."
          : "Unpaid · Delivery unavailable."}{" "}
        {refId
          ? "Do not prepare food until payment and dispatch are enabled."
          : "No rider has been booked."}
      </p>
      {((refId && o.status === "Requested") ||
        (!refId && ["Requested", "Available"].includes(o.status))) && (
        <Form
          submit={async (_, status) => {
            await shop(refId ? "respond" : "cancel", {
              id: o.id,
              status,
              ref: refId,
            });
            reload();
          }}
        >
          {refId ? (
            <>
              <button value="Available">Confirm availability</button>
              <button className="dismiss" value="Declined">
                Decline
              </button>
            </>
          ) : (
            <button className="dismiss">Cancel request</button>
          )}
        </Form>
      )}
    </article>
  );
}
function Totals({ subtotal, fee }: { subtotal: number; fee: number }) {
  return (
    <div className="bill">
      <div className="food-line">
        <span>Food subtotal</span>
        <b>{money(subtotal)}</b>
      </div>
      <div className="food-line">
        <span>
          Delivery fee <small>Sample rate</small>
        </span>
        <b>{money(fee)}</b>
      </div>
      <div className="food-line">
        <span>Service fee</span>
        <b>₦0</b>
      </div>
      <div className="food-line grand">
        <strong>Total</strong>
        <strong>{money(subtotal + fee)}</strong>
      </div>
    </div>
  );
}
export function Checkout() {
  const [wallet, showWallet] = useState<WalletData>();
  const { user } = useContext(Customer);
  const [bag, set] = useState<Bag & { deliveryFee: number }>(),
    [error, fail] = useState(""),
    [receipt, finish] = useState<{
      id: number;
      total: number;
      walletPaid?: boolean;
    }>();
  useEffect(() => {
    if (!user) return;
    let current = true;
    accountBag()
      .then((r) => {
        if (current) {
          set(r);
          sync(r.bag);
        }
      })
      .catch((e) => {
        if (current) fail(e.message);
      });
    return () => {
      current = false;
    };
  }, [user?.id]);
  const first = bag?.bag[0],
    sample = first && first.id < 0;
  useEffect(() => {
    let active = true;
    if (sample && user)
      api<WalletData>("wallet")
        .then((w) => {
          if (active && (w.enabled || Number(w.balance) > 0)) showWallet(w);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [sample, user?.id]);
  const subtotal = bag?.bag.reduce((n, l) => n + l.unit * l.qty, 0) ?? 0;
  return (
    <div className="commerce checkout-page">
      <a className="back-link" href={receipt ? "/orders" : "/bag"}>
        <Icon name="Back" />
        {receipt ? "Orders" : "Your bag"}
      </a>
      <h1>Checkout</h1>
      {receipt ? (
        <article role="status">
          <div className="eyebrow">
            {receipt.id < 0 ? "Sample order" : "Order request"} #
            {Math.abs(receipt.id)}
          </div>
          <h2>
            {receipt.id < 0 ? "Sample checkout complete" : "Request sent"}
          </h2>
          <p>
            {first?.restaurant} · {money(receipt.total)} including the sample
            delivery fee.
          </p>
          <p>
            {receipt.walletPaid
              ? "Test funds deducted. No real money was charged or rider booked."
              : "No payment was taken and no rider was booked."}
          </p>
          <a className="pill" href="/orders">
            View order history
          </a>
        </article>
      ) : user === null ? (
        <a className="pill" href="/sign-in?checkout=1">
          Sign in to confirm delivery details
        </a>
      ) : error ? (
        <p role="alert">
          {error} <a href="/bag">Review bag</a>
        </p>
      ) : !bag ? (
        <Pending />
      ) : guest().length ? (
        <>
          <BagChoice version={bag.version} />
          <a href="/bag">Review saved bag</a>
        </>
      ) : !first ? (
        <article>
          <h2>Your bag is empty</h2>
          <a href="/discover">Explore meals →</a>
        </article>
      ) : (
        <Form
          submit={async (v) => {
            const r = await shop<Bag & { id: number; total: number }>(
              "checkout",
              {
                version: bag.version,
                deliveryFee: bag.deliveryFee,
                payWallet: v.wallet === "on",
                address: v.address,
                phone: v.phone,
                notes: v.notes,
              },
            );
            sync(r.bag);
            finish(r);
            window.scrollTo(0, 0);
          }}
        >
          <div className="checkout-layout">
            <article>
              <h2>Delivery details</h2>
              <label>
                Delivery address
                <textarea
                  name="address"
                  required
                  minLength={6}
                  maxLength={300}
                  autoComplete="street-address"
                  placeholder="House number, street, area and city"
                />
              </label>
              <label>
                Phone number
                <input
                  name="phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  maxLength={24}
                  placeholder="0801 234 5678"
                />
              </label>
              <label>
                Kitchen notes (optional)
                <textarea
                  name="notes"
                  maxLength={250}
                  placeholder="Any special instructions?"
                />
              </label>
              {sample && (
                <p>
                  Use test details. We won’t save the delivery address or phone
                  number for sample orders.
                </p>
              )}
            </article>
            <article>
              <div className="eyebrow">Order summary</div>
              <h2>{first.restaurant}</h2>
              {bag.bag.map((l, i) => (
                <Summary key={i} line={l} />
              ))}
              <Totals subtotal={subtotal} fee={bag.deliveryFee} />
              {sample &&
                wallet &&
                (Number(wallet.balance) >=
                (subtotal + bag.deliveryFee) * 100 ? (
                  <label className="wallet-use">
                    <input type="checkbox" name="wallet" />
                    Use test wallet · {formatWallet(wallet.balance)} available
                  </label>
                ) : (
                  <a href="/wallet">
                    {wallet.enabled
                      ? "Add test funds"
                      : "Insufficient test credit"}{" "}
                    · {formatWallet(wallet.balance)} available →
                  </a>
                ))}
              <p>
                {sample
                  ? "Test only. No payment, restaurant notification or delivery."
                  : "This checks availability with the restaurant. Payment and delivery are not yet available."}
              </p>
              <button type="submit">
                {sample ? "Place sample order" : "Send order request"} ·{" "}
                {money(subtotal + bag.deliveryFee)}
              </button>
            </article>
          </div>
        </Form>
      )}
    </div>
  );
}
export function Orders() {
  const historyOnly = location.pathname === "/orders";
  const { user } = useContext(Customer);
  const { meals, error: menuError } = useContext(Food);
  const [dish] = useState(() =>
    Number(new URLSearchParams(location.search).get("dish")),
  );
  const chosen = meals?.find((m) => m.id === dish);
  const [bag, set] = useState<Bag & { deliveryFee: number }>(),
    [orders, list] = useState<Order[]>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  function refresh() {
    shop<{ orders: Order[] }>("history")
      .then((r) => list(r.orders))
      .catch((e) => fail(e.message));
  }
  useEffect(() => {
    if (!historyOnly) {
      if (user === null) set({ bag: guest(), version: 0, deliveryFee: 1500 });
      else if (user)
        accountBag()
          .then((r) => {
            set(r);
            sync(r.bag);
          })
          .catch((e) => fail(e.message));
    } else if (user) {
      refresh();
      window.addEventListener("focus", refresh);
      return () => window.removeEventListener("focus", refresh);
    }
  }, [user?.id, user === null, historyOnly]);
  async function change(index: number, qty: number) {
    wait(true);
    fail("");
    try {
      if (!user) {
        const lines = guest();
        if (qty) lines[index].qty = qty;
        else lines.splice(index, 1);
        set(saveGuest(lines));
        return;
      }
      const r = await shop<Bag & { deliveryFee: number }>("quantity", {
        index,
        qty,
        version: bag?.version,
      });
      set(r);
      sync(r.bag);
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="column commerce">
      {!historyOnly && (
        <button
          type="button"
          className="review-back"
          onClick={() => {
            if (
              history.state?.fromFoodCentive ||
              (history.length > 1 &&
                document.referrer.startsWith(location.origin + "/"))
            )
              history.back();
            else location.replace("/");
          }}
        >
          <Icon name="Back" /> Back
        </button>
      )}
      {error && (
        <p role="alert">
          {error} <a href={location.pathname}>Reload</a>
        </p>
      )}
      {historyOnly && user === null ? (
        <article>
          <h2>Order history</h2>
          <p>Sign in to see your past orders and track restaurant requests.</p>
          <a className="pill" href="/profile?orders=1">
            Sign in
          </a>
        </article>
      ) : (
        <>
          {!historyOnly ? (
            <>
              {user && guest().length > 0 && (bag || error) ? (
                <BagChoice version={bag?.version} />
              ) : null}
              {!!dish &&
                user &&
                (chosen ? (
                  <Buy meal={chosen} auto />
                ) : meals || menuError ? (
                  <p>This meal is unavailable.</p>
                ) : null)}
              {!bag ? (
                !error && <Pending />
              ) : !bag.bag.length ? (
                <article>
                  <h3>Your bag is empty</h3>
                  <a className="jump-link" href="/discover">
                    Explore meals →
                  </a>
                </article>
              ) : (
                <article>
                  <a href={menuPath(bag.bag[0].ref)}>
                    {bag.bag[0].restaurant} ↗
                  </a>
                  <fieldset disabled={busy}>
                    {bag.bag.map((l, i) => (
                      <div key={i}>
                        <Summary line={l} />
                        <div className="food-line">
                          <Stepper qty={l.qty} change={(n) => change(i, n)} />
                          <button
                            type="button"
                            className="dismiss"
                            onClick={() => change(i, 0)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                    <Totals
                      subtotal={bag.bag.reduce((n, l) => n + l.unit * l.qty, 0)}
                      fee={bag.deliveryFee}
                    />
                    <p>
                      No service fee or minimum order.{" "}
                      {bag.bag[0].id < 0
                        ? "Sample only. No restaurant receives this order."
                        : "Unpaid availability request. Delivery is offline."}
                    </p>
                    {!user && (
                      <p>
                        Your bag stays in this tab. Sign in at checkout to keep
                        it with your account.
                      </p>
                    )}
                    {busy ? (
                      <button disabled>Updating bag…</button>
                    ) : (
                      <a
                        className="pill checkout-link"
                        href={user ? "/checkout" : "/sign-in?checkout=1"}
                      >
                        Continue to checkout <Icon name="Arrow" />
                      </a>
                    )}
                  </fieldset>
                </article>
              )}
            </>
          ) : (
            <>
              {" "}
              <div className="food-line">
                <h2>Order history</h2>
                <button
                  className="dismiss"
                  onClick={refresh}
                  aria-label="Refresh order history"
                >
                  <Icon name="Refresh" />
                </button>
              </div>
              {orders ? (
                orders.length ? (
                  orders.map((o) => (
                    <Ticket key={o.id} order={o} reload={refresh} />
                  ))
                ) : (
                  <p>No orders yet.</p>
                )
              ) : (
                !error && <Pending />
              )}
            </>
          )}{" "}
        </>
      )}
    </div>
  );
}
export function Kitchen({ orders }: { orders: boolean }) {
  const { user } = useContext(Customer);
  const [stores, set] = useState<Store[]>(),
    [ref, choose] = useState(""),
    [data, show] = useState<Management>(),
    [error, fail] = useState(""),
    [version, bump] = useState(0);
  const reload = () => bump((n) => n + 1);
  useEffect(() => {
    if (!orders || !ref) return;
    const watch = () => {
      if (!document.hidden) reload();
    };
    const timer = setInterval(watch, 30000);
    window.addEventListener("restaurant-orders-changed", watch);
    window.addEventListener("focus", watch);
    return () => {
      clearInterval(timer);
      window.removeEventListener("restaurant-orders-changed", watch);
      window.removeEventListener("focus", watch);
    };
  }, [orders, ref]);
  useEffect(() => {
    if (user?.business) shopStores();
  }, [user?.id]);
  async function shopStores() {
    try {
      const r = await api<{ stores: Store[] }>("stores");
      const approved = r.stores.filter(
        (s) => s.approved === 1 || (!orders && s.approved === 0),
      );
      set(approved);
      choose(
        approved.find(
          (s) => s.ref === new URLSearchParams(location.search).get("store"),
        )?.ref ||
          approved[0]?.ref ||
          "",
      );
    } catch (e) {
      fail(String(e));
    }
  }
  useEffect(() => {
    if (!ref) return;
    let current = true;
    fail("");
    shop<Management>("manage", { ref, menuOnly: !orders })
      .then((r) => {
        if (current) show(r);
      })
      .catch((e) => {
        if (current) fail(e.message);
      });
    return () => {
      current = false;
    };
  }, [ref, version]);
  return (
    <div className="column commerce">
      <h1>{orders ? "Orders" : "Menu"}</h1>
      <p>
        {orders
          ? "Review incoming requests. Payment and delivery are not enabled yet."
          : "Publish dishes, manage extras and connect videos to meals."}
      </p>
      {error && <p role="alert">{error}</p>}
      {stores && !stores.length ? (
        <article>
          <p>
            {orders
              ? "Orders open after approval."
              : "Set up a restaurant to start adding meals."}
          </p>
          <button
            className="complete-onboarding"
            onClick={() => location.assign("/restaurant")}
          >
            Complete Onboarding
          </button>
        </article>
      ) : (
        <>
          {stores && (
            <label>
              Restaurant
              <select
                value={ref}
                onChange={(e) => {
                  show(undefined);
                  choose(e.target.value);
                }}
              >
                {stores.map((s) => (
                  <option key={s.ref} value={s.ref}>
                    {s.restaurant} · {s.area}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!data ? (
            !error && <Pending />
          ) : orders ? (
            <>
              <button onClick={reload} className="dismiss">
                Refresh orders
              </button>
              {!data.orders.length && <p>No order requests yet.</p>}
              {data.orders.map((o) => (
                <Ticket key={o.id} refId={ref} order={o} reload={reload} />
              ))}
            </>
          ) : (
            <div key={ref}>
              <MenuManager data={data} store={ref} reload={reload} />
              <h2 id="links">Video links</h2>
              <p>
                Choose the exact dish featured in each approved video. Only
                available dishes show an order button.
              </p>
              {!data.videos.length && <p>No approved videos yet.</p>}
              {data.videos.map((v) => (
                <article key={v.id + "-" + v.meal}>
                  <WatchVideo
                    video={{
                      id: v.id,
                      title: v.title,
                      url: v.url,
                      restaurant:
                        stores?.find((s) => s.ref === ref)?.restaurant ||
                        "Restaurant",
                      status: "Approved",
                    }}
                  >
                    {v.title} · Watch video #{v.id}
                  </WatchVideo>
                  <Form
                    submit={async (fields) => {
                      await shop("link", {
                        ref,
                        id: v.id,
                        meal: Number(fields.meal) || null,
                      });
                      reload();
                    }}
                  >
                    <label>
                      Featured dish
                      <select name="meal" defaultValue={v.meal || ""}>
                        <option value="">No dish linked</option>
                        {data.meals
                          .filter((m) => !m.archived)
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} · {money(m.price)}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button>Save video link</button>
                  </Form>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
