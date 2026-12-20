# SPL Phase 22 deployment readiness

Status: conditional / NOT approved for production deployment.

Previously reported passing on the user's laptop: application regression and build, 89 security assertions, Phase 22.5 browser suite (10 checks), 1,000 local HTTP requests with one upstream load, Phase 22.7 relay browser suite (10 checks). These are emulator/local results, not production load or billing evidence.

This patch adds a separate browser lifecycle suite using the existing isolated demo-spl-browser225 project, ports 8285/9195/5185. It tests real scoring UI delivery while offline, durable IndexedDB storage, reconnect and reopening the scoring route, explicit recovery, official synchronization and draft cleanup, no-result finalization and reopening with lifecycle audit preservation. Initial openers use the previously verified authenticated service. It does not test offline cold navigation, all result types, or production hosting. The suite has been syntax checked but not executed here.

Run from firebase-security-tests:

    firebase emulators:exec --only auth,firestore --project demo-spl-browser225 --config firebase.phase225.json "cd .. && node testPhase22Lifecycle.mjs"

Inspect Phase22LifecycleReport.json. Any failed check blocks lifecycle sign-off. Run npm run build from the project root after the config changes. Do not deploy.

Remaining release gates: verify production relay configuration, allowlist/season changes, failure behavior and actual quota usage; confirm acceptable spectator freshness (60-second polling plus cache age); validate normal win/tie lifecycle and offline cold reopening if required; verify production build and configuration, rules and backup before authorized deployment. 4,000 visits/day does not bound concurrent visitors or session length. The 24,000 Worker requests/day estimate assumes five-minute visits and excludes overhead. Free-tier capacity is not guaranteed. No production changes or billing authorized.
