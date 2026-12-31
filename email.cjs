const { randomBytes, randomInt, createHash } = require("node:crypto");
const { one, run } = require("./database.cjs");
const digest = (s) => createHash("sha256").update(s).digest("hex");
const unavailable = {
  error: "Email sign-in is unavailable. Please try Google or retry later.",
};
async function requestCode(data, req, res) {
  const email =
    typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  if (
    email.length > 160 ||
    !/^[a-z0-9._%+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)
  )
    return { error: "Enter a valid email address." };
  const { RESEND_API_KEY, EMAIL_FROM } = process.env;
  if (!RESEND_API_KEY || !EMAIL_FROM) return unavailable;
  const token = randomBytes(32).toString("hex"),
    code = String(randomInt(1000000)).padStart(6, "0");
  const ip = process.env.VERCEL
    ? req.headers["x-real-ip"] || req.headers["x-forwarded-for"]
    : req.socket?.remoteAddress;
  const now = Date.now();
  await run("DELETE FROM email_codes WHERE expires<$1", now - 3600000);
  for (const [bucket, limit] of [
    ["ip:" + digest(ip || "unknown"), 25],
    ["address:" + digest(email), 6],
  ]) {
    const allowed = await one(
      "INSERT INTO email_limits(bucket,until_ms,hits) VALUES($1,$2,1) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN email_limits.until_ms<=$3 THEN 1 ELSE email_limits.hits+1 END,until_ms=CASE WHEN email_limits.until_ms<=$3 THEN $2 ELSE email_limits.until_ms END WHERE email_limits.until_ms<=$3 OR email_limits.hits<$4 RETURNING hits",
      bucket,
      now + 3600000,
      now,
      limit,
    );
    if (!allowed)
      return { error: "Too many requests. Please try again later." };
  }
  await run("DELETE FROM email_limits WHERE until_ms<$1", now);
  const saved = await one(
    "INSERT INTO email_codes(email,challenge,verifier,expires,tries) VALUES($1,$2,$3,$4,0) ON CONFLICT(email) DO UPDATE SET challenge=$2,verifier=$3,expires=$4,tries=0 WHERE email_codes.expires<=$5 RETURNING email",
    email,
    digest(token),
    digest(token + code),
    now + 600000,
    now + 540000,
  );
  if (!saved)
    return { error: "Please wait one minute before requesting a new code." };
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [email],
        subject: "Your FoodCentive sign-in code",
        text:
          "Your FoodCentive sign-in code is " +
          code +
          ". Enter it in the same browser within 10 minutes. Never share this code. If you didn’t request it, ignore this email.",
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw Error();
  } catch {
    await run("DELETE FROM email_codes WHERE challenge=$1", digest(token));
    return unavailable;
  }
  res.setHeader(
    "Set-Cookie",
    "fc_email=" +
      token +
      "; HttpOnly; SameSite=Strict; Max-Age=600; Path=/" +
      (process.env.VERCEL || req.socket?.encrypted ? "; Secure" : ""),
  );
  return { sent: true };
}
async function verifyCode(data, req) {
  const token = /(?:^|;\s*)fc_email=([a-f0-9]{64})/.exec(
    req.headers.cookie || "",
  )?.[1];
  if (!token || typeof data.code !== "string" || !/^\d{6}$/.test(data.code))
    return null;
  const result = await one(
    "UPDATE email_codes SET tries=CASE WHEN verifier=$2 THEN 5 ELSE tries+1 END WHERE challenge=$1 AND expires>$3 AND tries<5 RETURNING email, verifier=$2 AS valid",
    digest(token),
    digest(token + data.code),
    Date.now(),
  );
  if (!result?.valid) return null;
  const user = await one(
    "INSERT INTO customers(email,name,account_type,invited_by) VALUES($1,$2,$3,CASE WHEN $3='customer' THEN inviter($4,$1) END) ON CONFLICT(email) DO UPDATE SET email=excluded.email WHERE NOT customers.suspended RETURNING id",
    result.email,
    result.email.split("@")[0],
    data.accountType === "restaurant" ? "restaurant" : "customer",
    typeof data.invite === "string" ? data.invite.slice(0, 12) : "",
  );
  return user && { id: user.id, authoritative: false };
}
module.exports = { requestCode, verifyCode };
