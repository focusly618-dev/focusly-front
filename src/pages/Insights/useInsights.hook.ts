import { useMemo, useState, useEffect } from 'react';
import { useQuery } from '@apollo/client';
import { GET_INSIGHTS } from './Insights.graphql';
import { useAppSelector } from '@/redux/hooks';
import type { InsightsData } from './useInsights.types';
import { useTranslation } from 'react-i18next';
import { FILTERS, DEFAULT_STATS } from './useInsights.utils';
import { periodLabel as labelOfPeriod } from './insightsFormat';

export const useInsights = () => {
  const { i18n } = useTranslation();
  const { user } = useAppSelector((state) => state.auth);
  const [filter, setFilter] = useState('Weekly');
  const [baseDate, setBaseDate] = useState<string | null>(null);
  const [localCache, setLocalCache] = useState<Record<string, InsightsData>>(
    {},
  );

  const userId = user?.id || '';

  const handleSetFilter = (newFilter: string) => {
    setFilter(newFilter);
    setBaseDate(null);
  };

  // Load cache from localStorage on mount or user change
  useEffect(() => {
    if (!userId) return;
    const expectedLengths: Record<string, number> = {
      Daily: 24,
      Weekly: 7,
      Monthly: 30,
    };
    const loadedCache: Record<string, InsightsData> = {};
    for (const f of FILTERS) {
      const cached = localStorage.getItem(`focusly_insights_${userId}_${f}`);
      if (cached) {
        try {
          const parsedContainer = JSON.parse(cached);
          const data =
            parsedContainer && parsedContainer.data
              ? parsedContainer.data
              : (parsedContainer as InsightsData);
          const updatedAt =
            parsedContainer && parsedContainer.updatedAt
              ? parsedContainer.updatedAt
              : 0;

          // Expiration check: 24 hours
          const isExpired = Date.now() - updatedAt > 24 * 60 * 60 * 1000;

          if (isExpired) {
            localStorage.removeItem(`focusly_insights_${userId}_${f}`);
            continue;
          }

          const expectedLen = expectedLengths[f];
          if (expectedLen && data.heatmapCells?.length !== expectedLen) {
            localStorage.removeItem(`focusly_insights_${userId}_${f}`);
            continue;
          }
          loadedCache[f] = data;
        } catch (e) {
          console.error(`Error parsing cached insights for ${f}`, e);
        }
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocalCache(loadedCache);
  }, [userId]);

  const { data, previousData, loading, error, refetch } = useQuery(
    GET_INSIGHTS,
    {
      variables: {
        userId,
        filter,
        timezoneOffset: new Date().getTimezoneOffset(),
        baseDate,
      },
      skip: !userId,
      fetchPolicy: 'network-only',
    },
  );

  // Update cache when new data arrives (only for current period, i.e. baseDate is null)
  useEffect(() => {
    if (data?.insights && userId && !baseDate) {
      const insights = data.insights as InsightsData;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocalCache((prev) => ({
        ...prev,
        [filter]: insights,
      }));
      const cacheValue = {
        data: insights,
        updatedAt: Date.now(),
      };
      localStorage.setItem(
        `focusly_insights_${userId}_${filter}`,
        JSON.stringify(cacheValue),
      );
    }
  }, [data, filter, userId, baseDate]);

  // Invalidate stale cache for other users or on logout
  useEffect(() => {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith('focusly_insights_')) {
        if (!userId || !key.startsWith(`focusly_insights_${userId}_`)) {
          localStorage.removeItem(key);
        }
      }
    }
  }, [userId]);

  // What the page shows: the answer for this period; while it loads, the
  // cached one, or else the period shown before (dimmed by the page), so
  // switching periods never empties the page back to its skeleton.
  const current = data?.insights as InsightsData | undefined;
  const cached = !baseDate ? localCache[filter] : undefined;
  const previous = previousData?.insights as InsightsData | undefined;
  const shown = current ?? cached ?? previous ?? null;

  const stats = shown ?? DEFAULT_STATS;
  const hasData = shown !== null;
  /** The very first load: nothing to show or switch between yet. */
  const initialLoading = !hasData && !error;

  const navigatePeriod = (direction: 'prev' | 'next') => {
    const refDate = baseDate ? new Date(baseDate + 'T00:00:00') : new Date();
    const today = new Date();

    if (filter === 'Monthly') {
      const newDate = new Date(
        refDate.getFullYear(),
        refDate.getMonth() + (direction === 'prev' ? -1 : 1),
        1,
      );
      const currentMonthStart = new Date(
        today.getFullYear(),
        today.getMonth(),
        1,
      );

      if (direction === 'next' && newDate > currentMonthStart) {
        return;
      }

      if (newDate.getTime() === currentMonthStart.getTime()) {
        setBaseDate(null);
      } else {
        const year = newDate.getFullYear();
        const month = String(newDate.getMonth() + 1).padStart(2, '0');
        setBaseDate(`${year}-${month}-01`);
      }
    } else if (filter === 'Weekly') {
      const newDate = new Date(
        refDate.getTime() +
          (direction === 'prev' ? -7 : 7) * 24 * 60 * 60 * 1000,
      );

      // Aligned current week start (Monday)
      const currentWeekStart = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );
      const day = currentWeekStart.getDay();
      const diff = currentWeekStart.getDate() - day + (day === 0 ? -6 : 1);
      currentWeekStart.setDate(diff);
      currentWeekStart.setHours(0, 0, 0, 0);

      // Aligned new week start
      const targetWeekStart = new Date(
        newDate.getFullYear(),
        newDate.getMonth(),
        newDate.getDate(),
      );
      const targetDay = targetWeekStart.getDay();
      const targetDiff =
        targetWeekStart.getDate() - targetDay + (targetDay === 0 ? -6 : 1);
      targetWeekStart.setDate(targetDiff);
      targetWeekStart.setHours(0, 0, 0, 0);

      if (direction === 'next' && targetWeekStart > currentWeekStart) {
        return;
      }

      if (targetWeekStart.getTime() === currentWeekStart.getTime()) {
        setBaseDate(null);
      } else {
        const year = targetWeekStart.getFullYear();
        const month = String(targetWeekStart.getMonth() + 1).padStart(2, '0');
        const d = String(targetWeekStart.getDate()).padStart(2, '0');
        setBaseDate(`${year}-${month}-${d}`);
      }
    } else if (filter === 'Daily') {
      const newDate = new Date(
        refDate.getTime() +
          (direction === 'prev' ? -1 : 1) * 24 * 60 * 60 * 1000,
      );
      newDate.setHours(0, 0, 0, 0);
      const todayDate = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );

      if (direction === 'next' && newDate > todayDate) {
        return;
      }

      if (newDate.getTime() === todayDate.getTime()) {
        setBaseDate(null);
      } else {
        const year = newDate.getFullYear();
        const month = String(newDate.getMonth() + 1).padStart(2, '0');
        const d = String(newDate.getDate()).padStart(2, '0');
        setBaseDate(`${year}-${month}-${d}`);
      }
    }
  };

  const resetPeriod = () => {
    setBaseDate(null);
  };

  const periodLabel = useMemo(
    () => labelOfPeriod(filter, baseDate, i18n.language),
    [filter, baseDate, i18n.language],
  );

  return {
    stats,
    loading,
    hasData,
    initialLoading,
    error,
    filter,
    filters: FILTERS,
    setFilter: handleSetFilter,
    refetch,
    baseDate,
    navigatePeriod,
    resetPeriod,
    periodLabel,
  };
};
