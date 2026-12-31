const { OAuth2Client } = require("google-auth-library");
const { one } = require("./database.cjs");
const clientId =
  process.env.GOOGLE_CLIENT_ID ||
  "555834054096-u4l2a105n5dtsgu306rau9j6k1m419jn.apps.googleusercontent.com";
const client = new OAuth2Client(clientId);

async function identify(credential, nonce, type = "customer", invite = "") {
  if (!nonce || typeof credential !== "string") return null;
  let profile;
  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    profile = ticket.getPayload();
  } catch {
    return null;
  }
  if (
    !profile?.sub ||
    !profile.email_verified ||
    !profile.email ||
    profile.nonce !== nonce
  )
    return null;
  const email = profile.email.toLowerCase();
  const authoritative = email.endsWith("@gmail.com") || !!profile.hd;
  // Bind a legacy email only when Google controls the address. Future logins use the Google subject.
  const row = await one(
    `INSERT INTO customers(email,name,google_sub,account_type,invited_by)
 SELECT $1,$2,$3,$5,CASE WHEN $5='customer' THEN inviter($6,$1) END WHERE NOT EXISTS (SELECT 1 FROM customers WHERE google_sub=$3)
 ON CONFLICT(email) DO UPDATE SET google_sub=excluded.google_sub, salt=NULL, verifier=NULL
 WHERE customers.google_sub IS NULL AND $4 AND NOT customers.suspended RETURNING id`,
    email,
    (profile.name || email.split("@")[0]).slice(0, 80),
    profile.sub,
    authoritative,
    type,
    invite,
  );
  const user = await one(
    "SELECT id,email,suspended FROM customers WHERE google_sub=$1",
    profile.sub,
  );
  if (!user || user.suspended || user.email !== email) return null;
  return { ...user, authoritative };
}
module.exports = { identify, clientId };
