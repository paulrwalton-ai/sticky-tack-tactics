## Problem (verified)

The "My Players" page asks the backend for each linked player's details in one nested query. That only works when the database has a declared relationship between the parent-link records and the player records.

I checked the database: the `player_parents` table has a primary key and a uniqueness rule, but **no foreign key to `players`**. So the API rejects the nested read with "Could not find a relationship between 'player_parents' and 'players'".

I also checked existing data: 1 parent link exists, 0 orphaned rows — so adding the constraint is safe.

## Fix

**Migration (one step)**
- Add a foreign key `player_parents.player_id → players.id` with `ON DELETE CASCADE`, so parent links disappear automatically when a player is deleted.
- Add an index on `player_parents.player_id` for lookup performance.

No application code changes are needed — the existing query on My Players (and the club "People" directory, which reads the same links) starts working once the relationship exists.

## Verification

After the migration, sign in as the parent account and open My Players: the linked player card should render with name, jumper number, and team.
