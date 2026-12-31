module.exports = async function (req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") return res.writeHead(405).end();
  try {
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 262144) return res.writeHead(413).end();
      chunks.push(Buffer.from(chunk));
    }
    const raw = Buffer.concat(chunks);
    const code = await require("../wallet.cjs").webhook(
      raw,
      req.headers["x-paystack-signature"],
    );
    res.statusCode = code;
    res.end();
  } catch {
    res.statusCode = 503;
    res.end();
  }
};
