# AgriSpare

Find the right part. Get back to farming.

A mobile-first Next.js pilot for Indian irrigation spare parts. This is source code with a working local demo and a separate Supabase backend containing the public Udaipur supplier directory. It has not been deployed publicly. The pilot is not cleared for purchases, operational equipment matching or production personal data.

## Open the Udaipur directory on your computer

Install Node.js 24 LTS including npm. Extract the entire ZIP. On Windows double-click **Start-AgriSpare.cmd**. The launcher installs dependencies if needed, connects to the existing AgriSpare Supabase project with its public key and opens http://127.0.0.1:3000 in the default browser. Keep the terminal open. Internet access is required. Press Ctrl+C to stop. The workstation used for testing was Linux, so the Windows-specific browser launch is untested.

Alternatively run these commands from the extracted folder as a normal user.

```sh
npm ci
npm run udaipur
```

Visit http://127.0.0.1:3000. No sign-in is needed to browse the directory. The nine public listings cover Udaipur city and the surrounding district. Sources and review dates appear on each listing. Eight have phone numbers and one links to the seller's online listing. Category tags represent published offerings. Phone numbers and current stock have not been confirmed by calling. The directory does not create user accounts, partnerships, inventory, prices, distance claims or pickup options. Search by shop, area or category. Price, rating and radius filters apply only to registered inventory. Directory map links search published addresses.

Choose **Voice assistant**, set English, Hindi or Bengali and press the microphone button. Try “Show pump dealers”, “उदयपुर में पंप दिखाओ” or “ফিল্টার খুঁজুন”. Select Open results after the reply. The command assistant also understands home, photo search, pickups and technician navigation. It cannot place calls, reserve items or make purchases on its own. Text input works when speech recognition is missing. Browser and operating system support determine available speech languages and voices. Recognition may send audio to the browser provider. Use a recent browser such as Chrome, allow microphone access only if desired and avoid sensitive information.

## Optional fictional demo for testing bookings

Stop the cloud-connected app first. Use a separate copy of the project for testing with demo stock. Run npm ci then npm run demo and open http://127.0.0.1:3000. The local-only accounts below have a random shared testing password printed by this demo launcher. Keep it private. Windows users with unsupported native binaries can try WSL2.

Do not copy .env.example for the local demo. The seeded database lives under .local with separate session, file and login data. The local login adapter uses scrypt, random HTTP-only session cookies and a seven-day session. Use only on your own computer. It is not Supabase Auth. A supported PostgreSQL binary is installed through embedded-postgres, with symlink rehydration enabled. On npm configurations that disallow dependency install scripts, review the native PostgreSQL package before enabling its postinstall if needed. For manual startup use npm run db in one terminal and npm run dev -- -H 127.0.0.1 in another. Do not run the combined demo launcher simultaneously.

| Login | Try |
| --- | --- |
| farmer1@example.test | Search DEMO-00, compare shops, request pickup |
| dealer2@example.test | Demo Mewar shop, confirm physical stock and prepare a pickup |
| dealer3@example.test | Demo Aravali shop, compare supplier quotes |
| technician4@example.test | Review images, propose fit evidence, quote a service |
| distributor6@example.test | Source wholesale, import CSV, quote orders |
| admin5@example.test | Approve a new shop, review fit records, moderate reports |

All seeded people, quantities, prices, product codes and fit evidence are fictional. The photographs are generated illustrations. Assets must be replaced by accurate, licensed catalogue and farmer photography before launch. No customer endorsement or manufacturer approval is implied.

## Pilot walkthrough

- Use separate normal and private browser windows for farmer and dealer. Search DEMO-00, select the first shop and enter a pickup time within seven days in India time. A pending request does not guarantee stock.
- Dealer opens Pickups and confirms after checking physical stock. Confirmation locks the inventory row and reserves units atomically. Mark ready, verify the booking ID shown by the customer against the QR or booking record and mark collected. Collection decrements physical and held quantities once. The QR encodes a booking identifier, not a bearer credential or proof of payment. The farmer can now rate the purchase and record fit.
- Unconfirmed requests expire after 24 hours or one hour past pickup, whichever comes first. Confirmed holds end one hour after pickup. Local expiry is checked when the catalogue refreshes. Cloud expiry runs every minute. Local dashboards poll every 45 seconds. Cloud notifications also use Supabase Realtime. Refresh a second window to see changes immediately.
- The dealer can add inventory by part code, update physical quantity and price, deactivate listings with no holds or import UTF-8 CSV. Use column names code,name,brand,category,spec,price,qty. Valid category values are Filters, Sprinklers, Pumps, Valves, Connectors, Fertigation and Drip pipes. Match shared code, brand and name exactly. Use integer INR prices. Bulk import accepts up to 200 rows and requires Professional, Distributor or an approved distributor account.
- Choose Find a technician to request human identification or a repair. The technician quotes, the farmer accepts, the technician marks serviced and the farmer confirms. Technical evidence becomes public only after admin approval. Model-level fit does not prove interchangeability between two different parts.
- For local label scanning install the Tesseract CLI with English language data and add it to PATH. Try a large, clear printed DEMO-00. Without an external model the app performs OCR and catalogue matching only. It cannot identify unlabelled hardware visually. Image upload takes at most three JPG, PNG or WebP files up to 5 MB each. Server-side image decoding and WebP conversion strip metadata. Production hosts may impose smaller body limits.

