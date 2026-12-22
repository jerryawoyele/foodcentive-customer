# FoodCentive Lagos

With Node 22.18+, run `npm ci`, `npm run build` and `npm start` and open http://127.0.0.1:4173/. Run npm test for the in-memory HTTP integration suite.

## Customers

Trending is the default route. Discover lists approved Lagos restaurants alongside explicitly labelled pilot examples from the original project. Approved video entries link to the creator's original platform. Only the bundled clips play inline. Guests can explore restaurants, videos and campaign terms. Profile supports email and password registration, sign-in, liked videos and campaign history. Sessions use a seven-day HTTP-only cookie. Email verification and password recovery are not included.

## Restaurant onboarding

Switch to Restaurant or visit /restaurant.

Register each branch separately. Copy the private key into a password manager when first shown. The database stores only its digest. Use the key at /dashboard. Reloading signs out.

On the server, use node server.cjs --list to inspect private applications. Verify the branch and owner independently, then run node server.cjs --approve FC-... with its full reference. Registration references do not grant dashboard access. Key recovery is not automated.

Publish reward terms and inclusive Lagos dates. After confirming payment in the restaurant's own records, enter a unique receipt identifier and give the resulting code to that diner. Treat codes like bearer tickets. Use branch-wide unique receipt numbers including date if the till resets daily.

Diners sign in via /profile, open /campaigns, verify their code and submit a direct public video link and publication date. Staff must compare the original post date with campaign dates, confirm authorship and restaurant relevance, then approve or reject. The server checks declared dates. It does not retrieve social platform metadata. Rewards and contact are handled directly by the restaurant.

## Hosting

One long-running Node instance with a persistent writable volume is required. Set DB_PATH to a private database path on that volume. HOST defaults to loopback and PORT defaults to 4173. Place behind HTTPS with request throttling, configure backups and restrict database access before onboarding real users. Static hosting alone cannot process applications. Never publish the database or serve the project directory directly.

## API

POST JSON to /api/{action}. Owner actions require the raw private key in the Authorization header. See test.cjs for request examples. Public actions are restaurants, discover, browse, signup, login, logout and profile. A customer session is required for like, verify, submit and status. Owner actions are dashboard, create, issue and review. Dates use YYYY-MM-DD in Lagos. No native client is included in this web release.

## Frontend and CDN

The existing repository contains the React and TypeScript frontend in src and the Node API in server.cjs. Run npm run dev alongside npm start for hot reload. Vite proxies /api to port 4173. Production serves only the compiled dist files and API endpoints. The original /explore.html and /explore.html#owner bookmarks still work.

For a single-origin deployment, run npm ci and npm run build on the build host, then deploy dist and server.cjs together. Start the service with node server.cjs. The optional Caddyfile expects FOODCENTIVE_HOST to be a domain you control and Node listening on loopback port 4173. Use caddy run --config Caddyfile in that directory. Keep the origin database on a persistent volume outside the static files.

Configure a CDN in front of this HTTPS origin with these rules.

- Cache successful GET and HEAD requests under /assets/ by path. Use origin Cache-Control (one year, immutable). Enable Brotli or gzip. Upload new assets before switching HTML, and retain previous versioned assets during rollout so open tabs can load their chunks.
- Revalidate HTML, icons and manifest. Route /, /trending, /discover, /profile, /restaurant, /dashboard and /campaigns to the Node origin.
- Bypass caching for /api/* including errors. Forward Authorization, request bodies and Content-Type without logging private headers or payloads. Apply edge request throttling.
- Verify the production site by checking repeat requests for the same hashed asset at the edge. Confirm API responses stay no-store.
## Vercel

Use the repository root and the Vite preset. The Vercel function in api/[action].js handles POST /api/browse, /api/profile and the remaining actions. The route-specific rewrites keep frontend deep links separate from API traffic.

Deploy the included Dockerfile as a single persistent Node API service with a writable volume at /data and HTTPS in front of it. Preserve existing records by migrating the database while the previous service is stopped. The Node process must have write access to the mounted directory. Set FOODCENTIVE_API_ORIGIN in Vercel to the HTTPS origin of that service, without /api or a path. Never point it back to the Vercel frontend. Redeploy after setting it. Use a separate origin and database for previews.

Without an origin, only the bundled sample feed is available. The adapter flags that state with offline=true and refuses updates. Check POST /api/browse and /api/profile with JSON {} after deployment. Both must return HTTP 200 and neither should include offline=true. The production API requires a persistent host. Do not use Vercel temporary storage for SQLite.
