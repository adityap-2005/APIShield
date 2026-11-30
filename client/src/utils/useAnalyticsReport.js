import { useEffect, useState } from "react";
import analyticsApi from "../api/analytics";

export function useAnalyticsReport(organizationId, { from, to, method, outcome }) {
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState(null);
  const requestKey = JSON.stringify([organizationId, from, to, method, outcome, revision]);

  useEffect(() => {
    if (!organizationId) return;
    const controller = new AbortController();
    analyticsApi.getAnalytics(organizationId, { from, to, method, outcome }, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setReport({ key: requestKey, analytics: data?.data ?? null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setReport({ key: requestKey, error: error.response?.data?.message || "Could not load analytics." });
        }
      });
    return () => controller.abort();
  }, [organizationId, from, to, method, outcome, requestKey]);

  const currentReport = report?.key === requestKey ? report : null;
  return {
    analytics: currentReport?.analytics,
    error: currentReport?.error,
    loading: Boolean(organizationId && !currentReport),
    retry: () => setRevision((value) => value + 1),
  };
}
