import { FilePlus, Gauge, Inbox, Search, UserCog, type LucideIcon } from "lucide-react";

// The app's name, locale and navigation. Every layout reads its links from here, so adding
// a page = adding its route in App.tsx AND an entry below.
// RENAME FIRST: the first UI ticket sets `name` (and `description`) to the product's own
// name. "Scaffold" is a placeholder and must never reach a shipped page.
export const site = {
  name: "Lagoon Request Tracker",
  description: "Submit and track information requests",
  // Used by lib/format.ts for every date, number and price on screen.
  locale: "en-US",
  currency: "USD",
};

export type NavItem = { title: string; href: string; icon: LucideIcon };
export type NavGroup = { label: string; items: NavItem[] };

export const publicNavigation: NavItem[] = [
  { title: "Submit request", href: "/", icon: FilePlus },
  { title: "Check status", href: "/status", icon: Search },
];

export const officerNavigation: NavItem[] = [{ title: "Requests", href: "/requests", icon: Inbox }];

export const administratorNavigation: NavItem[] = [
  ...officerNavigation,
  { title: "Dashboard", href: "/dashboard", icon: Gauge },
  { title: "Officers", href: "/officers", icon: UserCog },
];

export const navigation: NavItem[] = publicNavigation;
