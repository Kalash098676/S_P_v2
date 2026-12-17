import { Bell, Bike, CalendarDays, ChartColumn, Eye, FileClock, Flag, Grid2x2, HandPlatter, HeartHandshake, History, House, Inbox, Leaf, Package, Refrigerator, Settings, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react';

const home = { to: '/app', key: 'app.nav.home', icon: House, end: true };
const offers = { to: '/app/offers', key: 'app.nav.offers', icon: Inbox };
const impact = { to: '/app/impact', key: 'app.nav.impact', icon: Leaf };
const trust = { to: '/app/trust', key: 'app.nav.trust', icon: HeartHandshake };
const fridges = { to: '/app/fridges', key: 'app.nav.fridges', icon: Refrigerator };
const heatmap = { to: '/app/heatmap', key: 'app.nav.heatmap', icon: Grid2x2 };
const verification = { to: '/app/verification', key: 'app.nav.verification', icon: ShieldCheck };
const common = [
  { to: '/app/notifications', key: 'app.nav.notifications', icon: Bell },
  { to: '/app/settings', key: 'app.nav.settings', icon: Settings },
];
const member = [{ to: '/app/complaints', key: 'app.nav.complaints', icon: Flag }, ...common];
const admin = (path, icon) => ({ to: `/app/admin/${path}`, key: `admin.nav.${path}`, icon });

/** The first four entries are also the mobile tab bar. */
export const NAV = {
  donor: [home, { to: '/app/donate', key: 'app.nav.donate', icon: HandPlatter }, { to: '/app/donations', key: 'app.nav.donations', icon: Package }, impact, { to: '/app/events', key: 'app.nav.events', icon: CalendarDays }, fridges, trust, ...member],
  ngo: [home, offers, { to: '/app/donations', key: 'app.nav.deliveries', icon: Package }, impact, heatmap, fridges, trust, verification, ...member],
  volunteer: [home, offers, { to: '/app/task', key: 'app.nav.task', icon: Bike }, impact, { to: '/app/history', key: 'app.nav.history', icon: History }, fridges, trust, verification, ...member],
  admin: [home, admin('users', Users), admin('verifications', ShieldCheck), { to: '/app/donations', key: 'admin.nav.donations', icon: Package }, admin('complaints', Flag), admin('preview', Eye), heatmap, fridges, admin('reports', ChartColumn), admin('audit', FileClock), admin('platform', SlidersHorizontal), ...common],
};
