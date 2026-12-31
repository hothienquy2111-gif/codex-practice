# Daily Deal V3.1 — Owner Review

**Local and Draft PR only. Do not merge, deploy, install the migration, or activate a production campaign.**

## Scope

- Home inserts a hidden section after Hero and before BOX Tết. No campaign is seeded. A failed or absent public API does not expose the module.
- The Admin entry uses existing Admin and PIN verification. The separate Edge endpoint checks the actor, profile role, and session-bound PIN before every Admin call. No secret is bundled in the browser. RPC execution is service-role only. No changes to existing policies, PIN, MFA, Sticker, Importer, Catalog Only, BOX, or SEO files.
- Only campaigns, picks, automation, runs, and events in am_deal are written. An activated campaign reserves every covered Vietnamese calendar day (including after a pause or early end), so reactivation cannot rotate an extra set of models into the same day. A row lock and revision protect each edit. Editing a paused discount never re-plans. Change the schedule on drafts only.
- Saving a draft materializes one ID per day and size (32, 43, 50, 55, 65; Admin defaults 100k, 150k, 200k, 250k, 250k VND). Within the eligible pool, prefer never-picked then least recently picked products, with a stable daily tie-break for manual drafts. Previous activated schedules are considered at planning time, not continuously re-run on GET. New products enter future plans or the swap list. A manual override of one slot does not re-roll other days. No slot is silently replaced after that day's activation.
- Ineligible, hidden, sold, used, appliance, invalid-price or non-positive deals are excluded. Missing slots block activation for the first live day; a slot losing eligibility later shows unavailable. The server reads current sale prices, never writes them and never uses reference prices. Admin can pause the whole campaign or individual slots, change a model before the corresponding day starts, preview by date and view plan and action history.
- Public GET returns current picks only; its deadline is capped at the next Vietnam midnight. One response powers the module, regular TV listing price overlays and detail countdown. On expiry restore original price nodes and refresh immediately. Pause, new starts and price changes refresh on visibility and at 30-second intervals. Static metadata, structured data, product files and BOX Tết are unchanged. Cards link directly to mapped product URLs or the existing ID route.
- The sequential 8s wave starts when visible. Each card rises 6px (5px on mobile) and scales 1.015 with a champagne outline and a sweep behind the image. The clock animates only changed digits. Hidden tabs, horizontal gestures and reduced-motion preferences suspend effects. The two original WebP files are unchanged; the footer reuses the wave regions, not a second animation asset.
- Campaign edit fields use Vietnam time (+07:00). SQL evaluates the live window and client countdown is derived from the server clock, never localStorage. Dates displayed in Admin use Asia/Ho_Chi_Minh.

## Automatic operation (default off)

- Smart Rotation V2 ranks distinct normalized model codes across all earlier days, not weeks or months. Never chosen first, then least recent at least seven calendar days ago; when all models appeared within the last six days, use the oldest and record the exception through the selection history. Random ties only. Conflicting sizes for one code are excluded from automatic selection.
- The first successful pool read fixes eligibility for technical retries by ID, model and size. New listings enter the next draw. Missing inventory is terminal for that day; a technical error remains retryable. Pausing or swapping an automatic slot does not erase its original draw. If the scheduler cannot read any catalog snapshot at midnight, its first successful read is the cutoff.
- The existing PIN-protected auto-state response includes current pool coverage, all-time repeats by size and last selection per eligible model. Detailed history in Admin covers 90 Vietnam dates; the rotation algorithm uses all retained history. No report data is included in public offers.

