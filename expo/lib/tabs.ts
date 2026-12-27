import type { AndroidSymbol, SFSymbol } from "expo-symbols";

// The app's places, defined once: the phone tab bar and Quick view's bar both map over this list.
export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}

export const tabs: AppTab[] = [
  {
    name: "index",
    title: "Matches",
    sf: { default: "sportscourt", selected: "sportscourt.fill" },
    md: "scoreboard",
    web: "scoreboard",
  },
  { name: "teams", title: "Teams", sf: { default: "person.3", selected: "person.3.fill" }, md: "groups", web: "groups" },
  {
    name: "account",
    title: "Account",
    sf: { default: "person.crop.circle", selected: "person.crop.circle.fill" },
    md: "account_circle",
    web: "account_circle",
  },
];
