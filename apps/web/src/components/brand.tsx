import { brandColors, brandLockup as L, brandMark, brandWordmark } from '@dwell-east/design-tokens';

/**
 * The Dwell East logo. It takes the text colour, so the parent picks the version: green on light, ivory on dark.
 * Decorative here: write the name beside it for screen readers.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${L.width} ${L.height}`} className={className} fill="currentColor" aria-hidden focusable="false">
      <path d={brandMark.building} />
      <path d={brandMark.arc} />
      <path d={brandMark.sun} fill={brandColors.orange} />
      <g transform={`translate(${L.nameX} ${L.nameY}) scale(${L.nameScale})`} fillRule="evenodd">
        {brandWordmark.letters.map(([x, d]) => <path key={x} transform={`translate(${x} 0)`} d={d} />)}
      </g>
    </svg>
  );
}
