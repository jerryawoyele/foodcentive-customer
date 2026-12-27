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
type Extra = { name: string; price: number };
type Meal = {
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
type Management = {
  meals: Meal[];
  videos: { id: number; url: string; title: string; meal: number | null }[];
  orders: Order[];
};
const shop = <T,>(op: string, data = {}) => api<T>("shop", { op, ...data });
const money = (n: number) => "₦" + n.toLocaleString("en-NG");
const menuPath = (ref: string) =>
  "/discover?restaurant=" + encodeURIComponent(ref);
export const Food = createContext<{ meals?: Meal[]; error: string }>({
  error: "",
});
export function FoodProvider({ children }: { children: ReactNode }) {
  const [meals, set] = useState<Meal[]>(sampleMeals),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    shop<{ meals: Meal[] }>("menu")
      .then((r) => {
        if (live) set([...r.meals, ...sampleMeals]);
      })
      .catch(() => {
        if (live) fail("Menu unavailable. Reload to try again.");
      });
    return () => {
      live = false;
    };
  }, []);
  return <Food.Provider value={{ meals, error }}>{children}</Food.Provider>;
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
    set(user?.bagCount || 0);
    const update = (e: Event) => set((e as CustomEvent<number>).detail);
    window.addEventListener("bag-count", update);
    return () => window.removeEventListener("bag-count", update);
  }, [user?.id, user?.bagCount]);
  return (
    <a
      className="bag-link"
      href="/orders"
      aria-label={"Shopping bag, " + size + " items"}
    >
      <Icon name="Orders" />
      {size > 0 && <b>{size}</b>}
    </a>
  );
}
function Buy({
  meal: m,

  auto = false,
}: {
  meal: Meal;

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
      if (auto) history.replaceState(history.state, "", "/orders");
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
                <a className="pill" href="/orders">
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
                  const r = await shop<Bag>("add", {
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
                <p>{m.description}</p>
                {m.extras.length > 0 && <h3>Extras per portion</h3>}
                {m.extras.map((x, i) => (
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
                ))}
                <Stepper qty={qty} change={set} />
                {user ? (
                  <button>Add to bag · {money(unit * qty)}</button>
                ) : (
                  <a className="pill" href={"/profile?dish=" + m.id}>
                    Sign in to order
                  </a>
                )}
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
export function VideoOrder({ id, store }: { id: number; store: string }) {
  const m = useContext(Food).meals?.find((x) => x.id === id && x.ref === store);
  return m ? <Buy meal={m} /> : null;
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
  const { meals, error } = useContext(Food);
  const [filter, choose] = useState("");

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
  return (
    <section className="shop-menu">
      {heading ?? <h2>Menu</h2>}
      {error && <p role="alert">{error}</p>}
      {!visible ? (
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
  return (
    <article>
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
      <div className="food-line grand">
        <strong>Total</strong>
        <strong>{money(subtotal + fee)}</strong>
      </div>
    </div>
  );
}
export function Checkout() {
  const { user } = useContext(Customer);
  const [bag, set] = useState<Bag & { deliveryFee: number }>(),
    [error, fail] = useState(""),
    [receipt, finish] = useState<{ id: number; total: number }>();
  useEffect(() => {
    if (!user) return;
    let current = true;
    shop<Bag & { deliveryFee: number }>("cart")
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
  const subtotal = bag?.bag.reduce((n, l) => n + l.unit * l.qty, 0) ?? 0;
  return (
    <div className="commerce checkout-page">
      <a className="back-link" href="/orders">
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
          <p>No payment was taken and no rider was booked.</p>
          <a className="pill" href="/orders">
            View order history
          </a>
        </article>
      ) : user === null ? (
        <a className="pill" href="/profile?orders=1">
          Sign in to continue
        </a>
      ) : error ? (
        <p role="alert">
          {error} <a href="/checkout">Retry</a>
        </p>
      ) : !bag ? (
        <Pending />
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
  const { user } = useContext(Customer);
  const { meals, error: menuError } = useContext(Food);
  const [dish] = useState(() =>
    Number(new URLSearchParams(location.search).get("dish")),
  );
  const chosen = meals?.find((m) => m.id === dish);
  const [bag, set] = useState<Bag>(),
    [orders, list] = useState<Order[]>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  function refresh() {
    shop<{ orders: Order[] }>("history")
      .then((r) => list(r.orders))
      .catch((e) => fail(e.message));
  }
  useEffect(() => {
    if (user) {
      shop<Bag>("cart")
        .then((r) => {
          set(r);
          sync(r.bag);
        })
        .catch((e) => fail(e.message));
      refresh();
      window.addEventListener("focus", refresh);
      return () => window.removeEventListener("focus", refresh);
    }
  }, [user?.id]);
  async function change(index: number, qty: number) {
    wait(true);
    fail("");
    try {
      const r = await shop<Bag>("quantity", {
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
      <h2>Your bag</h2>
      {error && (
        <p role="alert">
          {error} <a href="/orders">Reload</a>
        </p>
      )}
      {user === null ? (
        <article>
          <p>Sign in to save your bag and track your orders.</p>
          <a className="pill" href="/profile?orders=1">
            Sign in
          </a>
        </article>
      ) : (
        <>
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
              <a href={menuPath(bag.bag[0].ref)}>{bag.bag[0].restaurant} ↗</a>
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
                <h3>
                  Food subtotal ·{" "}
                  {money(bag.bag.reduce((n, l) => n + l.unit * l.qty, 0))}
                </h3>
                {busy ? (
                  <button disabled>Updating bag…</button>
                ) : (
                  <a className="pill checkout-link" href="/checkout">
                    Continue to checkout <Icon name="Arrow" />
                  </a>
                )}
              </fieldset>
            </article>
          )}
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
      )}
    </div>
  );
}
function Editor({
  meal,
  refId,
  reload,
}: {
  meal?: Meal;
  refId: string;
  reload: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [extras, change] = useState<Extra[]>(meal?.extras || []);
  return (
    <>
      <button
        onClick={() => {
          change(meal?.extras || []);
          modal.current?.showModal();
        }}
      >
        {meal ? "Edit meal" : "Add a meal"}
      </button>
      <dialog
        ref={modal}
        className="campaign-modal dish-modal"
        aria-label="Meal editor"
      >
        <div className="modal-head">
          <h2>{meal ? "Edit meal" : "Add a meal"}</h2>
          <button aria-label="Close" onClick={() => modal.current?.close()} />
        </div>
        <Form
          submit={async (v) => {
            await shop("save", {
              ref: refId,
              id: meal?.id,
              revision: meal?.revision,
              name: v.name,
              description: v.description,
              category: v.category,
              price: Number(v.price),
              available: !!v.available,
              extras,
            });
            modal.current?.close();
            reload();
          }}
        >
          <label>
            Dish name
            <input
              name="name"
              required
              maxLength={80}
              defaultValue={meal?.name}
            />
          </label>
          <label>
            Cuisine or category
            <input
              name="category"
              placeholder="Rice, Yoruba, Grills…"
              required
              maxLength={48}
              defaultValue={meal?.category}
            />
          </label>
          <label>
            Price (₦)
            <input
              name="price"
              type="number"
              min={1}
              max={1000000}
              required
              defaultValue={meal?.price}
            />
          </label>
          <label>
            Description and portion
            <textarea
              maxLength={350}
              name="description"
              defaultValue={meal?.description}
            />
          </label>
          <label className="extra">
            <input
              type="checkbox"
              name="available"
              defaultChecked={meal?.available ?? true}
            />
            Available to order
          </label>
          {extras.map((x, i) => (
            <div className="edit-extra" key={i}>
              <input
                aria-label="Extra name"
                placeholder="Extra"
                maxLength={40}
                required
                value={x.name}
                onChange={(e) =>
                  change(
                    extras.map((a, j) =>
                      i === j ? { ...x, name: e.target.value } : a,
                    ),
                  )
                }
              />
              <input
                type="number"
                aria-label="Extra price in naira"
                min={1}
                max={1000000}
                required
                placeholder="₦"
                value={x.price || ""}
                onChange={(e) =>
                  change(
                    extras.map((a, j) =>
                      i === j ? { ...x, price: Number(e.target.value) } : a,
                    ),
                  )
                }
              />
              <button
                type="button"
                aria-label="Remove extra"
                onClick={() => change(extras.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          ))}
          {extras.length < 8 && (
            <button
              type="button"
              className="dismiss"
              onClick={() => change([...extras, { name: "", price: 0 }])}
            >
              + Add extra
            </button>
          )}
          <button>Save meal</button>
        </Form>
      </dialog>
    </>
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
    window.addEventListener("focus", watch);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", watch);
    };
  }, [orders, ref]);
  useEffect(() => {
    if (user?.business) shopStores();
  }, [user?.id]);
  async function shopStores() {
    try {
      const r = await api<{ stores: Store[] }>("stores");
      const approved = r.stores.filter((s) => s.approved === 1);
      set(approved);
      choose(approved[0]?.ref || "");
    } catch (e) {
      fail(String(e));
    }
  }
  useEffect(() => {
    if (!ref) return;
    let current = true;
    fail("");
    shop<Management>("manage", { ref })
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
          Restaurant approval is required before opening your menu.{" "}
          <a href="/restaurant">Restaurant profile →</a>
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
              <Editor refId={ref} reload={reload} />
              {data.meals.map((m) => (
                <article key={m.id + "-" + m.revision}>
                  <div className="eyebrow">
                    {m.category} · {m.available ? "Available" : "Sold out"}
                  </div>
                  <h2>
                    {m.name} · {money(m.price)}
                  </h2>
                  <p>{m.description}</p>
                  <Editor meal={m} refId={ref} reload={reload} />
                </article>
              ))}
              <h2>Video links</h2>
              <p>
                Choose the exact dish featured in each approved video. Only
                available dishes show an order button.
              </p>
              {!data.videos.length && <p>No approved videos yet.</p>}
              {data.videos.map((v) => (
                <article key={v.id + "-" + v.meal}>
                  <a href={v.url} target="_blank" rel="noreferrer">
                    {v.title} · Watch video #{v.id} ↗
                  </a>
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
                        {data.meals.map((m) => (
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
