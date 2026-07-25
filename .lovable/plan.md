## What changes

Today the app sells three recurring subscriptions (Starter free, Pro $9/mo, Club $29/mo) with limits enforced in the database. The new model is **one-off purchases**: match credits and season passes. That is a different billing shape, so the catalogue, the entitlement checks and the billing page all get rebuilt.

---

## The three plans

### Free — local only, no account data stored
- Register up to **2 players** (name + number), stored in the browser only.
- **No field layout / no game board.** Each player gets a page with a **position dropdown** and a row of **stat buttons** (kick, handball, mark, tackle, goal, behind, possession).
- **Start / stop buttons per quarter**, with a running clock.
- With 2 players registered and both playing: a toggle for **split screen** (both side by side) or **swipe** between player pages once the match starts.
- Nothing is written to the database. On match end, **export a PDF**. Closing the tab loses the data — with a clear warning before that can happen.

### Pro — one team
- **$15 per match**, or **$200 for a season pass**.
- 1 team, up to **40 players**.
- Full game planning board for coaches.
- Team managers: quarter start/stop, game day info, team and opponent scoring.
- **Invite players/parents.** Invitees use the free-style stat entry, but their entries link to the team's statistics.
- Managers can **edit** any statistic; edits are not visible in the parent/player view.
- Statistics saved for the season.

### Club — many teams
- Club admin assigns coaches to teams; coaches get the game board and position assignment for their teams. Team managers get Pro-level access to their own team.
- Team-count tiers:
  - **2-5 teams** — $30 per match or $400 season pass
  - **6-10 teams** — $45 per match or $700 season pass
  - **11-20 teams** — **season pass only, $1000** (no per-match option)
  - **More than 20 teams** — **"Contact us"** button (email enquiry, no checkout)
- Statistics saved for the season, plus **scoring analysis broken down by team formation** — how the score moved across each lineup change.
- **Planned rotations**: coaches queue position changes in advance and set timers so the board prompts them at the right moment.

---

## Season passes

- At purchase, the buyer **chooses a season start date**. The checkout screen explains: *"Your season pass covers 20 matches from this date. Start it early to include preseason — any matches beyond 20 (such as finals) can be bought at the per-match rate."*
- The pass tracks **matches used out of 20**. The billing page shows the remaining count.
- When the 20 are used up, the team can **buy extra matches at the per-match rate** for their tier. This applies to Club tiers too, including 11-20 teams — the season pass is the only way *in* at that tier, but top-up matches are still available once it's active.
- **Pro** can likewise buy additional match credits at $15 any time, whether or not they hold a season pass.
- Passes do not auto-renew. Near the end of a pass (low match count or approaching a year from the start date) the app prompts to renew.

---

## Sequencing

Three phases, each testable on its own.

**Phase 1 — Free experience.** New local-only match tracker: 2 players, position dropdown, stat buttons, quarter timer, split/swipe, PDF export. No billing, no database. Testable immediately.

**Phase 2 — Billing rebuild.** Replace subscription products with match-credit and season-pass products, add the season start-date step, rewrite purchase handling to grant credits/passes, and rebuild the pricing and billing pages around the new tiers (including the "Contact us" path for 20+ teams).

**Phase 3 — Pro & Club features.** 40-player teams, invite flow for players/parents with linked-but-editable stats, coach assignment, 20-team club support, formation-based scoring analysis, and planned rotations with timers.

---

## Technical notes

- **Free tier** becomes a standalone route holding all state in memory plus `localStorage`, reusing the existing PDF export helper. No account required.
- **Entitlements** move from `subscriptions` (recurring rows) to two new tables: match credits (balance per owner, decremented when a match starts) and season passes (owner, tier, start date, 20-match allowance, matches used). The existing `current_tier` function and the cap-enforcing database triggers are rewritten against these.
- **Starting a match** checks in order: active season pass with matches remaining → match credit balance → otherwise prompt to purchase.
- **Payments**: new one-time products for each price point (Pro match / Pro season / Club tier match / Club tier season). The season start date rides along with the purchase so the pass can be dated correctly. The existing plan-switching and customer-portal logic is subscription-specific and gets retired.
- **Stat attribution**: `stat_events` already carries a `source` column separating parent from club entries — the Pro invite flow builds on that, adding a manager-edit path hidden from the parent view.
- **Formation analysis** derives from existing rotation records joined against score events, so no new capture is needed during a match — only the analysis view.
- Any existing subscribers need a migration path onto the new model; I'd confirm how to handle them before Phase 2 ships.

---

## Open item

- The "Contact us" enquiry for 20+ teams — which email address should it go to?
