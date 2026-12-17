import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { AvailabilityCard } from '@/features/donations/AvailabilityCard.jsx';
import { OfferList } from '@/features/donations/OfferList.jsx';

export default function Offers() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageTitle title={t('offers.title')}>{t('offers.text')}</PageTitle>
      {user.role === 'volunteer' && user.verificationStatus === 'approved' && <AvailabilityCard />}
      <OfferList />
    </div>
  );
}
