import { useContext, useState, useEffect } from "react";
import { Customer } from "./Customer";
import { Icon, api, Form } from "./ui";
import "./wallet.css";
export type WalletData = {
  enabled: boolean;
  balance: string;
  account: null | {
    account_name: string;
    account_number: string;
    bank: string;
  };
  activity: {
    reference: string;
    amount: string;
    created: string;
    kind: string;
  }[];
};
export const formatWallet = (amount: string) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(
    Number(amount) / 100,
  );
export function Wallet() {
  const { user } = useContext(Customer);
  const [state, set] = useState<WalletData>(),
    [error, fail] = useState(""),
    [message, say] = useState(""),
    [panel, choose] = useState(""),
    [refresh, reload] = useState(0);
  useEffect(() => {
    if (!user) return;
    let live = true,
      pending = false;
    const reference = new URLSearchParams(location.search).get("reference");
    async function load(verify = false) {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const data = await api<WalletData>(
          "wallet",
          verify ? { op: "verify", reference } : {},
        );
        if (!live) return;
        set(data);
        fail("");
        if (
          reference &&
          !verify &&
          !data.activity.some((t) => t.reference === reference)
        )
          say("Deposit not confirmed yet. Check activity before trying again.");
        if (
          reference &&
          (verify || data.activity.some((t) => t.reference === reference))
        ) {
          say("Test deposit confirmed.");
          history.replaceState(history.state, "", "/wallet");
        }
      } catch (e) {
        if (live)
          fail(e instanceof Error ? e.message : "Unable to load wallet.");
      } finally {
        pending = false;
      }
    }
    const check = () => void load();
    if (reference?.startsWith("fc-"))
      void load(true).then(() => {
        if (live && location.search) check();
      });
    else check();
    const timer = setInterval(() => {
      if (live) check();
    }, 15000);
    document.addEventListener("visibilitychange", check);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [user?.id, refresh]);
  const account = state?.account;
  return (
    <div className="column fc-account wallet-page">
      <section className="fc-wallet">
        <Icon name="Wallet" />
        <small>FoodCentive · NGN · Test mode</small>
        <h2>
          {!user ? "Your wallet" : state ? formatWallet(state.balance) : "—"}
        </h2>
        {!user ? (
          <p>Sign in to see your balance and transactions.</p>
        ) : state?.enabled ? (
          <>
            <p>Test balance for sample orders only. Never send real money.</p>
            <button
              className="fund-button"
              aria-expanded={panel === "fund"}
              onClick={() => choose(panel === "fund" ? "" : "fund")}
            >
              ＋ Add test funds
            </button>
          </>
        ) : (
          <p>
            {state
              ? "Creator credits can be used on sample orders. Paystack funding is offline."
              : "Checking balance…"}
          </p>
        )}
      </section>
      {user === null && (
        <a className="pill" href="/sign-in?wallet=1">
          Sign in to Wallet →
        </a>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <p role="alert">
          {error}{" "}
          <button className="dismiss" onClick={() => reload((x) => x + 1)}>
            Retry
          </button>
        </p>
      )}
      {state?.enabled && panel === "fund" && (
        <article>
          <h2>Add test funds</h2>
          <Form
            submit={async (v) => {
              const result = await api<{ url: string }>("wallet", {
                op: "fund",
                naira: Number(v.amount),
              });
              location.assign(result.url);
            }}
          >
            <label>
              Amount in naira
              <input
                name="amount"
                type="number"
                min={100}
                max={1000000}
                required
                inputMode="numeric"
                placeholder="5000"
              />
            </label>
            <p>
              Paystack receives your email and amount. Use its test payment
              options only.
            </p>
            <button>Continue to Paystack ↗</button>
          </Form>
        </article>
      )}
      {user && state?.enabled && (
        <article>
          <h2>Bank transfer</h2>
          {account ? (
            <>
              <small>{account.bank} · Test account</small>
              <div className="wallet-number">
                <strong>{account.account_number}</strong>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        account.account_number,
                      );
                      say("Test account number copied.");
                    } catch {
                      say("Select the number to copy it.");
                    }
                  }}
                >
                  Copy
                </button>
              </div>
              <p>{account.account_name}</p>
              <small>For simulated Paystack transfers only.</small>
            </>
          ) : (
            <>
              <p>
                Get a dedicated Paystack test account number linked to this
                wallet.
              </p>
              <button
                className="wallet-toggle"
                aria-expanded={panel === "account"}
                onClick={() => choose(panel === "account" ? "" : "account")}
              >
                {panel === "account" ? "Cancel" : "Set up test account"}
              </button>
              {panel === "account" && (
                <Form
                  submit={async (v) => {
                    const result = await api<WalletData>("wallet", {
                      op: "account",
                      first: v.first,
                      last: v.last,
                      phone: v.phone,
                      consent: v.consent === "on",
                    });
                    set(result);
                    say("Your test account is ready.");
                    choose("");
                    reload((x) => x + 1);
                  }}
                >
                  <label>
                    First name
                    <input
                      required
                      name="first"
                      autoComplete="given-name"
                      maxLength={60}
                    />
                  </label>
                  <label>
                    Last name
                    <input
                      required
                      name="last"
                      autoComplete="family-name"
                      maxLength={60}
                    />
                  </label>
                  <label>
                    Phone number
                    <input
                      required
                      type="tel"
                      name="phone"
                      autoComplete="tel"
                      placeholder="08012345678"
                    />
                  </label>
                  <label className="wallet-consent">
                    <input type="checkbox" name="consent" required />I agree to
                    share my name, email and phone with Paystack to create a
                    dedicated test account.
                  </label>
                  <button>Create test account</button>
                </Form>
              )}
            </>
          )}
        </article>
      )}
      {user && state && (
        <article>
          <div className="wallet-line">
            <h2>Recent activity</h2>
            <button
              aria-label="Refresh wallet"
              onClick={() => reload((x) => x + 1)}
            >
              <Icon name="Refresh" />
            </button>
          </div>
          {!state.activity.length && <p>No transactions yet.</p>}
          {state.activity.map((t) => (
            <div className="wallet-line wallet-entry" key={t.reference}>
              <div>
                <b>
                  {t.kind === "credit"
                    ? "Paystack test deposit"
                    : t.kind === "reward"
                      ? "Creator reward"
                      : "Sample order #" + t.reference.slice(7)}
                </b>
                <small>{new Date(t.created).toLocaleString("en-NG")}</small>
                <small>{t.reference}</small>
              </div>
              <strong>
                {t.kind !== "sample" ? "+" : ""}
                {formatWallet(t.amount)}
              </strong>
            </div>
          ))}
        </article>
      )}
      <a href="/payments">Payments & refunds →</a>
    </div>
  );
}
