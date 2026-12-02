import type { ReactionType, SectorId } from '../shared/types.js';

export interface DemoBotPersona {
  name: string;
  startupName: string;
  tagline: string;
  sector: SectorId;
  accent: string;
  bg: string;
  motif: 'bridge' | 'prism' | 'leaf' | 'orbit' | 'pulse' | 'spark' | 'grid' | 'compass';
}

const DEMO_PERSONAS: DemoBotPersona[] = [
  {
    name: 'Chloe Park',
    startupName: 'MannaFlow',
    tagline: 'Zero-friction community hospitality & shared table OS',
    sector: 'community',
    accent: '#8C1515',
    bg: '#FDF7F2',
    motif: 'bridge',
  },
  {
    name: 'Daniel Kim',
    startupName: 'Koinonia AI',
    tagline: 'Autonomous matching engine for small-group mentorship',
    sector: 'ai',
    accent: '#1E3A5F',
    bg: '#F3F7FB',
    motif: 'orbit',
  },
  {
    name: 'Hannah Chen',
    startupName: 'Redwood Ledger',
    tagline: 'Transparent impact treasury for Bay Area micro-funds',
    sector: 'fintech',
    accent: '#B47B1B',
    bg: '#FDFBF3',
    motif: 'prism',
  },
  {
    name: 'Marcus Lee',
    startupName: 'PaloVerde Bio',
    tagline: 'Precision sleep & circadian recovery for founder longevity',
    sector: 'health',
    accent: '#1D5E46',
    bg: '#F2FAF6',
    motif: 'pulse',
  },
  {
    name: 'Rachel Cho',
    startupName: 'Solstice Grid',
    tagline: 'Neighborhood micro-solar storage & clean energy sharing',
    sector: 'climate',
    accent: '#A8421B',
    bg: '#FEF6F1',
    motif: 'leaf',
  },
  {
    name: 'Ethan Wu',
    startupName: 'CampusCraft',
    tagline: 'Peer-powered AI study studio for grad researchers',
    sector: 'edtech',
    accent: '#2D4F6C',
    bg: '#F4F7FA',
    motif: 'compass',
  },
  {
    name: 'Grace Shin',
    startupName: 'BistroLoop',
    tagline: 'Surplus artisan bakery drops across Peninsula neighborhoods',
    sector: 'consumer',
    accent: '#8C1515',
    bg: '#FBF5F4',
    motif: 'spark',
  },
  {
    name: 'Noah Patel',
    startupName: 'SandHill Ops',
    tagline: 'One-click board deck & Cap Table telemetry for seed founders',
    sector: 'enterprise',
    accent: '#2B2623',
    bg: '#F7F5F2',
    motif: 'grid',
  },
];

