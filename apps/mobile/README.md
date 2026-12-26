# Zimba mobile

Run `pnpm install` and `pnpm mobile` from the workspace root. Use Expo Go for SDK 58 or a native build. The release client connects to https://app.zimba.digital. For local development, run `pnpm web`, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env.local` to a reachable HTTPS origin for that web app, then restart Metro. The server needs its usual database and Better Auth configuration. Never put database URLs or credentials in the app.

## Screens

| Screen | Available | Later |
| --- | --- | --- |
| Sign in | Email and password, verification guidance and web password recovery | Google and magic links |
| Request access | Contact and company details, review, submission confirmation | Live approval tracking |
| Workspaces | Memberships, temporary grants, remembered selection, refresh, sign out | Native invite acceptance |
| Home | Monthly spending per currency, project selector, pay runs and late bills needing attention, recent receipts, menu with every section | Analytics |
| Projects | Search, filters, create and edit projects, add budget lines, inspect spending and receipts | Tasks and files |
| Expenses | All, unpaid, by-day and supplier views; capture receipts, repeat items, record payments and share PDFs | Approval workflow |
| Suppliers | Search, create, edit, assign budget lines and review balances, from Expenses | Supplier statements |
| Payroll | Crew, crew days, weekly and monthly pay runs that are due, missed or paid, monthly salaries without logged days, advances, payslip and group PDFs, wages against budget | Sending payslips to workers |
| Documents | Receipts, vouchers and payroll sheets as PDFs; project reports for any period with payroll and payslips | Saved report settings |
| Members | Roles, pending invitations and inviting people, from Profile | Changing roles |

Use Profile to switch workspace or sign out. On launch, the app shows the last data saved for the open workspace while it loads the current data. Returning to the app reloads data older than 45 seconds. If that background load fails for lack of a connection, the saved data stays on screen; if access has ended, the app leaves the workspace. The saved copy of workspace and payroll data is an unencrypted file in the app's private cache folder. Signing out, deleting the account or an ended session removes it.

Access requests use `POST /api/mobile/applications` on the web app. Deploy that route before distributing the mobile client. A successful submission shows the review steps. Approval instructions arrive by email.

Expense and supplier changes use `POST /api/mobile/expenses?slug=...`. Receipt photos use UploadThing and must be JPEG or PNG up to 4 MB. Payments record money already sent. Review the individual balances in Pay all before confirming. Owners, site managers and accountants can enter expenses. Deploy the updated workspace and expense routes with migration 0023 before releasing the app. Rebuild native clients to include the camera and sharing modules.

## Architecture

Expo Router routes live in `app/`, native views in `components/`, and session and workspace code in `core/`. The app uses the signed session header from Better Auth and stores it in Expo SecureStore. `GET /api/mobile/workspaces` lists accessible workspaces. The same route with `?slug=...` resolves active membership or a staff grant on the server, then calls the mobile read use case. Only the API contract exported through `@workspace/api/schemas` enters the client.

Run `pnpm --filter mobile test`, `pnpm --filter mobile typecheck` and `pnpm check:boundaries`. Web integration tests are in `apps/web/tests/app/api/mobile`. The receipt grouping test is in `packages/api/tests/mobile`.

See [first release](RELEASE.md) for store setup.
