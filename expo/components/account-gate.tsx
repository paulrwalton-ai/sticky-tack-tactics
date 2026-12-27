import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ListSkeleton, LoadFailed } from "@/components/screen-states";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { readable } from "@/lib/layout";

/** What the app shows until it knows who is using it. */
export function AccountGate() {
  const account = useAccount();
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 bg-background px-margin"
      style={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}
    >
      <View style={readable} className="flex-1">
        {account.status === "loading" ? (
          <ListSkeleton board />
        ) : account.status === "error" ? (
          <View className="flex-1 justify-center">
            <LoadFailed what="your account" onRetry={() => void account.reload()} />
          </View>
        ) : (
          <View className="flex-1 justify-center gap-item">
            <Text
              accessibilityRole="header"
              className="text-[28px] font-extrabold uppercase leading-[34px] text-primary"
              style={{ letterSpacing: 4 }}
            >
              Bench'd
            </Text>
            {account.status === "signedOut" ? (
              <>
                <Text className="text-[22px] font-bold leading-[28px]">Sign-in for this app is on its way.</Text>
                <Text variant="caption" className="text-[17px] leading-[22px]">
                  Once it is here, your teams, matches and players will open with the same account you use on the
                  Bench'd website.
                </Text>
              </>
            ) : (
              <>
                <Text className="text-[22px] font-bold leading-[28px]">Bench'd can't reach your data here.</Text>
                <Text variant="caption" className="text-[17px] leading-[22px]">
                  Open the app from the main project to see your teams and matches.
                </Text>
              </>
            )}
          </View>
        )}
      </View>
    </View>
  );
}
