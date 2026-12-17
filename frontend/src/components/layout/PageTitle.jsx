import { useEffect } from 'react';

export function PageTitle({ title, children, action }) {
  useEffect(() => {
    document.title = `${title} · SharePlate`;
    return () => { document.title = 'SharePlate: rescue good food, feed people nearby'; };
  }, [title]);
  return (
    <div className="mb-2 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>{children && <p className="mt-1 text-muted">{children}</p>}</div>
      {action}
    </div>
  );
}