export function generateProceduralSvgLogo(persona: DemoBotPersona): string {
  const { accent, bg, motif, startupName } = persona;
  const initials = startupName
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  let shape = '';
  switch (motif) {
    case 'bridge':
      shape = `
        <path d="M 48 160 Q 150 58 252 160" fill="none" stroke="${accent}" stroke-width="14" stroke-linecap="round"/>
        <line x1="76" y1="160" x2="224" y2="160" stroke="${accent}" stroke-width="10" stroke-linecap="round"/>
        <line x1="112" y1="116" x2="112" y2="160" stroke="#C99A42" stroke-width="7" stroke-linecap="round"/>
        <line x1="150" y1="104" x2="150" y2="160" stroke="#C99A42" stroke-width="7" stroke-linecap="round"/>
        <line x1="188" y1="116" x2="188" y2="160" stroke="#C99A42" stroke-width="7" stroke-linecap="round"/>
      `;
      break;
    case 'orbit':
      shape = `
        <circle cx="150" cy="116" r="24" fill="${accent}"/>
        <ellipse cx="150" cy="116" rx="84" ry="30" transform="rotate(-24 150 116)" fill="none" stroke="#C99A42" stroke-width="8"/>
        <ellipse cx="150" cy="116" rx="84" ry="30" transform="rotate(24 150 116)" fill="none" stroke="${accent}" stroke-width="6" stroke-dasharray="10 8"/>
        <circle cx="218" cy="88" r="10" fill="#C99A42"/>
      `;
      break;
    case 'prism':
      shape = `
        <polygon points="150,42 224,164 76,164" fill="none" stroke="${accent}" stroke-width="12" stroke-linejoin="round"/>
        <polygon points="150,76 196,154 104,154" fill="${accent}" fill-opacity="0.16" stroke="#C99A42" stroke-width="6"/>
        <circle cx="150" cy="126" r="12" fill="${accent}"/>
      `;
      break;
    case 'pulse':
      shape = `
        <rect x="64" y="54" width="172" height="124" rx="28" fill="none" stroke="${accent}" stroke-width="10"/>
        <polyline points="82,116 116,116 132,78 154,154 174,98 188,116 218,116" fill="none" stroke="#C99A42" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      `;
      break;
    case 'leaf':
      shape = `
        <path d="M 88 164 C 82 92 132 48 214 54 C 216 128 172 174 88 164 Z" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="11" stroke-linejoin="round"/>
        <path d="M 88 164 Q 146 114 202 64" fill="none" stroke="#C99A42" stroke-width="8" stroke-linecap="round"/>
      `;
      break;
    case 'compass':
      shape = `
        <circle cx="150" cy="114" r="64" fill="none" stroke="${accent}" stroke-width="10"/>
        <polygon points="150,64 170,114 150,164 130,114" fill="${accent}" fill-opacity="0.85"/>
        <circle cx="150" cy="114" r="10" fill="${bg}"/>
      `;
      break;
    case 'spark':
      shape = `
        <path d="M 150 42 L 168 96 L 222 114 L 168 132 L 150 186 L 132 132 L 78 114 L 132 96 Z" fill="${accent}" fill-opacity="0.15" stroke="${accent}" stroke-width="10" stroke-linejoin="round"/>
        <circle cx="150" cy="114" r="16" fill="#C99A42"/>
      `;
      break;
    default:
      shape = `
        <rect x="76" y="54" width="66" height="56" rx="10" fill="${accent}"/>
        <rect x="158" y="54" width="66" height="56" rx="10" fill="#C99A42"/>
        <rect x="76" y="124" width="66" height="50" rx="10" fill="#C99A42" fill-opacity="0.35" stroke="${accent}" stroke-width="5"/>
        <rect x="158" y="124" width="66" height="50" rx="10" fill="${accent}" fill-opacity="0.2" stroke="${accent}" stroke-width="5"/>
      `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220" width="300" height="220">
    <rect width="300" height="220" rx="18" fill="${bg}"/>
    ${shape}
    <text x="150" y="204" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="16" letter-spacing="3" fill="${accent}">${initials}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function pickDemoPersonas(existingNames: Set<string>, count: number): DemoBotPersona[] {
  const available = DEMO_PERSONAS.filter((p) => !existingNames.has(p.name));
  const picked: DemoBotPersona[] = [];
  for (let i = 0; i < count; i++) {
    if (i < available.length) {
      picked.push(available[i]);
    } else {
      const base = DEMO_PERSONAS[i % DEMO_PERSONAS.length];
      picked.push({
        ...base,
        name: `${base.name.split(' ')[0]} #${existingNames.size + i + 1}`,
        startupName: `${base.startupName} Labs`,
      });
    }
  }
  return picked;
}

export function pickRandomReaction(): ReactionType {
  const pool: ReactionType[] = ['10x', 'unicorn', 'termsheet', 'pivot'];
  return pool[Math.floor(Math.random() * pool.length)];
}

export function pickRandomDebateReaction(): ReactionType {
  const pool: ReactionType[] = ['agree', 'popcorn', 'coup', 'conflict'];
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Deterministic-feeling yet lively shuffle for bot ballots & guesses.
 */
export function shuffleCopy<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
