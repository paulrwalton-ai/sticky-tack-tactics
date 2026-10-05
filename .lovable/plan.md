# Coach Assistant (game board)

An optional helper only coaches, team managers and club admins can see. Parents never see it.

## What you'll get
- **On/off switch** on the game board header ("Assistant"). When it's on, a small assistant panel docks at the bottom of the board.
- **Settings button** (gear) beside the switch opens a panel where each feature can be turned on or off:
  1. Scoring snapshots
  2. Voice notes
  3. Rotation timers
  4. Bench reminders
  5. Spoken alerts (read reminders aloud) and/or on-screen alerts
- **Scoring snapshots**: every time a goal or behind is scored, by us or the opposition, the assistant saves who was where on the field and who was on the bench, plus the quarter and game time. A "Scoring" tab shows them as a timeline.
- **"Which setup works better?"**: the coach taps "Analyse" or asks out loud ("Which lineup scored faster?"). The assistant compares how quickly points came for and against under each field setup between rotations. It answers in plain words, e.g. "With Sam at CHF, you scored every 3:10. Without him, every 6:40." It also suggests which changes helped. It only answers when asked.
- **Voice notes**: the coach holds a mic button and talks. The note is written out as text and stamped with the quarter and game time. It's saved for after-game review on the match summary page, and the coach can also type notes.
- **Rotation timers**: the coach writes or speaks instructions like "Rotate the wings every 6 minutes" or "Swap Jack and Tom at half time of each quarter". The assistant turns these into timers the coach can check and edit. When a timer comes due, the coach gets an on-screen alert and, if spoken alerts are on, a voice alert ("Time to rotate the wings"). Each alert has Done and Snooze 1 min buttons.
- **Bench reminders**: set a limit (e.g. 4 minutes). Any player on the bench longer than that triggers a reminder: "Liam has been on the bench 4:30."
- Settings are saved for each team, so they carry over to the next game.

## How it behaves
- Timers follow the game clock: they pause when the quarter is paused and reset each quarter if set that way.
- Snapshots and notes are private to team staff.

## Technical details
- New tables (GRANTs + RLS limited to `can_manage_team`):
  - `coach_assistant_settings` (team_id unique, enabled, feature flags, bench_limit_seconds, audio_alerts, instructions_text, rules jsonb)
  - `score_snapshots` (match_id, side us/opp, kind goal/behind, quarter, game_clock_seconds, field jsonb of player_id→position, bench uuid[])
  - `coach_notes` (match_id, quarter, game_clock_seconds, text, source voice/typed, created_by)
- Snapshot is written client-side inside the board's existing score handlers (`adjScore` and the goal/behind stat path) when the assistant is on and the score went up.
- Server functions (staff-only, using requireSupabaseAuth plus a `can_manage_team` check):
  - `transcribeNote`: Lovable AI speech-to-text, model `openai/gpt-transcribe`.
  - `parseRotationInstructions`: turns written or spoken instructions into structured rules `{label, every_seconds | at_quarter_seconds, players/positions, reset_each_quarter}` using `openai/gpt-6-astra` through Responses, streamed, with structured output.
  - `analyseScoring`: works out field setups between rotations and scoring rate for and against for each player/position on the server, then has the model write a short answer to the coach's question.
- Alerts: a client ticker on the board's game clock checks the rules and how long each player has been on the bench (`match_players.on_field_since` / rotations). Spoken alerts use the browser's built-in voice (no AI cost).
- UI: `coach-assistant/` components (toggle, settings sheet, docked panel with tabs Alerts / Scoring / Notes). The notes list is added to `matches.$matchId.summary.tsx` for staff.
