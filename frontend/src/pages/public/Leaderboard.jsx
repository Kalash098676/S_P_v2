import { Link, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, RefreshCw, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card, Skeleton } from '@/components/ui/card.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { Select } from '@/components/ui/form.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { Tabs } from '@/components/ui/tabs.jsx';
import { HBars } from '@/components/charts/HBars.jsx';
import { useDocumentTitle } from '@/components/layout/PageTitle.jsx';
import { ease, NumberTicker, stagger, staggerItem } from '@/components/motion/index.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { BadgesExplained, BoardRules, BoardStats, OpenPodium, useBoardStats } from '@/features/landing/BoardExtras.jsx';
import { Avatar, Earned, RankChange } from '@/features/landing/boardBits.jsx';
import { Podium } from '@/features/landing/Podium.jsx';
import { useNow } from '@/hooks/useNow.js';
import { useSlow } from '@/hooks/useSlow.js';
import { api } from '@/lib/api.js';
import { formatAgo, formatMonth, timeLeft } from '@/lib/format.js';
import { publicQuery, publicRequest } from '@/lib/publicQuery.js';
import { cn, formatNumber } from '@/lib/utils.js';

const ROLES = ['donor', 'ngo', 'volunteer'];
const PERIODS = ['month', 'last', 'all'];
const CTA = { donor: 'donate', ngo: 'ngo', volunteer: 'volunteer' };
const thisMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format().slice(0, 7);

function Hero({ board, period }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const now = useNow();
  const left = board?.resetsAt && timeLeft(board.resetsAt, now);
  const status = period === 'all' ? t('map.board.allTime') : period === 'last' ? t('map.board.final') : left && t(`map.board.${left.key}`, left);
  return (
    <section className="relative -mt-19 overflow-hidden pt-19">
      <div className="aurora aurora-fade grain"><i /><i /><i /></div>
      <div className="container-page max-w-5xl pt-10 pb-8 sm:pt-14">
        <div className="flex items-start gap-4 sm:gap-6">
          <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-card bg-accent text-[#14211a] shadow-float sm:size-20"><Trophy className="size-7 sm:size-10" strokeWidth={1.75} /></span>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold text-primary sm:text-xl">{period === 'all' ? t('map.board.periods.all') : formatMonth(board?.month ?? thisMonth(), lang)}</p>
            <h1 className="text-3xl font-extrabold sm:text-5xl">{t('map.board.title')}</h1>
            <p className="mt-2 max-w-xl text-muted sm:text-lg">{t('map.board.text')}</p>
          </div>
        </div>
        {/* Keeps its height while the board loads. */}
        <p className="mt-5 flex min-h-9 flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {status && <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 font-semibold shadow-card"><Clock aria-hidden="true" className="size-4 text-primary" />{status}</span>}
          {board?.updatedAt && <span className="inline-flex items-center gap-2 text-muted"><RefreshCw aria-hidden="true" className="size-4" />{t('map.board.updated', { when: formatAgo(board.updatedAt, lang) })}</span>}
        </p>
      </div>
    </section>
  );
}

const BoardSkeleton = () => (
  <div className="grid gap-6">
    <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">{['h-65 sm:h-82', 'h-80 sm:h-102', 'h-58 sm:h-73'].map((h) => <Skeleton key={h} className={cn('rounded-t-card', h)} />)}</div>
    <div className="grid gap-px overflow-hidden rounded-card border border-line">{[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-22 rounded-none" />)}</div>
  </div>
);

function Row({ r, best }) {
  const { t, i18n } = useTranslation();
  return (
    <motion.li variants={staggerItem} className="grid grid-cols-[1.75rem_auto_1fr_auto] items-center gap-x-3 px-4 py-3.5 transition-colors hover:bg-raised/60 sm:gap-x-4 sm:px-6">
      <span className="tabular text-center font-display text-lg font-extrabold text-muted"><span className="sr-only">{t('map.board.place', { n: '' })}</span>{r.rank}</span>
      <Avatar name={r.name} />
      <span className="min-w-0">
        <span className="line-clamp-2 leading-snug font-bold break-words">{r.name}</span>
        <span className="block text-sm text-muted">{[r.city, t('map.board.rescues', { count: r.rescues })].filter(Boolean).join(' · ')}</span>
        <Earned ids={r.badges} className="mt-1 sm:hidden" />
      </span>
      <span className="flex items-center gap-5">
        <Earned ids={r.badges} className="hidden sm:flex" />
        <span className="tabular flex flex-col items-end font-bold whitespace-nowrap text-primary sm:min-w-24">{t('map.board.meals', { n: formatNumber(r.meals, i18n.resolvedLanguage) })}<RankChange row={r} /></span>
      </span>
      <span aria-hidden="true" className="col-span-full mt-2.5 h-1.5 overflow-hidden rounded-full bg-raised">
        <motion.span className="block h-full origin-left rounded-full bg-primary" style={{ width: `${Math.max(2, (r.meals / best) * 100)}%` }} variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 0.7, ease } } }} />
      </span>
    </motion.li>
  );
}

