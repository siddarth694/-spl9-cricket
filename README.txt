SPL issue #43 — asset retention and public live-match recovery
Extract into project root. This replaces package.json and index.html from the supplied source and latest recovery patch. If you have edited either locally, merge instead.
Run npm run deploy with the existing production environment variables. predeploy builds in github mode. --add retains old published assets; it cannot restore assets already deleted. Old assets accumulate; periodically review repository size and prune only after a safe transition window.
Automatic reload is limited to live spectator routes, once per two minutes per tab, online only. No cache or scoring data is deleted. Existing retry fallback remains. Production service worker not present in inspected source; no worker changes.
Test normal and incognito first navigation, then keep a spectator tab open across another deployment and navigate to a previously unopened match. Check Network for 404s. Verify scoring route never auto reloads.
