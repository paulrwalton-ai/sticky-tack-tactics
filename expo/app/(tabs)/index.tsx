import { useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { MatchRow, Scoreboard, Separator } from "@/components/match-parts";
import { ListSkeleton, LoadFailed, NothingYet, ScreenTitle, SectionTitle } from "@/components/screen-states";
import { listMatches } from "@/lib/api.gen";
import { matchPhase } from "@/lib/footy";
import { useTabScreenPadding } from "@/lib/tab-screen";
import { useLoad } from "@/lib/use-load";

export default function MatchesScreen() {
  const router = useRouter();
  const padding = useTabScreenPadding();
  const { data, failed, loading, refreshing, refresh, retry } = useLoad(useCallback(() => listMatches(), []));

  // The board shows the game being played, else the most recent one; the rest follow as the fixture list.
  const { lead, rest } = useMemo(() => {
    const matches = data?.matches ?? [];
    const leadMatch = matches.find((m) => matchPhase(m.status) === "live") ?? matches[0];
    return { lead: leadMatch, rest: matches.filter((m) => m.id !== leadMatch?.id) };
  }, [data]);

  const open = (id: string) => router.push({ pathname: "/match/[id]", params: { id } });

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={padding}
      data={rest}
      keyExtractor={(match) => match.id}
      renderItem={({ item }) => <MatchRow match={item} onPress={() => open(item.id)} />}
      ItemSeparatorComponent={Separator}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      ListHeaderComponent={
        <View>
          <ScreenTitle>Matches</ScreenTitle>
          {loading ? (
            <ListSkeleton board />
          ) : failed ? (
            <LoadFailed what="your matches" onRetry={() => void retry()} />
          ) : lead ? (
            <>
              <Scoreboard match={lead} onPress={() => open(lead.id)} />
              {rest.length > 0 ? <SectionTitle>All matches</SectionTitle> : null}
            </>
          ) : (
            <NothingYet title="No matches yet" detail="Matches you set up on the Bench'd website will show here." />
          )}
        </View>
      }
    />
  );
}
