// Loads data from the API and tracks loading / error state.
//   const { data, loading, error, reload } = useApi(() => api.listPackages(), []);

import { useCallback, useEffect, useState } from 'react';

export function useApi(loader, deps) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(loader, deps);

  const reload = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    load()
      .then((result) => { if (!cancelled) setData(result); })
      .catch((err) => { if (!cancelled) setError(err); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; }; // ignore answers that arrive after leaving the page
  }, [load]);

  useEffect(() => reload(), [reload]);

  return { data, loading, error, reload, setData };
}
