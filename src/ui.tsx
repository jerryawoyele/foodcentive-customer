import { useState, type FormEvent, type ReactNode } from "react";
export type Campaign = {
  has_artwork?: boolean;
  asset?: string;
  budget?: number;
  spent?: number;
  paused?: boolean;
  id: number;
  title: string;
  terms: string;
  start: string;
  end: string;
};
export type Listing = Campaign & {
  video_rate?: number;
  sale_rate?: number;
  ref: string | null;
  has_artwork: boolean;
  restaurant: string;
  area: string;
};
export type Review = Pick<Campaign, "title" | "start" | "end"> & {
  id: number;
  email: string;
  url: string;
  status: string;
  published: string;
  receipt: string;
};
export type Account = {
  ref: string;
  approved: number;
  restaurant: string;
  area: string;
  campaigns: Campaign[];
  proofs: {
    code: string;
    purchased: string;
    title: string;
    start: string;
    end: string;
  }[];
  entries: Review[];
};
export async function api<T>(
  action: string,
  data: object = {},
  key?: string,
): Promise<T> {
  const isPublic =
    action === "browse" ||
    (action === "discover" && !Object.hasOwn(data, "fresh"));
  if (action === "google" || action === "email-confirm")
    data = { ...data, invite: sessionStorage.getItem("fc-invite") };
  const response = await fetch("/api/" + action, {
    method: isPublic ? "GET" : "POST",
    credentials: isPublic ? "omit" : "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { Authorization: key } : {}),
    },
    body: isPublic ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(result?.error || "Service unavailable. Please retry.");
  if (action === "logout" || action === "logout-all") {
    sessionStorage.removeItem("fc-area");
    sessionStorage.setItem("fc-profile", "guest");
  }
  if (action === "google" || action === "email-confirm") {
    sessionStorage.removeItem("fc-invite");
    sessionStorage.setItem("fc-profile", "customer");
  }
  return result;
}
export function Form({
  children,
  submit,
}: {
  children: ReactNode;
  submit: (values: Record<string, string>, action: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const action = (
      (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
    )?.value;
    const values = Object.fromEntries(new FormData(form)) as Record<
      string,
      string
    >;
    setBusy(true);
    setError("");
    try {
      await submit(values, action);
      form.reset();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={send}>
      <fieldset disabled={busy}>{children}</fieldset>
      {busy && <p role="status">Please wait…</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export function Details({ item }: { item: Campaign }) {
  return (
    <>
      <h3>{item.title}</h3>
      <p>{item.terms}</p>
      {item.budget && (
        <p>
          <strong>₦{item.budget.toLocaleString("en-NG")}</strong> total budget
        </p>
      )}
      <small>
        {item.start} – {item.end} · Lagos time
      </small>
    </>
  );
}
export function CopyCode({ value }: { value: string }) {
  const [label, setLabel] = useState("Copy");
  return (
    <div className="copy">
      <code>{value}</code>
      <button
        type="button"
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setLabel("Copied ✓");
          } catch {
            setLabel("Select text to copy");
          }
        }}
      >
        {label}
      </button>
    </div>
  );
}
export function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    Notifications: "M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 21h4",
    Filter: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
    Home: "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
    Order: "M4 7h16l1 14H3L4 7ZM8 10V6a4 4 0 0 1 8 0v4",
    Wallet:
      "M20 7H5a2 2 0 0 1 0-4h12v4M3 5v14a2 2 0 0 0 2 2h15V7M21 11h-5a3 3 0 0 0 0 6h5zM16 14h.1",
    Complaints:
      "M21 14a4 4 0 0 1-4 4H9l-6 4V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4zM12 7v4m0 3h.01",
    Profiles: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0Z",
    Menu: "M4 4h16v16H4zM8 9h8M8 14h6",
    Orders: "M4 7h16l1 14H3L4 7ZM8 10V6a4 4 0 0 1 8 0v4",
    Refresh: "M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-14-4M4 13a8 8 0 0 0 14 4",
    Close: "M6 6l12 12M18 6 6 18",
    Gear: "M10 2h4l.8 2.5 2 .9 2.4-1 2.2 3.8-2 1.8.2 2-.2 2 2 1.8-2.2 3.8-2.4-1-2 .9L14 22h-4l-.8-2.5-2-.9-2.4 1-2.2-3.8 2-1.8-.2-2 .2-2-2-1.8 2.2-3.8 2.4 1 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0",
    Up: "M6 15l6-6 6 6",
    Down: "M6 9l6 6 6-6",
    Back: "M20 12H4m7-7-7 7 7 7",
    Arrow: "M5 19 19 5M6 5h13v13",
    Key: "M15 14a6 6 0 1 0-5-5l-8 8v5h5v-3h3v-3l2-2zM16 7h.1",
    Trending: "M3 17 10 10l4 4 7-9m-7 0h7v7",
    Discover: "M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5",
    Profile: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0Z",
    Register:
      "M3 10 5 4h14l2 6M3 10q3 5 6 0 3 5 6 0 3 5 6 0M5 13v7h14v-7M10 20v-5h4v5",
    Campaigns: "M3 9v6h5l12 5V4L8 9H3ZM8 9v6m-3 0 2 6h3l-2-6",
    Dashboard: "M3 3h7v10H3zM14 3h7v6h-7zM3 17h7v4H3zM14 13h7v8h-7z",
    Pin: "M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    Search: "M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5",
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="20"
      height="20"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export { PageSkeleton, TabSkeleton } from "./Skeleton";
