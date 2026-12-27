import { Stack, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Jumper, Separator } from "@/components/match-parts";
import { ListSkeleton, LoadFailed, NothingYet } from "@/components/screen-states";
import { Text } from "@/components/ui/Text";
import { getTeam } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function TeamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { data, failed, loading, refreshing, refresh, retry } = useLoad(useCallback(() => getTeam({ id }), [id]));
  const detail = data ? [data.ageGroup, data.gender].filter(Boolean).join(" · ") : "";

  return (
    <>
      <Stack.Screen options={{ title: data?.name ?? "Team" }} />
      <FlatList
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...readable,
          paddingHorizontal: space.margin,
          paddingTop: space.inset,
          paddingBottom: insets.bottom + space.group,
        }}
        data={data?.players ?? []}
        keyExtractor={(player) => player.id}
        ItemSeparatorComponent={Separator}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
        renderItem={({ item }) => (
          <View className="min-h-[60px] flex-row items-center gap-item py-stack">
            <Jumper number={item.jumperNumber} quiet={!item.active} />
            <Text numberOfLines={1} className="flex-1 text-[17px] font-semibold">
              {item.name}
            </Text>
            {item.active ? null : (
              <Text variant="caption" className="text-[15px]">
                Not active
              </Text>
            )}
          </View>
        )}
        ListHeaderComponent={
          loading ? (
            <ListSkeleton />
          ) : failed || !data ? (
            <LoadFailed what="this team" onRetry={() => void retry()} />
          ) : (
            <View className="pb-stack">
              <Text variant="caption" className="text-[15px]">
                {[detail, `${data.players.length} player${data.players.length === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
              </Text>
              {data.players.length === 0 ? (
                <NothingYet title="No players yet" detail="Players added on the Bench'd website will show here." />
              ) : undefined}
            </View>
          )
        }
      />
    </>
  );
}
