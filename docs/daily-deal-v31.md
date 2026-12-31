# Daily Deal V3.1 — Owner Review

**Local and Draft PR only. Do not merge, deploy, install the migration, or activate a production campaign.**

## Scope

- Home inserts a hidden section after Hero and before BOX Tết. No campaign is seeded. A failed or absent public API does not expose the module.
- The Admin entry uses existing Admin and PIN verification. The separate Edge endpoint checks the actor, profile role, and session-bound PIN before every Admin call. No secret is bundled in the browser. RPC execution is service-role only. No changes to existing policies, PIN, MFA, Sticker, Importer, Catalog Only, BOX, or SEO files.
- The Edge fetch and SQL write are scoped to the two Daily Deal tables. Writes use a revision check, row lock, conflict detection via exclusion constraint, and append-only application history. An enabled campaign cannot overlap another enabled campaign. Admin preview uses the same eligibility and pricing as public.
- An offer belongs to a group, not a snapshot of product IDs. The live products query excludes used, appliance, inactive, sold, hidden, arriving, invalid prices and prices which would result in a non-positive deal. New eligible products join automatically. No product price is written. The cheapest eligible model supplies both prices and the image. The group detail dialog lists all eligible models at their calculated prices. The normal detail route still shows the ordinary listing; no checkout or public order action was added.
- Campaign edit fields use Vietnam time (+07:00). SQL evaluates the live window and client countdown is derived from the server clock, never localStorage. Dates displayed in Admin use Asia/Ho_Chi_Minh.

## Art assets

| Files | Contents | Bytes |
| --- | --- | ---: |
| `dragon-han-header.webp` | Cầu Rồng, separate Sông Hàn bridge and skyline, segmented fans, quarter-fans, waves, multi-line plaque and blank logo dome | 107,408 |
| `han-fan-footer.webp` | Central radial fan, paired low arches, waves, corner fans and horizontal lines | 42,402 |

Two requests, **149,810 bytes** initial artwork in the active state. Opaque frame assets require no composited alpha; WebP supports alpha for future overlays. The original 2172×724 generated PNG (1,596,116 bytes) is preserved separately. Graphics contain no text or product data. The AM mark comes from the existing transparent white favicon, with real HTML text beside it. No pricing or product content was copied from the Design Master.

## Running checks

- `node --test scripts/v3/*.test.cjs scripts/seo/*.test.mjs`
- `deno test --no-lock --node-modules-dir=none --allow-read --allow-env supabase/tests/daily-deal.test.mjs` (the pre-existing PGlite package; use an isolated local runtime).
- Browser checks use the exact app files, Chrome, the local Edge handler with PGlite, mocked Auth/PIN, and a read-only public catalog snapshot. All prices are examples in the **local** campaign, not approved prices. Test create/edit/preview/delete, scheduling, activate/pause/end, copy, history, countdown/reload/expiry, images, keyboard-accessible group details, and breakpoints 1920 / 1440 / 1280 / 820 / 390 / 360. Actual production Auth/Edge and physical-device testing are not part of this Draft PR.

## Deployment and rollback (requires separate owner approval)

- Confirm the selected Supabase project and catalog schema, review the migration and back up as appropriate. Apply the one new migration to an isolated staging project first. Deploy only the `daily-deal-v31` Edge Function using public gateway GET support (`--no-verify-jwt`), with manual Auth, role and PIN checks on POST. Use `DAILY_DEAL_LOCAL_ORIGIN=http://127.0.0.1:<port>` only on local/staging. Leave all campaigns empty or draft until owner approval.
- If rollback is approved after a future deployment, pause/end the campaign from Admin first, revert only the Daily Deal frontend PR, disable the isolated Edge endpoint, and preserve the campaign/audit tables. Do not drop schemas, restore unrelated data or change products. No rollback action is needed now because production was not touched.
