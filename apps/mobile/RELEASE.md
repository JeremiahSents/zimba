# Zimba 1.0.0 release checklist

[Expo project](https://expo.dev/accounts/sentszeus/projects/zimba) · [Credentials](https://expo.dev/accounts/sentszeus/projects/zimba/credentials) · [Builds](https://expo.dev/accounts/sentszeus/projects/zimba/builds) · [Submissions](https://expo.dev/accounts/sentszeus/projects/zimba/submissions)

Both platforms use `com.sentsafrica.zimba`. Expo resolves the GitHub app from `/apps/mobile`. GitHub builds require the mobile files on the selected branch. Run EAS commands from `apps/mobile`. Production uses remote build numbers and automatic increments.

## Before review

- Deploy the web auth and API changes together. An anonymous GET to https://app.zimba.digital/api/mobile/workspaces should return HTTP 401. Verify an approved member can sign in and that a revoked session cannot reopen a workspace.
- Use a dedicated verified reviewer account in an isolated workspace with representative projects, suppliers, receipts, payments and members. Put login details in each store's private review fields only.
- On a device, test password recovery, a cold launch, workspace switching, temporary access expiry, airplane mode, sign-out and relaunch. Compare totals and payment history to the web workspace.
- Review the [privacy policy](https://zimba.digital/privacy), support address, retention and account removal process. Confirm the policy describes email sign-in, device session storage and workspace data. Complete the Apple privacy and Google Data safety forms using actual backend and SDK behavior.
- Review the current web-derived app icon on both platforms. Capture screenshots from a build with fictional customer data. Prepare the Play feature graphic, age rating, target audience, content rights and export compliance answers.

## Android

The Android upload keystore is stored in Expo as **Zimba Android Upload**. Preserve it for updates. Use `eas build -p android --profile preview` for an installable APK and `eas build -p android --profile production` for the signed AAB.

Create the app in [Play Console](https://play.google.com/console/). Upload the AAB to internal testing manually or configure a Google Play service account for [Expo Submit](https://docs.expo.dev/submit/android/). The production submission profile targets an internal draft. Check testing eligibility in Play Console before requesting public rollout.

## iOS

Confirm the correct Apple Developer team and register the bundle ID. In [App Store Connect](https://appstoreconnect.apple.com/), create the Zimba app record. Use `eas build -p ios --profile production` with that team to select or generate a distribution certificate and an App Store provisioning profile. Verify ownership and expiry before reusing a saved certificate. The simulator profile is only for simulator testing.

Follow [Expo's iOS submission guide](https://docs.expo.dev/submit/ios/) to upload the selected build to TestFlight. Review the processed build, attach screenshots and reviewer credentials, then submit for App Review separately.

## Store copy draft

**Name** Zimba

**Subtitle** Construction budgets & costs

**Short description** Check construction budgets, expenses and supplier payments on site.

**Description**

Open your Zimba workspace to see how much of each construction budget remains. Find a project by name or location, review its expenses and follow a receipt through to the supplier and recorded payments.

Search your team by name or role and switch between workspaces you already have access to. This version provides read-only access. A verified Zimba account with an email password and an active workspace are required.

**Review notes**

Sign in with the supplied review account, select the review workspace and open Projects. Select a project, open an expense and tap its supplier. Tap the workspace name on a main tab to switch workspaces or sign out.
