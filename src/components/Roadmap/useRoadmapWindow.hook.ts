import { useMemo, useState } from 'react';
import type { RoadmapScale } from './roadmap.types';
import { addDays, SCALES, windowFor } from './roadmap.utils';

const SCALE_KEY = 'focusly_roadmap_scale';

const savedScale = (): RoadmapScale => {
  try {
    return localStorage.getItem(SCALE_KEY) === 'quarter' ? 'quarter' : 'month';
  } catch {
    return 'month';
  }
};

/** The days the roadmap shows: a scale, moved by its arrows or back to today. */
export const useRoadmapWindow = () => {
  const [scale, setScaleState] = useState<RoadmapScale>(savedScale);
  const [anchor, setAnchor] = useState(() => new Date());
  const win = useMemo(() => windowFor(anchor, scale), [anchor, scale]);

  return {
    scale,
    window: win,
    setScale: (value: RoadmapScale) => {
      setScaleState(value);
      try {
        localStorage.setItem(SCALE_KEY, value);
      } catch {
        // Private mode: the scale just isn't remembered
      }
    },
    shift: (direction: -1 | 1) =>
      setAnchor((a) => addDays(a, direction * SCALES[scale].step)),
    goToToday: () => setAnchor(new Date()),
  };
};
