# Film-and-tag: upload match video, tag stats on the timeline, club review

## What you'll get
- **Upload a recording** for any match (from the match board or summary). Works with phone recordings; upload shows progress and can be resumed if it drops.
- **Tag page** (`/matches/:id/video`): video player with the same stat buttons as the stats portal (kick, handball, mark, tackle, goal, behind) plus a player picker. Tapping a stat stamps it at the current video time.
- **Timeline**: markers under the video for every tag; click a marker to jump to that moment. Filter by player or stat.
- **Sync with the match board**: video tags are saved as normal match stats, so they show up on the board, summary, player pages and PDFs. Stats already recorded live appear on the timeline once the video is lined up with the game clock (set "quarter start" points on the video, one tap per quarter).
- **Club review**: coaches, team managers and club admins see a "Video review" list of uploads for their teams, can edit a tag (change player, stat, or time), delete it, or add missing ones. Each tag shows who added it and whether it came from live, video, or a parent.
- **Access**: staff upload, tag and edit. Parents can watch and tag only their linked players (same rules as today) and cannot edit others' tags. Videos are private; only people with team access can play them.

## Limits
- Max file size 2 GB per upload; MP4/MOV.
- Paid accounts and clubs only (free tier stays local-only).

## Technical details
- Storage: private `match-videos` bucket, path `{team_id}/{match_id}/{uuid}`; policies use `can_access_team` for read and `can_manage_team` for write. Playback via signed URLs. Raise project upload limit to 2GB; resumable (TUS) uploads.
- New table `match_videos` (match_id, storage_path, duration, uploaded_by, status, quarter_offsets jsonb of video seconds per quarter start). GRANTs + RLS via `can_access_team`/`can_manage_team`.
- `stat_events` additions (nullable, non-breaking): `video_id`, `video_seconds`, `created_by` (default auth.uid()), `updated_at`, `edited_by`; extend `source` to include `video`. Add UPDATE/DELETE policies for staff (`can_manage_team`) and parents on their own rows for linked players. Existing parent and limited-club triggers continue to apply; add an UPDATE trigger enforcing the same rules.
- Mapping: video_seconds <-> (quarter, game_clock_seconds) using quarter_offsets, so live stats render on the timeline and video tags fill quarter/clock for the board.
- Realtime subscription on `stat_events` for the match so board and video page update each other live.
- New routes: `matches.$matchId.video.tsx` (player + tagger + timeline + edit drawer), `clubs.$clubId` gets a "Video review" tab listing uploads. Links added on match board and summary.
