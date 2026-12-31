const assert = require("node:assert/strict");
module.exports = async function ({ call, shopping, delivery, url }) {
  const native = global.fetch;
  const key = "sk_test_foodcentivefixture";
  const previous = process.env.PAYSTACK_SECRET_KEY;
  process.env.PAYSTACK_SECRET_KEY = key;
  let intent,
    amount = 3000000,
    assignments = 0;
  const details = {
    op: "account",
    first: "Ada",
    last: "Tester",
    phone: "08010000001",
  };
  const profile = await call("profile");
  const customer = { email: profile.user.email, customer_code: "CUS_test" };
  global.fetch = async (address, options) => {
    if (!address.startsWith("https://api.paystack.co/"))
      return native(address, options);
    assert.equal(options.headers.Authorization, "Bearer " + key);
    const path = new URL(address).pathname;
    let data;
    if (path.startsWith("/customer/")) data = customer;
    else if (path === "/dedicated_account") {
      assignments++;
      assert.equal(JSON.parse(options.body).preferred_bank, "test-bank");
      data = {
        active: true,
        assigned: true,
        bank: { name: "Test Bank" },
        currency: "NGN",
        account_name: "Test",
        account_number: "0000000001",
        customer,
      };
    } else if (path === "/transaction/initialize") {
      intent = JSON.parse(options.body);
      data = {
        reference: intent.reference,
        authorization_url: "https://checkout.paystack.com/test",
      };
    } else if (path.startsWith("/transaction/verify/")) {
      const reference = path.split("/").pop();
      data = {
        customer,
        status: "success",
        currency: "NGN",
        domain: "test",
        id: reference === intent.reference ? 11 : 12,
        amount,
        reference,
        channel: "card",
      };
      if (reference !== intent.reference)
        Object.assign(data, {
          channel: "dedicated_nuban",
          authorization: {
            receiver_bank_account_number:
              reference === "transfer" ? "0000000001" : "9999999999",
          },
        });
    } else throw Error(path);
    return Response.json({ status: true, data });
  };
  try {
    const balance = async () => Number((await call("wallet")).balance);
    assert.equal(await balance(), 0);
    await call("wallet", details, "", 400);
    await call("wallet", { ...details, consent: true });
    await call("wallet", { ...details, consent: true });
    assert.equal(assignments, 1);
    const bag = await shopping("add", {
      id: -1,
      revision: 1,
      qty: 1,
      extras: [],
    });
    const pay = { ...delivery, version: bag.version, payWallet: true };
    await shopping("checkout", pay, 400);
    await call("wallet", { op: "fund", naira: 0 }, "", 400);
    await call("wallet", { op: "fund", naira: 30000 });
    const verify = { op: "verify", reference: intent.reference };
    amount = 1;
    await call("wallet", verify, "", 400);
    amount = 3000000;
    const hook = async (reference, valid = true) => {
      const body = JSON.stringify({
        event: "charge.success",
        data: { reference, channel: "dedicated_nuban" },
      });
      const signature = require("node:crypto")
        .createHmac("sha512", valid ? key : "bad")
        .update(body)
        .digest("hex");
      return (
        await native(url + "api/paystack-webhook", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-paystack-signature": signature,
          },
          body,
        })
      ).status;
    };
    assert.equal(await hook("transfer", false), 401);
    assert.equal(await hook("wrong"), 503);
    assert.equal(await balance(), 0);
    await Promise.all([call("wallet", verify), hook(intent.reference)]);
    assert.equal(await balance(), 3000000);
    assert.equal(await hook("transfer"), 200);
    assert.equal(await hook("transfer"), 200);
    assert.equal(await balance(), 6000000);
    const order = await shopping("checkout", pay);
    assert.equal(order.walletPaid, true);
    await shopping("checkout", pay, 400);
    assert.equal(await balance(), 6000000 - order.total * 100);
    console.log("Paystack sandbox contract and ledger checks passed");
  } finally {
    global.fetch = native;
    if (previous === undefined) delete process.env.PAYSTACK_SECRET_KEY;
    else process.env.PAYSTACK_SECRET_KEY = previous;
  }
};
