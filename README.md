# FoodCentive Lagos

Run npm start with Node 22.18+ and open http://127.0.0.1:4173/. Run npm test for the in-memory HTTP integration suite.

## Restaurant onboarding

Register each branch separately. Copy the private key into a password manager when first shown. The database stores only its digest. Use the key at /explore.html#owner. Reloading signs out.

On the server, use node server.cjs --list to inspect private applications. Verify the branch and owner independently, then run node server.cjs --approve FC-... with its full reference. Registration references do not grant dashboard access. Key recovery is not automated.

Publish reward terms and inclusive Lagos dates. After confirming payment in the restaurant's own records, enter a unique receipt identifier and give the resulting code to that diner. Treat codes like bearer tickets. Use branch-wide unique receipt numbers including date if the till resets daily.

Diners open /explore.html, verify their code and submit a direct public video link and publication date. Staff must compare the original post date with campaign dates, confirm authorship and restaurant relevance, then approve or reject. The server checks declared dates. It does not retrieve social platform metadata. Rewards and contact are handled directly by the restaurant.

## Hosting

One long-running Node instance with a persistent writable volume is required. Set DB_PATH to a private database path on that volume. HOST defaults to loopback and PORT defaults to 4173. Place behind HTTPS with request throttling, configure backups and restrict database access before onboarding real users. Static hosting alone cannot process applications. Never publish the database or serve the project directory directly.

## API

POST JSON to /api/{action}. Owner actions require the raw private key in the Authorization header. See test.cjs for request examples. Public actions are restaurants, discover, verify, submit and status. Owner actions are dashboard, create, issue and review. Dates use YYYY-MM-DD in Lagos. No native client is included in this web release.
