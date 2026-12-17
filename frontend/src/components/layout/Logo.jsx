import { Link } from 'react-router';

export const Logo = ({ to = '/' }) => (
  <Link to={to} className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight">
    <img src="/favicon.svg" alt="" width="34" height="34" />
    SharePlate
  </Link>
);
