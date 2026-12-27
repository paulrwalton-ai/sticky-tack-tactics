import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/** The shape of a list that is still on its way: a board and a few rows. */
export function ListSkeleton({ board = false }: { board?: boolean }) {
  return (
    <View className="gap-item" accessibilityLabel="Loading">
      {board ? <View className="h-[188px] rounded-hero bg-muted" /> : null}
      {[0, 1, 2, 3].map((row) => (
        <View key={row} className="flex-row items-center gap-item py-stack">
          <View className="h-[44px] w-[44px] rounded-control bg-muted" />
          <View className="flex-1 gap-stack">
            <View className="h-[14px] w-3/5 rounded-control bg-muted" />
            <View className="h-[12px] w-2/5 rounded-control bg-muted" />
          </View>
        </View>
      ))}
    </View>
  );
}

export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View className="items-center gap-item py-pause">
      <Text className="text-center text-[17px] font-semibold">Couldn't load {what}</Text>
      <Text variant="caption" className="text-center text-[15px]">
        Check your connection and try again.
      </Text>
      <Button variant="tinted" onPress={onRetry} className="min-w-[120px]">
        Try again
      </Button>
    </View>
  );
}

export function NothingYet({ title, detail }: { title: string; detail: string }) {
  return (
    <View className="items-center gap-stack py-pause">
      <Text className="text-center text-[17px] font-semibold">{title}</Text>
      <Text variant="caption" className="text-center text-[15px]">
        {detail}
      </Text>
    </View>
  );
}

export function ScreenTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="pb-inset text-[34px] font-bold leading-[41px] tracking-tight">
      {children}
    </Text>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="pb-stack pt-group text-[13px] font-semibold uppercase text-muted-foreground">
      {children}
    </Text>
  );
}
