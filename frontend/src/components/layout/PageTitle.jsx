import { useEffect } from 'react';

/** Sets the browser tab title. whole: use the title as it is, without the app name. */
export function useDocumentTitle(title, whole = false) {
  useEffect(() => {
    document.title = whole ? title : `${title} · SharePlate`;
    return () => { document.title = 'SharePlate: rescue good food, feed people nearby'; };
  }, [title, whole]);
}

export function PageTitle({ title, children, action }) {
  useDocumentTitle(title);
  return (
    <div className="mb-2 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>{children && <p className="mt-1 text-muted">{children}</p>}</div>
      {action}
    </div>
  );
}
