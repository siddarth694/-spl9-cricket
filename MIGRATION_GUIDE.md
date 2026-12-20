# Installation and migration safety
1. Stop Vite. Back up current src to a new folder. Extract ZIP into a separate folder or merge src into existing development project only. Never replace production.
2. Run npm run build, node testSeasonFoundation.js, node runRegression.cjs, then npm run dev. Verify Season 9 auction, matches, scoring and responsive UI.
3. No migration is necessary for Season 9: existing document paths are unchanged. Do not create Season 10 yet.
4. Before enabling a future season: export and verify all existing documents; obtain actual Firestore rules and test them in emulator; implement permanent player/team registry and explicit identity mapping; provision new auction/tournament docs with matching season numbers, version and schema; verify cross-season read/write restrictions and historical immutability; then enable catalog entry and selector. No automatic migration is included. Client checks are not security rules.
5. Source archive does not contain Firestore rules. Never use broad allow-write rules to make this work. Existing deployment scripts still refer to prior project; do not run npm run deploy.
