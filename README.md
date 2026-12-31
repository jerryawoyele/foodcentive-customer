# FoodCentive Lagos

With Node 22.18+, run `npm ci`, `npm run build` and `npm start` and open http://127.0.0.1:4173/. Run npm test for the in-memory HTTP integration suite.

## Customers

Trending is the default route. Discover lists approved Lagos restaurants alongside explicitly labelled pilot examples from the original project. Approved video entries link to the creator's original platform. Only the bundled clips play inline. Guests can explore restaurants, videos and campaign terms. Profile uses Google Identity Services for sign-in, liked videos and campaign history. Sessions use a seven-day HTTP-only cookie. Authorize https://foodcentive.vercel.app and any development origins in the Google Web client. GOOGLE_CLIENT_ID can override the public client ID.

## Restaurant onboarding

Switch to Restaurant or visit /restaurant.

Register each branch separately. Copy the private key into a password manager when first shown. The database stores only its digest. Use the key at /dashboard. Reloading signs out.

In /admin, verify the branch and owner independently before approving the application. Registration references do not grant dashboard access. Key recovery is not automated.

Publish reward terms and inclusive Lagos dates. After confirming payment in the restaurant's own records, enter a unique receipt identifier and give the resulting code to that diner. Treat codes like bearer tickets. Use branch-wide unique receipt numbers including date if the till resets daily.

Diners sign in via /profile, open /campaigns, verify their code and submit a direct public video link and publication date. Staff must compare the original post date with campaign dates, confirm authorship and restaurant relevance, then approve or reject. The server checks declared dates. It does not retrieve social platform metadata. Rewards and contact are handled directly by the restaurant.

## PostgreSQL and Vercel

Connect a dedicated PostgreSQL database to the foodcentive Vercel project. Set DATABASE_URL or POSTGRES_URL for Production only. Prefer a pooled, TLS-enabled connection string and a database near the function region (London, lhr1). Never use a VITE_ prefix for credentials. Use a separate database for preview deployments.

Redeploy after changing the environment. The configured build runs npm run migrate before npm run build. The idempotent schema.sql runs in a transaction with an advisory lock and requires permission to create tables and indexes. Existing data is preserved. The old local SQLite file is not imported. The Vercel function uses a small pg connection pool shared between requests. Without a database URL only the labelled preview is available, and writes return 503.

For local development with a managed database set DATABASE_URL in the shell and run npm run migrate before npm start. Without a URL local development uses embedded PostgreSQL (PGlite) in the ignored .pgdata directory. Tests always use isolated in-memory databases. The optional Dockerfile runs the API alone and requires a PostgreSQL URL.

## CDN and API

Vercel delivers the Vite output from dist. Only fingerprinted /assets/ files have one-year immutable caching. The browser requests /api/browse and /api/discover using GET without credentials. Public results are cached at the edge for 30 seconds with up to 60 seconds of stale-while-revalidate. Other actions and errors use private, no-store. The original JSON POST endpoints remain compatible. Verify anonymous POST /api/profile and GET /api/browse return 200 without offline=true after database setup. Check repeated GET responses at the same edge for x-vercel-cache.

## Administration

Set FOODCENTIVE_ADMIN_EMAIL on the server to the authorized Gmail or managed Google Workspace account. Open /admin and sign in with that account or use the link on Profile. The server checks the verified identity for every admin request. Without that variable, admin access is closed. Never prefix it with VITE_.

Use Restaurants to approve or reject applications, Customers to suspend or restore access, Campaigns to pause or resume participation, and Videos to review original links. Activity shows the most recent 100 admin decisions. Public listing changes can take up to 90 seconds to reach the edge. The test suite simulates Google identity locally and uses a separate in-memory PostgreSQL database.

## Paystack wallet sandbox

Set PAYSTACK_SECRET_KEY in the Vercel server environment to a Paystack test secret, then redeploy. Never put secrets in VITE_ variables. Configure the test webhook as https://foodcentive.vercel.app/api/paystack-webhook. Cloudflare Pages uses the same backend. Use a single Paystack test integration per database.

Sign in and open /wallet. Use Add test funds with Paystack test checkout. Alternatively, with Dedicated Virtual Account access, consent to create a test-bank number and simulate an incoming transfer through Paystack. Do not transfer real funds. Paystack may require separate identity validation based on business category. The app does not collect BVNs.

Confirm one ledger credit per verified payment, including after callback reload or webhook retry. Choose a sample meal, select the test wallet at checkout and verify the debit in Activity. The wallet uses integer kobo and the sample order uses whole naira. The sample delivery fee is included. Run npm test for the isolated provider fixtures and PostgreSQL tests.

Live keys are disabled. Do not repurpose the sandbox ledger for live money. Before launch, confirm eligibility and identity requirements with Paystack, separate live records, and implement real fulfilment, refunds, dispute handling and settlement reconciliation.
