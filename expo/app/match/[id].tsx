import { useLocalSearchParams } from "expo-router";
import { useCallback, useMemo } from "react";
import { RefreshControl, SectionList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Jumper, Scoreboard, Separator } from "@/components/match-parts";
import { ListSkeleton, LoadFailed, NothingYet, SectionTitle } from "@/components/screen-states";
import { Text } from "@/components/ui/Text";
import { getMatch, type GetMatchOutput } from "@/lib/api.gen";
import { timeOn } from "@/lib/footy";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type MatchPlayer = GetMatchOutput["players"][number];

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { data, failed, loading, refreshing, refresh, retry } = useLoad(useCallback(() => getMatch({ id }), [id]));

  const sections = useMemo(() => {
    const players = data?.players ?? [];
    const field = players.filter((p) => p.location === "field");
    const bench = players.filter((p) => p.location === "bench");
    const others = players.filter((p) => p.location !== "field" && p.location !== "bench");
    return [
      { title: `On the ground · ${field.length}`, data: field },
      { title: `Bench · ${bench.length}`, data: bench },
      { title: `Not playing · ${others.length}`, data: others },
    ].filter((section) => section.data.length > 0);
  }, [data]);

  return (
    <SectionList<MatchPlayer>
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        ...readable,
        paddingHorizontal: space.margin,
        paddingTop: space.inset,
        paddingBottom: insets.bottom + space.group,
      }}
      sections={sections}
      keyExtractor={(player) => player.id}
      stickySectionHeadersEnabled={false}
      ItemSeparatorComponent={Separator}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      renderSectionHeader={({ section }) => <SectionTitle>{section.title}</SectionTitle>}
      renderItem={({ item }) => (
        <View className="min-h-[60px] flex-row items-center gap-item py-stack">
          <Jumper number={item.jumperNumber} quiet={item.location !== "field"} />
          <Text numberOfLines={1} className="flex-1 text-[17px] font-semibold">
            {item.name}
          </Text>
          <Text
            variant="caption"
            className="text-[15px]"
            style={{ fontVariant: ["tabular-nums"] }}
            accessibilityLabel={`${timeOn(item.timeOnSeconds)} on the ground`}
          >
            {timeOn(item.timeOnSeconds)}
          </Text>
        </View>
      )}
      ListHeaderComponent={
        loading ? (
          <ListSkeleton board />
        ) : failed || !data ? (
          <LoadFailed what="this match" onRetry={() => void retry()} />
        ) : (
          <View>
            <Scoreboard match={data.match} />
            {data.players.length === 0 ? (
              <NothingYet title="No squad picked yet" detail="Players added to this match will show here." />
            ) : undefined}
          </View>
        )
      }
    />
  );
}
