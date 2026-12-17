import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card } from '@/components/ui/card.jsx';
import { api } from '@/lib/api.js';

/** Shown only once there is enough history to say something. */
export function ForecastCard() {
  const { t, i18n } = useTranslation();
  const { data: f } = useQuery({ queryKey: ['forecast'], queryFn: () => api.get('/insights/forecast').then((r) => r.forecast) });
  if (!f) return null;
  const likely = f.chance >= 25;
  return (
    <Card className="flex flex-wrap items-center gap-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink"><CalendarClock className="size-6" /></span>
      <div className="min-w-56 flex-1"><h2 className="text-lg font-bold">{likely ? t('map.forecast.title', { n: f.meals }) : t('map.forecast.low')}</h2><p className="text-sm text-muted">{t('map.forecast.why', { day: new Date(`${f.day}T12:00`).toLocaleDateString(i18n.resolvedLanguage === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long' }), a: f.basis.gaveOnWeekday, b: f.basis.sameWeekday, c: f.chance })}</p></div>
      {likely && <Button asChild variant="secondary"><Link to="/app/events">{t('map.forecast.plan')}</Link></Button>}
    </Card>
  );
}