function Ranking({ rows }) {
  const { t } = useTranslation();
  const podium = rows.length >= 3 ? rows.slice(0, 3) : [];
  const rest = rows.slice(podium.length);
  return (
    <div className="grid gap-6">
      {podium.length > 0 && <Podium rows={podium} />}
      {rest.length > 0 && (
        <motion.ol aria-label={t('map.board.list')} start={podium.length + 1} variants={stagger} initial="hidden" animate="show" className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
          {rest.map((r) => <Row key={r.rank} r={r} best={rows[0].meals} />)}
        </motion.ol>
      )}
    </div>
  );
}

/** Where the signed-in member stands, always in reach at the bottom of the screen. */
function YourPosition({ period, city }) {
  const { t, i18n } = useTranslation();
  const { status, user } = useAuth();
  const member = status === 'in' && ROLES.includes(user.role);
  const { data: p } = useQuery({
    queryKey: ['position', user?.id, period, city], enabled: member,
    queryFn: () => api.get(`/impact/position?${new URLSearchParams({ period, city })}`).then((r) => r.position),
  });
  if (!member || !p) return null;
  const y = (k, o) => t(`map.board.you.${k}`, o);
  const n = (x) => formatNumber(x, i18n.resolvedLanguage);
  const line = p.rank === 1 ? y('first') : p.rank ? y('next', { n: n(p.toNext), rank: p.rank - 1 }) : p.people ? y('join', { n: n(p.toNext), rank: p.people }) : y('start');
  return (
    <motion.aside aria-label={y('title')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, ease }} className="glass sticky bottom-3 z-20 mt-8 flex items-center gap-3 rounded-card px-4 py-3 shadow-float sm:gap-5 sm:px-6">
      <Avatar name={user.ngo?.orgName ?? user.name} className="bg-primary text-on-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">{y('title')}, {t(`map.board.${p.role}`)}</p>
        <p className="font-bold">{p.rank ? <>{t('map.board.place', { n: n(p.rank) })} <span className="font-medium text-muted">{y('of', { n: n(p.people) })}</span></> : y('none')}</p>
        <p className="text-sm text-muted sm:hidden">{line}</p>
      </div>
      <p className="hidden text-sm text-muted sm:block">{line}</p>
      {p.rank && <p className="text-right font-display text-xl font-extrabold text-primary sm:text-2xl"><NumberTicker value={p.meals} /><span className="block font-sans text-xs font-medium text-muted">{t('chart.meals')}</span></p>}
    </motion.aside>
  );
}

