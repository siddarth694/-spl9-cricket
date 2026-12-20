# Phase 7.11 foundation (staged)
- Central season catalog, season context and season-specific references, local storage, tournament defaults, match IDs and branding.
- Existing season9 paths and player/team IDs preserved. No CSS or scoring engine changes.
- Backup and transaction season checks, and scoring write checks.
- Pure carry-forward helper retains player IDs and resets auction status/transactions. No database mutation.
- Season selector only appears after a second season is explicitly configured. Current catalog intentionally contains only Season 9. Archived UI is read-only via auth context; server enforcement is not implemented here.
- Historical imports, permanent identity registry, active season administration and migration execution remain pending. Existing team IDs are season-local; do not infer historical franchise identity from numeric ID alone.