- Admin can explicitly enable Auto Mode once. The same private job immediately fills today if unreserved, then runs daily at 00:00 Vietnam. Switch off hides only automatic campaigns; switching back on reuses the picks, including manual changes, so it cannot roll again. Automatic campaigns have fixed reductions (32: 100,000; 43: 150,000; 50: 200,000; 55/65: 250,000 VND). A previously activated manual campaign reserves its dates. A draft does not.
- The scheduler locks the singleton settings row. A unique run per local date and a second exclusion constraint prevent duplicate campaigns. The database selects from the current public new-TV pool, preferring least recently seen models with random tie-breaking. Browser and public requests cannot schedule runs or set the clock. The end is exclusive, capped at next midnight. The stored mode need not be rewritten at expiry: both the RPC and Admin evaluate the date window.
- All five slots or none on creation. Missing inventory or an SQL error rolls back the attempted campaign and its picks. Attempts and last error are retained on the daily run. A separate recovery job checks at minutes 01, 06, ..., 56 each hour and never backfills expired days. Database outages or errors before the function can persist a log also require review of cron.job_run_details. Only the 60 most recent run summaries appear in Admin.
- The owner can switch a running automatic pick for another eligible model of the same size or pause it; normal manual campaigns still disallow mid-day replacement. The exclusion list uses normalized exact model codes and applies immediately to Daily Deal only. Removing an exclusion restores the existing slot if still eligible. No replacement or new discount is inferred by the client.

## Art assets

| Files | Contents | Bytes |
| --- | --- | ---: |
| `dragon-han-header.webp` | Cầu Rồng, separate Sông Hàn bridge and skyline, segmented fans, quarter-fans, waves, multi-line plaque and blank logo dome | 107,408 |
| `han-fan-footer.webp` | Central radial fan, paired low arches, waves, corner fans and horizontal lines | 42,402 |

Two requests, **149,810 bytes** initial artwork in the active state. Opaque frame assets require no composited alpha; WebP supports alpha for future overlays. The original 2172×724 generated PNG (1,596,116 bytes) is preserved separately. Graphics contain no text or product data. The AM mark comes from the existing transparent white favicon, with real HTML text beside it. No pricing or product content was copied from the Design Master.

## Running checks

- `node --test scripts/v3/*.test.cjs scripts/seo/*.test.mjs`
- `deno test --no-lock --node-modules-dir=none --allow-read --allow-env supabase/tests/daily-deal.test.mjs` (the pre-existing PGlite package; use an isolated local runtime).
- Browser checks use the exact app files, Chrome, the local Edge handler with PGlite, mocked Auth/PIN, and a read-only public catalog snapshot. All prices are examples in the **local** campaign, not approved prices. Test create/edit/preview/delete, scheduling, activate/pause/end, copy, history, countdown/reload/expiry, images, per-model links, slot pause/resume, price restoration, simulated midnight rollover, reduced motion, and breakpoints 1920 / 1440 / 1280 / 820 / 390 / 360. Actual production Auth/Edge and physical-device testing are not part of this Draft PR.

- Automated checks exercise the actual SQL routine on 30 consecutive simulated dates, duplicate invocations, late stock, missing size rollback, SQL failure recovery, manual reservations, actor validation and disabled state. They do not run a pg_cron worker. The separate scheduler installation aborts if pg_cron or a verified UTC cron timezone is missing.

## Deployment and rollback (requires separate owner approval)

- Confirm the selected Supabase project and catalog schema, review the migration and back up as appropriate. Apply the one new migration to an isolated staging project first. Deploy only the `daily-deal-v31` Edge Function using public gateway GET support (`--no-verify-jwt`), with manual Auth, role and PIN checks on POST. Use `DAILY_DEAL_LOCAL_ORIGIN=http://127.0.0.1:<port>` only on local/staging. Install supabase/daily-deal-cron.sql separately under the authorized job owner after checking Supabase Cron is enabled, UTC is verified and the two am-deal-v31 job names are unclaimed or owned by this project. See [Supabase Cron](https://supabase.com/docs/guides/cron/quickstart). Validate both job commands and actual job_run_details on staging. Leave automation off and campaigns empty or draft until owner approval.
- If rollback is approved after a future deployment, turn off Auto Mode, pause/end manual campaigns, and unschedule only am-deal-v31-midnight and am-deal-v31-recovery using cron.unschedule with verified job IDs, revert only the Daily Deal frontend PR, disable the isolated Edge endpoint, and preserve the campaign/audit tables. Do not drop schemas, restore unrelated data or change products. No rollback action is needed now because production was not touched.
