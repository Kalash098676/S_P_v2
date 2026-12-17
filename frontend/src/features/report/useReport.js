import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api.js';
import { publicQuery, publicRequest } from '@/lib/publicQuery.js';

/** One month of the public impact report. No month means the current one. */
export const useReport = (month = '') => useQuery({
  queryKey: ['public', 'report', month],
  queryFn: () => api.get(`/public/report${month && `?month=${month}`}`, publicRequest),
  ...publicQuery, staleTime: 60_000,
});
