/** A bowl with rising steam, for empty screens. Moves with the styles in index.css. */
export default function PlateBowl() {
  return (
    <svg viewBox="0 0 200 200" className="size-full" aria-hidden="true">
      <g fill="none" stroke="#f5a623" strokeWidth="4" strokeLinecap="round">
        {[[82, 78], [100, 72], [118, 78]].map(([x, y]) => <path key={x} className="bowl-steam" d={`M${x} ${y + 12}c6-6 0-12 0-12s-6-6 0-12`} />)}
      </g>
      <path className="bowl" d="M50 112h100c0 28-22 46-50 46s-50-18-50-46Z" fill="#4cbd85" />
      <ellipse cx="100" cy="168" rx="48" ry="5" fill="currentColor" opacity=".12" />
    </svg>
  );
}
