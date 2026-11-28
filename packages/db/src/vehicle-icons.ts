/**
 * Cartoon vehicle icons (harness rule: every vehicle has a cartoon-style SVG stylized from its real
 * model — see AGENTS.md). Side view, facing right, 200×120, thick outlines, oversized wheels.
 * Pure string generation: used by migrations (real vehicles) and the dev seed.
 */

export type Body = 'suv' | 'sedan' | 'hatch' | 'wagon' | 'naked-bike';
export type IconSpec = {
  body: Body;
  /** main paint */
  color: string;
  /** model details */
  details?: (
    | 'roof-rails'
    | 'chrome-grille'
    | 'side-step'
    | 'skid-plate'
    | 'round-light'
    | 'led-light'
    | 'round-tank'
  )[];
};

const INK = '#1f2937';
const GLASS = '#bfe3f5';
const TYRE = '#2b2b2b';
const RIM = '#d7dbe0';

const wheel = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${TYRE}" stroke="${INK}" stroke-width="3"/>` +
  `<circle cx="${x}" cy="${y}" r="${Math.round(r * 0.45)}" fill="${RIM}" stroke="${INK}" stroke-width="2"/>` +
  `<circle cx="${x}" cy="${y}" r="2.5" fill="${INK}"/>`;

const shadow = `<ellipse cx="100" cy="108" rx="86" ry="7" fill="#000" opacity=".12"/>`;

/** Light/dark-agnostic: no background, readable on both. */
function frame(inner: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" stroke-linejoin="round" stroke-linecap="round">${shadow}${inner}</svg>`;
}

const CARS: Record<
  Exclude<Body, 'naked-bike'>,
  {
    body: string;
    glass: string;
    pillar: number;
    wheels: [number, number, number];
  }
> = {
  suv: {
    body: 'M18,86 Q16,62 32,60 L58,58 L74,32 Q78,28 86,28 L152,28 Q162,28 166,38 L176,58 Q186,61 186,74 L186,86 Z',
    glass: 'M80,34 L150,34 Q156,34 159,40 L166,56 L66,56 Z',
    pillar: 114,
    wheels: [54, 150, 18],
  },
  sedan: {
    body: 'M14,86 Q12,68 28,66 L60,62 L80,42 Q86,38 94,38 L136,38 Q144,38 150,44 L166,62 L184,66 Q190,68 190,80 L190,86 Z',
    glass: 'M88,44 L134,44 Q140,44 144,50 L156,61 L72,62 Z',
    pillar: 112,
    wheels: [50, 154, 16],
  },
  hatch: {
    body: 'M16,86 Q14,66 30,64 L58,60 L76,38 Q82,34 90,34 L148,34 Q158,34 162,44 L172,62 Q182,65 182,78 L182,86 Z',
    glass: 'M84,40 L146,40 Q153,40 156,47 L163,60 L66,60 Z',
    pillar: 118,
    wheels: [50, 148, 16],
  },
  wagon: {
    body: 'M14,86 Q12,66 28,64 L56,60 L74,38 Q80,34 88,34 L170,34 Q178,34 180,42 L184,62 Q190,66 190,80 L190,86 Z',
    glass: 'M82,40 L168,40 Q173,40 174,46 L176,60 L64,60 Z',
    pillar: 122,
    wheels: [50, 158, 16],
  },
};

function car(spec: IconSpec & { body: Exclude<Body, 'naked-bike'> }) {
  const c = CARS[spec.body];
  const d = new Set(spec.details ?? []);
  const [wx1, wx2, wr] = c.wheels;
  const parts: string[] = [];
  if (d.has('roof-rails'))
    parts.push(
      `<path d="M86,22 L152,22" stroke="${INK}" stroke-width="4"/><path d="M92,22 L92,28 M146,22 L146,28" stroke="${INK}" stroke-width="3"/>`,
    );
  parts.push(
    `<path d="${c.body}" fill="${spec.color}" stroke="${INK}" stroke-width="3"/>`,
  );
  // belt line highlight
  parts.push(
    `<path d="M30,70 L180,70" stroke="#fff" stroke-width="3" opacity=".35"/>`,
  );
  parts.push(
    `<path d="${c.glass}" fill="${GLASS}" stroke="${INK}" stroke-width="3"/>`,
  );
  parts.push(
    `<path d="M${c.pillar},${spec.body === 'sedan' ? 44 : 36} L${c.pillar},60" stroke="${INK}" stroke-width="4"/>`,
  );
  // door line + handle
  parts.push(
    `<path d="M${c.pillar},62 L${c.pillar},84" stroke="${INK}" stroke-width="2" opacity=".6"/>`,
  );
  parts.push(
    `<rect x="${c.pillar + 8}" y="66" width="10" height="3" rx="1.5" fill="${INK}" opacity=".7"/>`,
  );
  // head & tail lights (facing right)
  parts.push(
    `<path d="M176,66 q8,0 9,8 l-9,0 z" fill="#fff6c2" stroke="${INK}" stroke-width="2"/>`,
  );
  parts.push(
    `<rect x="15" y="68" width="7" height="8" rx="2" fill="#e5484d" stroke="${INK}" stroke-width="2"/>`,
  );
  if (d.has('chrome-grille'))
    parts.push(
      `<path d="M182,76 L186,76 M181,80 L186,80" stroke="#e6e9ec" stroke-width="2.5"/>`,
    );
  if (d.has('side-step'))
    parts.push(
      `<rect x="72" y="86" width="60" height="5" rx="2.5" fill="#9aa3ad" stroke="${INK}" stroke-width="2"/>`,
    );
  if (d.has('skid-plate'))
    parts.push(
      `<path d="M170,86 L188,86 L184,92 L168,92 Z" fill="#c9ced4" stroke="${INK}" stroke-width="2"/>`,
    );
  // dark lower trim so wheels read as arches
  parts.push(`<path d="M18,84 L186,84" stroke="${INK}" stroke-width="3"/>`);
  parts.push(wheel(wx1, 88, wr), wheel(wx2, 88, wr));
  return frame(parts.join(''));
}