## Architecture

- App Router, React, TypeScript, Tailwind, a shadcn-style button with Radix UI, Lucide, Motion, local fonts and a MapLibre view. Client navigation uses hash routes. The server checks identity and permissions on requests. No privileged state relies on the active UI tab.
- lib/server.ts validates bearer tokens against Supabase Auth or resolves the development cookie. It passes only the signed-in identity to the database. app/api contains handlers. lib/local.ts is strictly for local testing. API POST /api/catalog accepts a and b as latitude and longitude. GET /api/session provides the current account identifier. POST /api/dashboard returns user-scoped data. Other actions are defined in the actions migration, with additional checks in the privacy migration. Storage keys use owner UUID and random filename.
- Nine migrations in supabase/migrations implement the private agri schema, transactions, PostGIS distance, expiry jobs, private storage, notifications, billing and role checks. RLS is enabled throughout. The private schema must stay outside exposed PostgREST schemas. Most tables have no direct user grants. Some intentionally have no direct-access policies. Public invoker functions call narrowly granted private functions that use auth.uid(). Anonymous catalogue reads do not expose physical quantities or held totals, only availability. Browser roles must never receive execution permission on agri.run or agri.secure_action.
- scripts/demo.sql is only for a fresh local database. The local runner skips migrations with cloud in the name, uses spherical distances and keeps photos under .local/files. New installations initialise once. Back up existing local data before any migration. Never run the seed against the hosted project.
- The landing page, navigation and key search controls offer English, Hindi and Bengali. Specialist forms and much of the catalogue are English. Speech recognition, audio and barcode scanning depend on the browser and device. Location defaults to Udaipur. Four demo centroids are approximate. Unknown PINs use exact shop PIN matches with distance unavailable. Maps use OpenStreetMap tiles with attribution. Select a provider suitable for production traffic before scaling.
- The production build registers a service worker for visited public assets. The last public catalogue snapshot for each chosen location is retained in browser storage. Offline prices and quantities may be stale. Reservations require connectivity. No map tiles or private API responses are stored by the service worker.

## Connect the existing Supabase project

The separate AgriSpare project is in Mumbai. Its dashboard is https://supabase.com/dashboard/project/dcmuchtmyfgwwiniphrk . The nine numbered migration versions match the remote history. Do not replay them over this project. No sample customers, dealers, inventory or administrators were put in cloud storage.

1. Copy .env.example to .env.local for cloud mode. The project URL and public publishable key are already provided. No private keys are bundled. Stop any local demo process. Run npm run dev and open http://localhost:3000. Set that origin and any approved preview URL in Auth URL configuration. Restart after environment changes. Changing NEXT_PUBLIC variables requires a rebuild.
2. Register with email, verify using the email link in the same browser, then complete the profile. Email is enabled with verification. Configure SMTP and test all redirects before onboarding customers. SMS requires a configured Supabase SMS provider and NEXT_PUBLIC_SMS_ENABLED=true. Configure a Google OAuth client and authorised callback URL in Supabase before setting NEXT_PUBLIC_GOOGLE_ENABLED=true. Neither provider is enabled on this project.
3. The first trusted operator must register as a farmer. An authorised project owner should verify the Auth UUID and then execute the following once in the SQL editor, substituting that exact UUID. Never grant admin based on user metadata or a claimed email. This step was deliberately not performed.
```sql
update agri.profiles set role='admin', requested=null, approved=true
where id='<verified operator UUID>'::uuid and role='farmer'
returning id,role;
```
4. Submit a separate dealer registration with public business information. The operator verifies the business independently and approves it in Users. Add real catalogue entries with consent and source evidence. Confirm every published fit record. The reservable inventory will remain empty until listings are entered.
5. For Codex MCP use the official project-scoped endpoint. Keep authentication outside this repo.
```sh
codex mcp add supabase --url "https://mcp.supabase.com/mcp?project_ref=dcmuchtmyfgwwiniphrk"
codex mcp login supabase
codex mcp list
node scripts/cloud-check.mjs
```
Use list_tables and list_migrations to confirm the target. Use apply_migration for reviewed new changes and get_advisors for follow-up. The smoke script checks anonymous catalogue access and refusal of unauthenticated dashboard access. It reads .env.example. For another fresh project, replace the public values, enable the required Supabase features and apply SQL in filename order to an empty database using MCP or the Supabase CLI. Review any extension schema differences before applying.

