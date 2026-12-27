import { ScrollView, View } from "react-native";

import { Separator } from "@/components/match-parts";
import { ScreenTitle, SectionTitle } from "@/components/screen-states";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { supabase } from "@/integrations/supabase/client";
import { useTabScreenPadding } from "@/lib/tab-screen";

function roleLabel(role: string, isOwner: boolean): string {
  if (isOwner) return "Owner";
  if (role === "team_manager") return "Team manager";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function AccountScreen() {
  const padding = useTabScreenPadding();
  const me = useAccount().me;
  if (!me) return null;
  const kind = me.isParent ? "Parent account" : me.accountType === "club" ? "Club account" : "Individual account";
  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={padding}>
      <ScreenTitle>Account</ScreenTitle>
      <Text className="text-[22px] font-bold leading-[28px]">{me.displayName?.trim() || "Bench'd member"}</Text>
      <Text variant="caption" className="pt-inline text-[15px]">
        {kind}
      </Text>

      <SectionTitle>Clubs</SectionTitle>
      {me.clubs.length === 0 ? (
        <Text variant="caption" className="text-[15px]">
          You're not part of a club yet.
        </Text>
      ) : (
        me.clubs.map((club, index) => (
          <View key={club.id}>
            {index > 0 ? <Separator /> : null}
            <View className="min-h-[52px] flex-row items-center gap-item py-item">
              <Text numberOfLines={1} className="flex-1 text-[17px] font-semibold">
                {club.name}
              </Text>
              <Text variant="caption" className="text-[15px]">
                {roleLabel(club.role, club.isOwner)}
              </Text>
            </View>
          </View>
        ))
      )}

      {/* Signs out this phone only; the website stays signed in. */}
      <View className="pt-group">
        <Button variant="tinted" onPress={() => void supabase.auth.signOut({ scope: "local" })}>
          Sign out
        </Button>
      </View>
    </ScrollView>
  );
}
