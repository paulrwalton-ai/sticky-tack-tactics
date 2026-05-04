# Aussie Rules Team Manager

A mobile-friendly app to manage your Australian football team during games — roster, on-ground positioning, rotations, stats and quarter timers. Everything syncs to your account so you can use it across devices and review past matches.

## Core sections

**1. Account & sign-in**

- Email/password and Google sign-in
- Each coach has their own private team(s) and match history
- Administratir can assign roles, for coaches and team managers. Coaches can access the field setup and rotation, as well as all the access a team manager has.  Team manager can assign players, jumper numbers and add statistics, and Start and stop the timer.

**2. Team roster**

- Add / edit / remove players (name + jumper number)
- Jumper numbers must be unique per team
- Quick search/sort by number or name

**3. Match setup**

- Start a new match: opponent name, date, venue (optional)
- Choose how many players on the field (default 18) and how many on the bench (default 4)
- Pick which players from the roster are available for this match
- Quarter length (default 20 min) — used by the timer

**4. The ground (drag & drop)**

- Top-down graphic of an AFL oval with the standard 18 position template (Full Back, Back Pocket x2, Half Back x3, Centre, Wings x2, Half Forward x3, Forward Pocket x2, Full Forward, Ruck, Ruck Rover, Rover)
- Position spots are labelled and shown as the default layout, but players can also be dragged to any spot on the oval (free drag) — your coaching note overrides
- Bench shown below the ground
- Drag a player from bench → ground spot, ground → bench, or swap two players by dropping one onto the other
- Player chip shows jumper number + short name + a small live "time on" counter
- Tap a player chip to open their detail sheet (stats + timer info)

**5. Rotations**

- Any drag automatically logs a rotation event with timestamp + quarter + game clock
- "Interchange" quick action: select an on-field player and a bench player, tap swap
- Rotation history viewable per match

**6. Quarter timer**

- Big Start / Pause / Resume / End Quarter controls at the top
- Shows current quarter (Q1–Q4), elapsed time, and remaining time
- Auto-tracks each player's time-on-field: when the quarter clock is running, anyone currently on the ground accrues time; bench players don't
- Pausing the quarter pauses everyone's timer
- End Quarter locks the time and advances to the next quarter

**7. Live stats**

- Per-player counters with quick + / − buttons for: kicks, handballs, marks, possessions (auto = kicks + handballs, but editable), tackles, behinds, goals
- Stat entry is one tap from the player detail sheet, or from a "Stat entry" mode where you tap a player chip then tap a stat
- Team totals and a leaderboard view

**8. Match summary & history**

- After the match: final score, per-player stat line, time on ground, rotation count
- Saved matches list with filters by date/opponent
- Per-player career view across saved matches (totals + averages)

## Screens

1. Sign in / sign up
2. Teams list → Team detail (roster management)
3. Matches list (in-progress + past)
4. Match setup wizard
5. **Live match screen** (primary) — quarter timer up top, ground in the middle, bench below, stat entry drawer
6. Player detail sheet (stats + time-on-ground for current match)
7. Match summary

## Design

Clean, sport-utility look optimised for one-handed phone use on the sideline. High-contrast chips, large tap targets, green oval with white boundary and centre square. Works on phone, tablet and desktop.

## Technical notes (for reference)

- Lovable Cloud for auth + database (tables: `teams`, `players`, `matches`, `match_players`, `position_assignments`, `rotations`, `stat_events`)
- Row-Level Security so each coach only sees their own data
- Drag and drop via `@dnd-kit` (touch-friendly)
- Quarter timer based on stored `quarter_started_at` + accumulated elapsed, so timing survives reloads
- Player time-on-ground derived from rotation events + current quarter clock
- TanStack Start routes; live match state in a route loader + client state for the running clock

## Out of scope (v1)

- Multiple coaches sharing one team
- Heatmaps / shot charts
- Video or photo attachments
- Live spectator view