## Optional integrations and limits

| Feature | Configuration and boundaries |
| --- | --- |
| Vision | Supply VISION_API_BASE, VISION_API_KEY and VISION_MODEL for a compatible chat completions image provider. The provider receives images. Obtain consent and review retention. The application shows only matching catalogue candidates. Scores are not calibrated. Without Tesseract or a provider, use manual search or human review. |
| Razorpay | Test mode only. Supply a test ID beginning rzp_test_, key secret, webhook secret and Supabase server secret. Point payment.captured at HTTPS /api/webhook on an approved test deployment. Webhook signatures use raw payloads. Database event IDs and locked payment records protect against repeat credit. Checkout callback verification alone grants no plan. Test plan purchases are one-off, monthly credits. No recurring mandates, refunds, automatic downgrades, commissions or live payments. Basic has no additional paid entitlement. Do not sell plans yet. |
| WhatsApp | Product sharing opens WhatsApp manually. lib/whatsapp.ts is an opt-in sender adapter using the Graph version, phone ID, token and approved template variables. A trusted delivery worker, recorded consent and retry handling are still needed. No automated sends are enabled. |
| Contact | Set NEXT_PUBLIC_SUPPORT_EMAIL and NEXT_PUBLIC_SOCIAL_URL to genuine business channels. In-app complaints go to admin. The draft policy summaries require review. |
| Security | Test credentials stay in .local. Never upload that directory. Cloud login uses the browser Supabase client with server verification. There is no SSR session middleware. Request throttling is per process plus a database mutation limit. Add distributed throttling, stronger bot controls, storage quotas, content scanning and a security review before public traffic. Publicly readable product images share a private bucket with owner-restricted documents. Audit signed URL use and permissions before launch. |
| Privacy | Export gives a partial account snapshot. Local deletion revokes login and redacts the profile while retaining transaction records. Hosted erasure creates a support request. An operator must separately perform identity verification, storage cleanup, database redaction and deletion in Supabase Auth. Review retention, analytics, consent and privacy obligations. |
| Product scope | No certified compatibility database is supplied. Product detail uses one zoomable image. No general reverse-image matching, validated substitutes, automated dealer contact relay, complete national PIN geocoder, Excel-native import, advanced forecasting or full admin reconciliation is included. Search currently reads a full catalogue snapshot, so add pagination and server-side indexed search before large imports. |

## Verification and deployment

Run npm run lint, npm run check, npm test and npm run build. For the following integration checks use a disposable development copy, never an operational database. Start npm run db, run npm run dbtest and start the production build with npm run start -- -H 127.0.0.1 in another terminal. Install the Playwright Chromium browser with npx playwright install chromium. Use npm run e2e. Set TEST_OCR=1 with Tesseract installed to include the label test. CHROMIUM_PATH can point to an installed binary. The tests create local records and consume local stock. The bundled scripts/validate.sh is a Linux helper for running commands alongside an isolated app and database.

The development tests cover both screen sizes, registration, login persistence, local deletion, search, OCR, role dashboards, reservations, cancellation, stock checks, collection, reviews, concurrent confirmations, expiry, approval, sourcing, appointments and compatibility moderation. Hosted provider flows, live hardware cameras, external notifications, payment processing and cross-device offline installs still require separate acceptance testing.

For Vercel, only after approval, import a private source repository without .local or .env.local, choose Next.js and Node 24, configure the cloud environment variables in the deployment settings and use npm run build. Start with deployment protection and an explicitly approved Auth redirect. Verify the directory and empty stock state and test all roles with consented users. The filesystem-based demo is not suitable for Vercel. Production OCR requires an external service or a supported runtime. Confirm the hosting body-size limit before accepting uploads. No public deployment was performed.

## Directory verification

The directory migration adds a read-only public reference table with RLS. To recheck the voice UI, start npm run udaipur, install Chromium via Playwright and run node scripts/voice-check.mjs in another terminal from the project folder. The test uses simulated microphone input and speech output alongside real directory data, checking the original January 2027 fixture counts. Update the expected numbers when adding suppliers.
