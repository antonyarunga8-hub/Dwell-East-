/**
 * The Dwell East logo, drawn once. The website uses these shapes directly; `apps/web/scripts/brand-assets.mjs` exports
 * every logo file and app icon from them. Do not redraw the logo anywhere else.
 *
 * The symbol is a D: a building with a sloping roof, and an arc that opens to the east around a rising sun.
 */
export const brandColors = { green: '#164E45', ivory: '#F8F7F2', orange: '#F2A65A' } as const;

/** 100 × 100. */
export const brandMark = {
  building: 'M0 30L30 0V100H0Z',
  arc: 'M38 0H50A50 50 0 0 1 50 100H38V79H50A29 29 0 0 0 50 21H38Z',
  sun: 'M38 32A18 18 0 0 1 38 68Z',
} as const;

/** DWELL EAST in original letters, 100 high. Each is [distance from the left, shape]; holes need the even-odd rule. */
export const brandWordmark = {
  width: 790,
  letters: [
    [0, 'M0 0H36A50 50 0 0 1 36 100H0ZM18 18V82H36A32 32 0 0 0 36 18Z'],
    [99, 'M0 0H18L37 67.9L56 0H74L93 67.9L112 0H130L102 100H84L65 32.1L46 100H28Z'],
    [244, 'M0 0H56V18H18V41H51V59H18V82H56V100H0Z'],
    [316, 'M0 0H18V82H52V100H0Z'],
    [381, 'M0 0H18V82H52V100H0Z'],
    [477, 'M0 0H56V18H18V41H51V59H18V82H56V100H0Z'],
    [545, 'M0 100L32 0H54L86 100H66L59.6 80H26.4L20 100ZM31.84 63H54.16L43 28.1Z'],
    [642, 'M59 0H29.5A29.5 29.5 0 0 0 29.5 59H34.5A11.5 11.5 0 0 1 34.5 82H3V100H34.5A29.5 29.5 0 0 0 34.5 41H29.5A11.5 11.5 0 0 1 29.5 18H59Z'],
    [724, 'M0 0H66V18H42V100H24V18H0Z'],
  ],
} as const;

/** Symbol and name side by side: 100 high, the name half as tall and centred. */
export const brandLockup = { width: 525, height: 100, nameX: 130, nameY: 25, nameScale: 0.5 } as const;
