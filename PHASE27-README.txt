Phase 27 PWA patch (initial implementation)
Extract at project root. No new npm packages, Firebase rules or Worker changes.
Use existing Phase 26 production environment flags when building. Test locally first.
Existing production service worker URL is retained. Updates wait for all controlled windows to close; no forced refresh. Existing offline scoring recovery is retained. Offline spectator access is limited to previously confirmed compact scores (up to eight), not full scorecards or all pages. Saved scores are not live. First online visit and completed cache installation required. iOS installation is manual; browser support varies. No native APK or push notifications.
Run node tests/phase27-pwa.mjs and existing regressions, then npm run build:github. Browser/device verification required. Test offline only after service worker is active and a compact score has been saved. Verify admin scoring draft recovery before public deployment.
