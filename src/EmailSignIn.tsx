import { useState, useEffect } from "react";
import { Form, api } from "./ui";
export default function EmailSignIn({
  business = false,
}: {
  business?: boolean;
}) {
  const [email, set] = useState(""),
    [wait, tick] = useState(0),
    [message, say] = useState("");
  useEffect(() => {
    if (wait) {
      const timer = setTimeout(() => tick(wait - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [wait]);
  async function send(address: string) {
    await api("email-start", { email: address, restaurant: business });
    set(address);
    tick(60);
    say("");
  }
  return (
    <div className="email-login">
      <div className="divider">or</div>
      {!email ? (
        <Form key="email" submit={(v) => send(v.email.trim())}>
          <label>
            {business ? "Business email" : "Email address"}
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={160}
              required
              placeholder={
                business ? "you@yourrestaurant.com" : "you@example.com"
              }
            />
          </label>
          <button>Continue with email</button>
        </Form>
      ) : (
        <>
          <p role="status">
            Enter the six-digit code sent to <b>{email}</b> in this browser. It
            expires in 10 minutes.
          </p>
          <Form
            key="verify"
            submit={async (v) => {
              await api("email-confirm", v);
              location.reload();
            }}
          >
            <label>
              Sign-in code
              <input
                autoFocus
                name="code"
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                placeholder="000000"
              />
            </label>
            <button>Verify and sign in</button>
          </Form>
          <div className="email-actions">
            <button
              className="dismiss"
              onClick={() => {
                set("");
                say("");
              }}
            >
              Change email
            </button>
            <button
              className="dismiss"
              disabled={!!wait}
              onClick={async () => {
                tick(60);
                try {
                  await send(email);
                  say("New code sent.");
                } catch (e) {
                  say(String(e));
                }
              }}
            >
              {wait ? "Resend in " + wait + "s" : "Resend code"}
            </button>
          </div>
          {message && <p role="status">{message}</p>}
        </>
      )}
    </div>
  );
}
