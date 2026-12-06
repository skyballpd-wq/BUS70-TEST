## 2026-12-07 — Web 89.19 and Android 101 field recovery

- Based on PR #86 (89.18). Keep the manager stop diagram, crowding indicators, original API URL, native package and signing workflow.
- Show provisional same-direction distances from fresh positions before departure is recorded. Keep voice alerts gated. Never infer observed minutes from planned spacing.
- Preserve an independently measured early trajectory for up to ten minutes pending same-assignment vehicle confirmation. Reject stale, conflicting, return and depot-reentry evidence. Existing completed logs remain unchanged.
- PublicTransitApi.gs isolates position results from downstream comparison errors. Repository publication does not deploy the bound Apps Script project. Verify server version separately. Hardware field confirmation is pending.

