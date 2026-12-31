const { one, many, run } = require("./database.cjs");
const { createHmac, timingSafeEqual, randomUUID } = require("node:crypto");
const bad = (error) => ({ error });
// The current checkout uses simulated delivery. Never accept live funds for it.
function enabled() {
  return /^sk_test_[a-zA-Z0-9]+$/.test(process.env.PAYSTACK_SECRET_KEY || "");
}
async function pay(path, body) {
  if (!enabled()) throw Error("Sandbox unavailable");
  const result = await fetch("https://api.paystack.co/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + process.env.PAYSTACK_SECRET_KEY,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
    redirect: "error",
  });
  if (result.status === 404 && path.startsWith("customer/")) return null;
  const json = await result.json();
  if (!result.ok || json.status !== true || !json.data)
    throw Error("Paystack unavailable");
  return json.data;
}
async function overview(id) {
  const state = await one(
    "SELECT COALESCE(sum(amount),0)::text balance FROM wallet_entries WHERE customer=$1",
    id,
  );
  const account = await one(
    "SELECT bank,account_number,account_name FROM wallet_accounts WHERE customer=$1 AND account_number IS NOT NULL",
    id,
  );
  const activity = await many(
    "SELECT amount::text,kind,created,reference FROM wallet_entries WHERE customer=$1 ORDER BY id DESC LIMIT 30",
    id,
  );
  return {
    enabled: enabled(),
    balance: state.balance,
    account: account || null,
    activity,
  };
}
async function createAccount(me, d) {
  if (d.consent !== true)
    return bad("Confirm that Paystack may create your test account.");
  const first_name = String(d.first || "").trim(),
    last_name = String(d.last || "").trim(),
    phone = String(d.phone || "").replace(/\s/g, "");
  if (
    ![first_name, last_name].every((x) =>
      /^[\p{L}][\p{L} .'-]{0,59}$/u.test(x),
    ) ||
    !/^(?:0|\+234)[789]\d{9}$/.test(phone)
  )
    return bad(
      "Enter your first and last names and a valid Nigerian phone number.",
    );
  const token = randomUUID();
  const claim = await one(
    "INSERT INTO wallet_accounts(customer,token) VALUES($1,$2) ON CONFLICT(customer) DO UPDATE SET token=$2,started=now() WHERE wallet_accounts.account_number IS NULL AND wallet_accounts.started<now()-interval '1 minute' RETURNING customer",
    me.id,
    token,
  );
  if (!claim) {
    if (
      await one(
        "SELECT customer FROM wallet_accounts WHERE customer=$1 AND account_number IS NOT NULL",
        me.id,
      )
    )
      return overview(me.id);
    return bad("Account setup is in progress. Please refresh in a minute.");
  }
  try {
    const details = { first_name, last_name, phone };
    const customer =
      (await pay("customer/" + encodeURIComponent(me.email))) ||
      (await pay("customer", { email: me.email, ...details }));
    const code = customer.customer_code;
    if (!code || customer.email?.toLowerCase() !== me.email.toLowerCase())
      throw Error();
    const existing = customer.dedicated_account;
    const a = existing?.active
      ? existing
      : await pay("dedicated_account", {
          customer: code,
          preferred_bank: "test-bank",
          ...details,
        });
    if (
      !a.active ||
      !a.assigned ||
      a.currency !== "NGN" ||
      !a.bank?.name ||
      !a.account_name ||
      !/^\d{10}$/.test(a.account_number) ||
      (a.customer?.customer_code && a.customer.customer_code !== code)
    )
      throw Error();
    const saved = await one(
      "UPDATE wallet_accounts SET code=$1,bank=$2,account_number=$3,account_name=$4 WHERE customer=$5 AND token=$6 RETURNING customer",
      code,
      a.bank.name,
      a.account_number,
      a.account_name,
      me.id,
      token,
    );
    if (!saved) throw Error();
    return overview(me.id);
  } catch {
    return bad(
      "Paystack could not assign a test account. Check Dedicated Virtual Account access and retry in a minute.",
    );
  }
}
async function credit(reference, owner) {
  if (typeof reference !== "string" || !reference || reference.length > 200)
    return false;
  const prior = await one(
    "SELECT customer FROM wallet_entries WHERE reference=$1 AND kind='credit'",
    reference,
  );
  if (prior) return !owner || prior.customer === owner;
  const intent = await one(
    "SELECT customer,email,amount FROM wallet_intents WHERE reference=$1",
    reference,
  );
  if (owner && intent?.customer !== owner) return false;
  const t = await pay("transaction/verify/" + encodeURIComponent(reference));
  if (
    t.status !== "success" ||
    t.domain !== "test" ||
    t.currency !== "NGN" ||
    t.reference !== reference ||
    !Number.isSafeInteger(t.amount) ||
    t.amount <= 0 ||
    !Number.isSafeInteger(t.id) ||
    t.id <= 0
  )
    return false;
  let id;
  if (intent) {
    if (
      Number(intent.amount) !== t.amount ||
      t.customer?.email?.toLowerCase() !== intent.email.toLowerCase()
    )
      return false;
    id = intent.customer;
  } else {
    if (
      t.channel !== "dedicated_nuban" &&
      t.authorization?.channel !== "dedicated_nuban"
    )
      return false;
    const account = await one(
      "SELECT customer FROM wallet_accounts WHERE code=$1 AND account_number=$2",
      t.customer?.customer_code || "",
      t.authorization?.receiver_bank_account_number || "",
    );
    if (!account) return false;
    id = account.customer;
  }
  const saved = await one(
    "WITH posted AS (INSERT INTO wallet_entries(customer,reference,amount,kind,provider_id) VALUES($1,$2,$3,'credit',$4) ON CONFLICT DO NOTHING RETURNING customer) INSERT INTO notifications(customer,message,destination) SELECT customer,$5,'/wallet' FROM posted RETURNING id",
    id,
    reference,
    t.amount,
    String(t.id),
    "Test wallet funded · ₦" + (t.amount / 100).toLocaleString("en-NG"),
  );
  return (
    !!saved ||
    !!(await one(
      "SELECT id FROM wallet_entries WHERE reference=$1 AND customer=$2 AND provider_id=$3",
      reference,
      id,
      String(t.id),
    ))
  );
}
async function wallet(me, d, req) {
  if (!me) return bad("Sign in to access your wallet.");
  if (!d.op) return overview(me.id);
  if (!enabled()) return bad("Paystack test mode is not configured.");
  if (d.op === "account") return createAccount(me, d);
  if (d.op === "fund") {
    if (!Number.isInteger(d.naira) || d.naira < 100 || d.naira > 1000000)
      return bad("Enter ₦100 to ₦1,000,000 in whole naira.");
    const reference = "fc-" + randomUUID(),
      amount = d.naira * 100;
    const allowed = [
      "https://foodcentive.pages.dev",
      "https://foodcentive.vercel.app",
    ];
    const origin = allowed.includes(req.headers.origin)
      ? req.headers.origin
      : allowed[0];
    const created = await one(
      "INSERT INTO wallet_intents(customer,reference,amount,email) SELECT $1,$2,$3,$4 WHERE (SELECT count(*) FROM wallet_intents WHERE customer=$1 AND created>now()-interval '10 minutes')<10 RETURNING reference",
      me.id,
      reference,
      amount,
      me.email,
    );
    if (!created) return bad("Please wait before starting another deposit.");
    const t = await pay("transaction/initialize", {
      reference,
      amount,
      email: me.email,
      currency: "NGN",
      callback_url: origin + "/wallet",
    });
    if (
      t.reference !== reference ||
      new URL(t.authorization_url).origin !== "https://checkout.paystack.com"
    )
      return bad("Unable to start Paystack checkout.");
    return { url: t.authorization_url };
  }
  if (d.op === "verify")
    return (await credit(d.reference, me.id))
      ? overview(me.id)
      : bad(
          "Deposit not confirmed yet. Check your activity before trying again.",
        );
  return bad("Unknown wallet action.");
}
async function webhook(raw, signature) {
  if (!enabled() || !signature || !/^[a-f0-9]{128}$/i.test(signature))
    return 401;
  const expected = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY)
    .update(raw)
    .digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) return 401;
  const event = JSON.parse(raw);
  if (event.event !== "charge.success") return 200;
  const d = event.data;
  if (
    !d?.reference?.startsWith("fc-") &&
    d?.channel !== "dedicated_nuban" &&
    d?.authorization?.channel !== "dedicated_nuban"
  )
    return 200;
  return (await credit(d.reference)) ? 200 : 503;
}
module.exports = { wallet, webhook, enabled };
