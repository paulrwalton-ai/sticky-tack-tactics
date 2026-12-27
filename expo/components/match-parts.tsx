import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import type { ListMatchesOutput } from "@/lib/api.gen";
import { matchDay, matchPhase, opponentName, phaseLabel, points, scoreline } from "@/lib/footy";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

export type Match = ListMatchesOutput["matches"][number];

function BoardRow({ name, goals, behinds, leading }: { name: string; goals: number; behinds: number; leading: boolean }) {
  return (
    <View className="flex-row items-center gap-item">
      <Text numberOfLines={1} className={`flex-1 text-[17px] font-semibold ${leading ? "text-board-foreground" : "text-board-muted"}`}>
        {name}
      </Text>
      <Text className="text-[17px] text-board-muted" style={{ fontVariant: ["tabular-nums"] }}>
        {scoreline(goals, behinds)}
      </Text>
      <Text
        className="min-w-[64px] text-right text-[40px] font-extrabold leading-[48px] text-board-foreground"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {points(goals, behinds)}
      </Text>
    </View>
  );
}

/** The oval's scoreboard: both sides, goals.behinds and the total. The one navy surface in the app. */
export function Scoreboard({ match, onPress }: { match: Match; onPress?: () => void }) {
  const live = matchPhase(match.status) === "live";
  const us = points(match.teamGoals, match.teamBehinds);
  const them = points(match.oppGoals, match.oppBehinds);
  const board = (
    <View className="gap-item rounded-hero bg-board p-margin dark:border-hairline dark:border-border">
      <View className="flex-row items-center gap-stack">
        {live ? <View className="h-[8px] w-[8px] rounded-full bg-destructive" /> : null}
        <Text className="flex-1 text-[13px] font-semibold uppercase text-board-muted">
          {phaseLabel(match.status, match.currentQuarter)}
        </Text>
        <Text className="text-[13px] text-board-muted">{matchDay(match.playedAt)}</Text>
      </View>
      <BoardRow name={match.teamName} goals={match.teamGoals} behinds={match.teamBehinds} leading={us >= them} />
      <View className="h-hairline bg-board-muted/30" />
      <BoardRow name={opponentName(match.opponent)} goals={match.oppGoals} behinds={match.oppBehinds} leading={them >= us} />
      {match.venue?.trim() ? <Text className="text-[13px] text-board-muted">{match.venue.trim()}</Text> : null}
    </View>
  );
  if (!onPress) return board;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${match.teamName} ${us}, ${opponentName(match.opponent)} ${them}. ${phaseLabel(match.status, match.currentQuarter)}. Open match`}
      onPress={onPress}
      className="active:opacity-80"
    >
      {board}
    </Pressable>
  );
}

/** One fixture in the list: the day, who played, and the totals. */
export function MatchRow({ match, onPress }: { match: Match; onPress: () => void }) {
  const colors = useThemeColors();
  const upcoming = matchPhase(match.status) === "upcoming";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[64px] flex-row items-center gap-item py-item active:opacity-60"
    >
      <View className="flex-1 gap-inline">
        <Text numberOfLines={1} className="text-[17px] font-semibold">
          {match.teamName} v {opponentName(match.opponent)}
        </Text>
        <Text variant="caption" className="text-[13px]">
          {matchDay(match.playedAt)} · {phaseLabel(match.status, match.currentQuarter)}
        </Text>
      </View>
      {upcoming ? null : (
        <Text className="text-[17px] font-semibold" style={{ fontVariant: ["tabular-nums"] }}>
          {points(match.teamGoals, match.teamBehinds)}–{points(match.oppGoals, match.oppBehinds)}
        </Text>
      )}
      <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />
    </Pressable>
  );
}

/** A player's jumper number, as it is painted on the back. */
export function Jumper({ number, quiet = false }: { number: number; quiet?: boolean }) {
  return (
    <View className={`h-[44px] w-[44px] items-center justify-center rounded-control ${quiet ? "bg-muted" : "bg-board"}`}>
      <Text
        className={`text-[17px] font-bold ${quiet ? "text-muted-foreground" : "text-board-foreground"}`}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {number}
      </Text>
    </View>
  );
}

export function Separator() {
  return <View className="h-hairline bg-border" />;
}
