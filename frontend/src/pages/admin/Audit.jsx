import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { Paged, Table } from '@/features/admin/Paged.jsx';
import { formatWhen } from '@/lib/format.js';

export default function Audit() {
  const { t, i18n } = useTranslation();
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title={t('admin.nav.audit')} />
      <div className="mt-5"><Paged path="audit-logs">
        {(items) => (
          <Table label={t('admin.nav.audit')} head={['when', 'who', 'what', 'details'].map((k) => t(`admin.a.${k}`))}>
            {items.map((a) => (
              <tr key={a.id} className="align-top"><td className="whitespace-nowrap">{formatWhen(a.at, i18n.resolvedLanguage)}</td><td>{a.admin}</td><td className="font-semibold">{a.action}</td>
                <td className="max-w-md text-sm break-words text-muted">{[a.before && JSON.stringify(a.before), a.after && JSON.stringify(a.after)].filter(Boolean).join(' → ') || a.targetType}</td></tr>
            ))}
          </Table>
        )}
      </Paged></div>
    </div>
  );
}
