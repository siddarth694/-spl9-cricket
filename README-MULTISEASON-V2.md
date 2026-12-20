# SPL Cricket — Multi-season lifecycle update V2

This is a merge-only patch for the previous SPL-Cricket-Multiseason-Update.zip. It is not a complete replacement project. No real Firebase data or deployed rules have been modified in preparing it.

## What changed
- Admin can create the next sequential season (one pending season at a time).
- The first operation registers the existing legacy SPL 9 as active, if necessary; it does not rewrite the SPL 9 auction, tournament, scorecards or matches.
- Create produces a **draft**, Initialize copies the active season's registration fields (ID, name, category) and makes all players Available, with no teams or transactions. Existing tournament rules/settings are copied as a starting configuration; matches, scores, points and season performance records are not copied.
- Activated seasons are writable. Initialized upcoming seasons can be previewed, read-only. Activation uses an atomic registry transaction to archive the preceding season and move the single active pointer. It checks for unfinished fixtures first.
- Archived records are preserved and protected by rules. The season selector omits uninitialized drafts and reloads the page to rebuild Firestore references; a selected season is retained across navigation and refresh within the same tab.
- New active seasons begin with zero teams. Settings now has an Add team control (up to 20; default initial budget 3000, editable). Save Settings to Firebase publishes new teams. An unsaved team can be removed. SPL 9 retains its original four-team settings interface.

## Install safely (Windows CMD)
1. Stop your Vite server with Ctrl+C. Close other scoring/admin sessions. Make a backup of your local project and ensure you have a current cloud database backup/export before any later cloud deployment. Keep the existing project folder.
2. Extract the zip into the project root, e.g. `C:\Users\user\Desktop\spl\spl9-cricket`. Merge the src and firebase-security-tests folders; replace only the files included in this patch.
3. From the project root, run:
   `npm run build`
   `node testSeasonFoundation.js`
   `node testSeasonCatalog.js`
   `node testSeasonLifecycle.js`
   `node runRegression.cjs`
   No dependency changes should be required for the existing project.
4. **Do not deploy rules or create an actual season in cloud Firebase yet.** Follow the local emulator verification below.

## Firestore rules test (local demo only)
Use Java 21 and Firebase CLI 14.27.0 (tested; recent CLI versions require a newer Java). Inside the existing firebase-security-tests folder, run npm ci if node_modules is missing, then run:

```cmd
npx --yes firebase-tools@14.27.0 emulators:exec --project demo-spl-cricket --only firestore "node testRules.cjs"
```

The test deliberately clears ONLY the local demo Firestore emulator. Do not have an important emulator dataset running on port 8080. The test is hardcoded to the demo ID and localhost. Expect 48 passing security assertions plus data equality checks.

## Actual service test (local demo only)
After the rules test stops, run from firebase-security-tests on a fresh local emulator:

```cmd
npx --yes firebase-tools@14.27.0 emulators:exec --project demo-spl-cricket --only firestore,auth "node seedDemo.cjs && node ../testSeasonService.js"
```

Expect: actual Firebase SDK service integration passed. This verifies concurrent creation, initialization, player identities, no old-data changes, unfinished-fixture blocking, atomic activation, archived-write denial and new-team creation.

## Browser testing without touching the existing cloud database
Start fresh emulators in one CMD window inside firebase-security-tests:

```cmd
npx --yes firebase-tools@14.27.0 emulators:start --project demo-spl-cricket --only firestore,auth
```

Leave the emulator running. In a second CMD window from firebase-security-tests:

```cmd
node seedDemo.cjs
cd ..
set VITE_SPL_EMULATOR=true
npm run dev
```

Open the URL Vite prints. The Seasons page must show **Local emulator · demo data only**. The test login is admin@spl-demo.test / DemoOnly123! (disposable local emulator credentials, not a real cloud account).

1. Sign in as demo admin and open Seasons.
2. Create SPL 10; SPL 9 stays Active and SPL 10 is Draft.
3. Initialize SPL 10; it becomes Upcoming. Open it using the card or navbar selector and check Players, Teams, Matches, History. Players retain IDs and all are Available; no teams or previous matches/transactions.
4. Switch back to SPL 9 and verify the original demo team/player/auction records remain.
5. Return to Seasons and Activate SPL 10 after confirming previous fixtures are finished. SPL 9 becomes Archived.
6. In SPL 10, open Settings, select Add team, set name/budget/color, and save. Add as many teams as required (up to 20).
7. Switch to SPL 9 using the navbar; archived data remains viewable and edits are rejected.
8. Refresh in each season and test on mobile layout.

To return to the regular development server, stop Vite and run `set VITE_SPL_EMULATOR=` before restarting it. The emulator connection is dev-only; normal builds continue using the existing Firebase config.

## Later cloud release — separate approval/checkpoint
The local rules file is a candidate for release. It is not confirmed to match any additional rules that may exist in your deployed Firebase project. Review the deployed rules vs this file first, back up/export cloud data, verify the selected project, and retest the application on a disposable Firebase environment. Do not run a deploy command or activate the real SPL 10 during this checkpoint. Activation does not have a server-side lock across all match queries; the unfinished-fixture query is a UI/service preflight, so stop other admin/scoring sessions and finish fixtures before activating. The old registry is supported if SPL 9 is the only active registered season; already-provisioned later seasons without the control document need a separate trusted migration. Unified career statistics across seasons are not implemented in this patch; stable player IDs are preserved for that later work. No automatic deletion or reactivation of archived seasons is supported.

## Automated verification evidence
See TEST-RESULTS-MULTISEASON-V2.md. All the listed tests passed in the preparation environment, including the headless desktop browser smoke test. The optional testSeasonUI.cjs script is included for reproducibility and requires Playwright plus Chromium; using the manual browser checklist avoids installing additional browser tooling on your laptop.