function bike(spec: IconSpec) {
  const d = new Set(spec.details ?? []);
  const round = d.has('round-tank');
  const tank = round
    ? `<ellipse cx="102" cy="52" rx="24" ry="13" fill="${spec.color}" stroke="${INK}" stroke-width="3"/>`
    : `<path d="M80,58 L90,40 L122,38 L132,50 L120,62 Z" fill="${spec.color}" stroke="${INK}" stroke-width="3"/>`;
  const light = d.has('led-light')
    ? `<path d="M152,40 L166,36 L168,50 L154,52 Z" fill="#fff6c2" stroke="${INK}" stroke-width="2.5"/>`
    : `<circle cx="160" cy="46" r="9" fill="#fff6c2" stroke="${INK}" stroke-width="2.5"/>`;
  return frame(
    [
      wheel(46, 86, 20),
      wheel(154, 86, 20),
      // frame, swingarm, fork
      `<path d="M46,86 L92,74 L132,66" stroke="${INK}" stroke-width="5" fill="none"/>`,
      `<path d="M154,86 L146,44" stroke="#9aa3ad" stroke-width="6"/><path d="M154,86 L146,44" stroke="${INK}" stroke-width="2" fill="none"/>`,
      // engine block
      `<rect x="86" y="64" width="34" height="22" rx="5" fill="#6b7280" stroke="${INK}" stroke-width="3"/>`,
      // exhaust
      `<path d="M96,86 Q80,96 54,92" stroke="#c9ced4" stroke-width="6" fill="none"/><path d="M96,86 Q80,96 54,92" stroke="${INK}" stroke-width="1.5" fill="none"/>`,
      // seat + tail
      `<path d="M50,52 Q62,48 82,52 L80,58 L56,60 Z" fill="#2f2f2f" stroke="${INK}" stroke-width="3"/>`,
      `<path d="M40,54 L52,50 L56,60 L44,62 Z" fill="${spec.color}" stroke="${INK}" stroke-width="3"/>`,
      tank,
      // handlebar
      `<path d="M134,36 L148,40" stroke="${INK}" stroke-width="4"/>`,
      light,
    ].join(''),
  );
}

export function vehicleIcon(spec: IconSpec): string {
  return spec.body === 'naked-bike'
    ? bike(spec)
    : car(spec as IconSpec & { body: Exclude<Body, 'naked-bike'> });
}

/** The family's real vehicles (names as imported from Auto.xlsx), stylized from the real models. */
export const REAL_VEHICLE_ICONS: Record<string, IconSpec> = {
  'Pajero Sport': {
    body: 'suv',
    color: '#4a5d70',
    details: ['roof-rails', 'chrome-grille', 'side-step'],
  }, // Mitsubishi Pajero Sport II
  'Chevrolet Aveo': { body: 'sedan', color: '#b8323a' }, // Aveo T300 sedan
  'CFMOTO 250NK': {
    body: 'naked-bike',
    color: '#e8742a',
    details: ['led-light'],
  }, // angular naked, LED headlight
  'Opel Astra': { body: 'wagon', color: '#2f6fb0' }, // Astra Sports Tourer
  Bandit: {
    body: 'naked-bike',
    color: '#a62b2b',
    details: ['round-light', 'round-tank'],
  }, // classic naked: round light & tank
  'Renault Duster': {
    body: 'suv',
    color: '#c79a3a',
    details: ['skid-plate', 'roof-rails'],
  },
  'Renault Sandero': { body: 'hatch', color: '#f2f2ef' }, // white (from the sheet)
};

/** Fallback for vehicles without an icon. */
export const defaultVehicleIcon = (kind: string) =>
  vehicleIcon(
    kind === 'moto'
      ? { body: 'naked-bike', color: '#64748b' }
      : { body: 'hatch', color: '#64748b' },
  );

/** <img src> for a stored SVG (rendering as an image keeps any script in the SVG inert). */
export const svgDataUri = (svg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
