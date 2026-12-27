import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";

import { Jumper, Separator } from "@/components/match-parts";
import { ListSkeleton, LoadFailed, NothingYet, ScreenTitle } from "@/components/screen-states";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { listMyPlayers, listTeams } from "@/lib/api.gen";
import { symbolProps } from "@/lib/symbols";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

interface Row {
  id: string;
  title: string;
  detail: string;
  jumper: number | null;
  teamId: string | null;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export default function TeamsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const padding = useTabScreenPadding();
  // An account linked to players by a player code follows those players; everyone else sees their teams.
  const isParent = useAccount().me?.isParent ?? false;

  const load = useCallback(async (): Promise<Row[]> => {
    if (isParent) {
      const { players } = await listMyPlayers();
      return players.map((player) => ({
        id: player.id,
        title: player.name,
        detail: player.teamName ?? "Team",
        jumper: player.jumperNumber,
        teamId: player.teamId,
      }));
    }
    const { teams } = await listTeams();
    return teams.map((team) => ({
      id: team.id,
      title: team.name,
      detail: [team.ageGroup, team.gender, plural(team.playerCount, "player")].filter(Boolean).join(" · "),
      jumper: null,
      teamId: team.id,
    }));
  }, [isParent]);
  const { data, failed, loading, refreshing, refresh, retry } = useLoad(load);

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={padding}
      data={data ?? []}
      keyExtractor={(row) => row.id}
      ItemSeparatorComponent={Separator}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          disabled={!item.teamId}
          onPress={() => item.teamId && router.push({ pathname: "/team/[id]", params: { id: item.teamId } })}
          className="min-h-[64px] flex-row items-center gap-item py-item active:opacity-60"
        >
          {item.jumper !== null ? <Jumper number={item.jumper} /> : null}
          <View className="flex-1 gap-inline">
            <Text numberOfLines={1} className="text-[17px] font-semibold">
              {item.title}
            </Text>
            <Text variant="caption" className="text-[13px]">
              {item.detail}
            </Text>
          </View>
          {item.teamId ? (
            <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />
          ) : null}
        </Pressable>
      )}
      ListHeaderComponent={
        <View>
          <ScreenTitle>{isParent ? "My players" : "Teams"}</ScreenTitle>
          {loading ? (
            <ListSkeleton />
          ) : failed ? (
            <LoadFailed what={isParent ? "your players" : "your teams"} onRetry={() => void retry()} />
          ) : (data ?? []).length === 0 ? (
            <NothingYet
              title={isParent ? "No players linked yet" : "No teams yet"}
              detail={
                isParent
                  ? "Players you link with a player code on the Bench'd website will show here."
                  : "Teams you create on the Bench'd website will show here."
              }
            />
          ) : undefined}
        </View>
      }
    />
  );
}
