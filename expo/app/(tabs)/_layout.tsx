import { NativeTabs } from "expo-router/native-tabs";

import { AccountGate } from "@/components/account-gate";
import { usePlatformTabsOptions } from "@/components/native";
import { useAccount } from "@/lib/account";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const options = usePlatformTabsOptions();
  const colors = useThemeColors();
  const account = useAccount();
  if (account.status !== "ready") return <AccountGate />;
  return (
    <NativeTabs {...options} tintColor={colors.primary} indicatorColor={colors.secondary} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
