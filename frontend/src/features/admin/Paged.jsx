import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { api } from '@/lib/api.js';

/** Loads one page of an admin list and draws the pager under it. */
export function Paged({ path, params = {}, children, empty }) {
  const { t } = useTranslation();
  const key = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  const [state, setState] = useState({ key, page: 1 });
  const page = state.key === key ? state.page : 1; // filters reset the page
  const q = useQuery({ queryKey: ['admin', path, key, page], queryFn: () => api.get(`/admin/${path}?page=${page}&${key}`), placeholderData: keepPreviousData });
  const go = (p) => setState({ key, page: p });
  return (
    <QueryState query={q}>
      {(d) => (!d.items.length ? <p className="rounded-card border border-dashed border-line p-10 text-center text-muted">{empty ?? t('admin.v.emptyTitle')}</p> : (
        <>
          {children(d.items)}
          {d.pages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3">
              <Button variant="outline" size="icon" aria-label={t('common.previous')} disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft /></Button>
              <span className="tabular text-sm">{page} / {d.pages}</span>
              <Button variant="outline" size="icon" aria-label={t('common.next')} disabled={page >= d.pages} onClick={() => go(page + 1)}><ChevronRight /></Button>
            </div>
          )}
        </>
      ))}
    </QueryState>
  );
}

export function Table({ head, children, label }) {
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-surface" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full min-w-[42rem] text-left text-[.94rem]">
        <thead className="bg-raised text-sm text-muted"><tr>{head.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
    </div>
  );
}
