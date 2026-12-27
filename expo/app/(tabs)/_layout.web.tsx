import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { AccountGate } from "@/components/account-gate";
import { FloatingTabBar } from "@/components/floating-tab-bar";
import { useAccount } from "@/lib/account";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const colors = useThemeColors();
  const account = useAccount();
  if (account.status !== "ready") return <AccountGate />;
  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.primary }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.web }} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
