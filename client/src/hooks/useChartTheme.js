import { useEffect, useState } from 'react';

/**
 * Resolves CSS custom properties to concrete values for chart libraries.
 *
 * Recharts passes `fill`/`stroke` straight through as SVG attributes, where
 * `var()` is not reliably resolved — so we read the computed values instead and
 * re-read them whenever the theme changes (either the toggle writing
 * `data-theme`, or the OS preference flipping under `system`).
 */
const VARS = [
  '--series-1',
  '--series-2',
  '--ordinal-1',
  '--ordinal-2',
  '--ordinal-3',
  '--ordinal-4',
  '--gridline',
  '--baseline',
  '--surface-1',
  '--surface-sunken',
  '--text-primary',
  '--text-secondary',
  '--text-muted',
  '--status-good',
  '--status-warning',
  '--status-critical',
];

const read = () => {
  const cs = getComputedStyle(document.documentElement);
  const out = {};
  VARS.forEach((v) => {
    // Strip the leading "--" and camelCase it: --series-1 → series1
    const key = v.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase());
    out[key] = cs.getPropertyValue(v).trim();
  });
  return out;
};

export default function useChartTheme() {
  const [colors, setColors] = useState(read);

  useEffect(() => {
    const update = () => setColors(read());

    // The toggle sets/removes data-theme on <html>.
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    // And the OS preference can change while we're on "system".
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', update);

    return () => {
      observer.disconnect();
      mq.removeEventListener('change', update);
    };
  }, []);

  return colors;
}

/** The ordinal ramp as an array, low → high. */
export const ordinalRamp = (c) => [c.ordinal1, c.ordinal2, c.ordinal3, c.ordinal4];