export default function Leaderboard() {
  const { t } = useTranslation();
  useDocumentTitle(t('map.board.title'));
  const reduce = useReducedMotion();
  const [params, setParams] = useSearchParams();
  const pick = (k, allowed) => (allowed.includes(params.get(k)) ? params.get(k) : allowed[0]);
  const [role, period, city] = [pick('role', ROLES), pick('period', PERIODS), params.get('city')?.slice(0, 60) ?? ''];
  const set = (changes) => setParams((old) => {
    const next = new URLSearchParams(old);
    for (const [k, v] of Object.entries(changes)) if (v && v !== { role: ROLES[0], period: PERIODS[0] }[k]) next.set(k, v); else next.delete(k);
    return next;
  }, { replace: true, preventScrollReset: true });

  const qc = useQueryClient();
  const queryKey = ['leaderboard', role, period, city];
  const q = useQuery({ queryKey, queryFn: () => api.get(`/public/leaderboard?${new URLSearchParams({ role, period, ...(city && { city }) })}`, publicRequest), ...publicQuery, refetchInterval: 120_000 });
  const board = q.data;
  const unreachable = q.isError && !(q.error.status >= 400);
  const slow = useSlow(board === undefined, 8000) || unreachable;
  const stats = useBoardStats();
  const first = stats.view === 'first';
  // Cancel first: a try that is waiting for its turn would swallow the new one.
  const again = (key) => qc.cancelQueries({ queryKey: key }).then(() => qc.refetchQueries({ queryKey: key }));
  const retry = () => { again(queryKey); if (!stats.data) again(['public', 'stats']); };
  const join = (variant) => <Button asChild variant={variant}><Link to={`/register?role=${role}`}>{t(`landing.hero.${CTA[role]}`)}</Link></Button>;
  // The first-month card already says "be the first" and "connecting", so the tab stays short.
  const short = (line) => <><OpenPodium /><div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-center"><p className="text-muted">{t(line)}</p>{join('secondary')}</div></>;

  // While a new list loads, another one may already have told us the cities.
  const known = board?.cities ?? qc.getQueriesData({ queryKey: ['leaderboard'] }).map(([, d]) => d?.cities).find(Boolean) ?? [];
  const cities = [...new Set([...known, ...(city ? [city] : [])])];
  // A server from before the filters existed ignores them, so do not offer them.
  const filters = !board || board.period !== undefined;

  const content = () => {
    if (board === undefined && slow && (!q.isError || unreachable)) {
      return stats.unreachable ? short('map.board.waiting') : (
        <EmptyState title={t('map.board.empty')} action={<Button variant="secondary" onClick={retry}>{t('common.retry')}</Button>}>
          {t('map.board.emptyText')}
          <span role="status" className="mt-2 block text-sm">{t(q.isFetching ? 'common.stillConnecting' : 'common.offline')}</span>
        </EmptyState>
      );
    }
    return (
      <QueryState query={q} skeleton={<BoardSkeleton />}>
        {({ rows }) => {
          if (rows.length) return <Ranking rows={rows.map((r, i) => ({ rank: i + 1, ...r }))} />;
          if (period !== 'month' || city) return <EmptyState title={t('map.board.noMatch')} action={<Button variant="secondary" onClick={() => set({ period: '', city: '' })}>{t('map.board.clear')}</Button>}>{t('map.board.noMatchText')}</EmptyState>;
          if (first) return short(`map.board.${role}None`);
          return <><OpenPodium /><EmptyState title={t('map.board.empty')} action={join('accent')}>{t('map.board.emptyText')}</EmptyState></>;
        }}
      </QueryState>
    );
  };

  return (
    <>
      <Hero board={board} period={period} />
      <div className="container-page max-w-5xl pb-12">
        <BoardStats stats={stats} onRetry={retry} />
        <div className="mt-10">
          <div className={cn('mb-4 grid grid-cols-2 gap-3 sm:ml-auto sm:max-w-md', !filters && 'invisible')}>
            <Select label={t('map.board.period')} value={period} onChange={(e) => set({ period: e.target.value })}>{PERIODS.map((p) => <option key={p} value={p}>{t(`map.board.periods.${p}`)}</option>)}</Select>
            <Select label={t('map.board.city')} value={city} onChange={(e) => set({ city: e.target.value })}><option value="">{t('map.board.allCities')}</option>{cities.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
          </div>
          <Tabs label={t('map.board.title')} value={role} onChange={(r) => set({ role: r })} tabs={ROLES.map((r) => [r, t(`map.board.${r}`)])}>
            {/* relative: the list that leaves fades out on top of the new one */}
            <div className="relative pt-2">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={queryKey.join('|')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.25 }} className="w-full">{content()}</motion.div>
              </AnimatePresence>
            </div>
          </Tabs>
        </div>
        <YourPosition period={period} city={city} />
        <div className={cn('mt-12 grid gap-8', board?.topCities?.length > 0 && 'lg:grid-cols-[1.2fr_1fr] lg:gap-12')}>
          {board?.topCities?.length > 0 && (
            <Card><h2 className="text-xl font-bold">{t('map.board.topCities')}</h2><p className="mt-0.5 mb-5 text-sm text-muted">{t('map.board.topCitiesText')}</p>
              <HBars rows={board.topCities.map((c) => ({ label: c.city, value: c.meals }))} />
            </Card>
          )}
          <BoardRules role={role} />
        </div>
      </div>
      <BadgesExplained />
    </>
  );
}
