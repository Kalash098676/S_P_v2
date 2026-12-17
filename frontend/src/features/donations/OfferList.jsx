import { AnimatePresence } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/ui/empty.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { api } from '@/lib/api.js';
import { toastError } from '@/lib/errors.js';
import { OfferCard } from './OfferCard.jsx';

export const offersQuery = { queryKey: ['offers'], queryFn: () => api.get('/offers'), refetchInterval: 60_000 };

export function OfferList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const q = useQuery(offersQuery);
  const answer = useMutation({
    mutationFn: ({ offer, action }) => api.post(`/offers/${offer.id}/${action}`),
    onMutate: async ({ offer }) => {
      await qc.cancelQueries({ queryKey: ['offers'] });
      const before = qc.getQueryData(['offers']);
      qc.setQueryData(['offers'], (o) => o && { ...o, offers: o.offers.filter((x) => x.id !== offer.id) });
      return { before };
    },
    onError: (err, _v, ctx) => { if (err.code !== 'OFFER_GONE') qc.setQueryData(['offers'], ctx.before); toastError(err); },
    onSuccess: (r, { action }) => {
      if (action !== 'accept') return;
      toast.success(t('offers.accepted'));
      nav(`/app/donations/${r.donationId}`);
    },
    onSettled: () => { for (const k of ['offers', 'donations', 'task', 'dashboard']) qc.invalidateQueries({ queryKey: [k] }); },
  });
  return (
    <QueryState query={q} skeleton={<Skeleton className="h-56" />}>
      {({ offers }) => (offers.length ? (
        <ul className="grid gap-4"><AnimatePresence mode="popLayout">{offers.map((o) => <OfferCard key={o.id} offer={o} busy={answer.isPending} onAnswer={(offer, action) => answer.mutate({ offer, action })} />)}</AnimatePresence></ul>
      ) : <EmptyState title={t('offers.empty')}>{t(user.role === 'ngo' ? 'offers.emptyNgo' : 'offers.emptyVolunteer')}</EmptyState>)}
    </QueryState>
  );
}
