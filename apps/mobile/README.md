# Zimba mobile

Run `pnpm install` and `pnpm mobile` from the workspace root. Use Expo Go for SDK 58 or a native build. The release client connects to https://app.zimba.digital. For local development, run `pnpm web`, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env.local` to a reachable HTTPS origin for that web app, then restart Metro. The server needs its usual database and Better Auth configuration. Never put database URLs or credentials in the app.

## Screens

| Screen | Available | Later |
| --- | --- | --- |
| Sign in | Email and password, verification guidance and web password recovery | Google and magic links |
| Workspaces | Memberships, temporary grants, refresh, sign out | Onboarding |
| Home | Budget per currency, active projects, outstanding receipts and recent expenses | Reports and analytics |
| Projects | Search name or location, filter status, inspect budget and expenses | Edit, allocations, tasks and files |
| Expenses | Filter receipts and inspect supplier, project and payments | Capture, approve and pay |
| Suppliers | Search name or category, inspect amounts and receipts | Add and edit |
| Team | Search names and roles | Invitations and permissions |

Tap the workspace name on any tab to switch workspace or sign out. Refresh loads a fresh snapshot. The same check runs on foregrounding. A failed request clears the visible workspace. No sample data or offline financial records are stored.

## Architecture

Expo Router routes live in `app/`, native views in `components/`, and session and workspace code in `core/`. The app uses the signed session header from Better Auth and stores it in Expo SecureStore. `GET /api/mobile/workspaces` lists accessible workspaces. The same route with `?slug=...` resolves active membership or a staff grant on the server, then calls the mobile read use case. Only the API contract exported through `@workspace/api/schemas` enters the client.

Run `pnpm --filter mobile test`, `pnpm --filter mobile typecheck` and `pnpm check:boundaries`. Web integration tests are in `apps/web/tests/app/api/mobile`. The receipt grouping test is in `packages/api/tests/mobile`.

See [first release](RELEASE.md) for store setup.
