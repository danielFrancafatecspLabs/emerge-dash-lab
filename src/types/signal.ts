/**
 * Signal Strategic Dashboard OSINT Types & Constants
 */

export interface SignalProperties {
  id: string;
  title: string;
  date: string;
  module: string;
  module_slug?: string;
  subtheme: string;
  domain: string;
  location_type: string;
  location: string;
  confidence: 'High' | 'Medium' | 'Low' | string;
  stakeholder_relevance: 'High' | 'Medium' | 'Low' | string;
  horizon: 'Now' | '12 months' | '2-3 years' | 'Long-term' | string;
  source_url: string;
  status: 'signal' | 'validated' | 'escalated' | 'archived' | string;
  geom_kind: 'country-centroid' | 'exact' | 'region' | 'none' | string;
  iso3: string;
  Details?: string;
  Implication?: string;
  details?: string;
  implication?: string;
  notes?: string;
  tags?: string[];
}

export interface SignalGeometry {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface SignalFeature {
  type: 'Feature';
  id: string;
  geometry: SignalGeometry | null;
  properties: SignalProperties;
}

export interface SignalFeatureCollection {
  type: 'FeatureCollection';
  features: SignalFeature[];
}

/**
 * Derives the module name from the signal's module property,
 * falling back to the first part before ':' in the ID property if omitted.
 */
export function extractSignalModule(
  signal: SignalFeature | { id?: string; properties?: { id?: string; module?: string; module_slug?: string } }
): string {
  if (signal.properties?.module) {
    return signal.properties.module.trim();
  }
  const fullId = signal.id || signal.properties?.id || '';
  if (fullId && fullId.includes(':')) {
    return fullId.split(':')[0].trim();
  }
  return 'general';
}

export type ViewTab = 'map' | 'graph' | 'registry' | 'matrix' | 'briefing';

export interface FilterState {
  searchQuery: string;
  modules: string[];
  domains: string[];
  horizons: string[];
  relevanceLevels: string[];
  confidenceLevels: string[];
  locationTypes: string[];
  geoStatus: 'all' | 'geocoded' | 'unmapped' | 'country-centroid';
  startDate: string;
  endDate: string;
}

export const DOMAIN_COLORS: Record<string, { bg: string; text: string; border: string; hex: string }> = {
  Technological: { bg: 'bg-cyan-950/40', text: 'text-cyan-400', border: 'border-cyan-800/60', hex: '#06b6d4' },
  Economic: { bg: 'bg-emerald-950/40', text: 'text-emerald-400', border: 'border-emerald-800/60', hex: '#10b981' },
  Political: { bg: 'bg-amber-950/40', text: 'text-amber-400', border: 'border-amber-800/60', hex: '#f59e0b' },
  Social: { bg: 'bg-fuchsia-950/40', text: 'text-fuchsia-400', border: 'border-fuchsia-800/60', hex: '#d946ef' },
  Regulatory: { bg: 'bg-indigo-950/40', text: 'text-indigo-400', border: 'border-indigo-800/60', hex: '#6366f1' },
  Military: { bg: 'bg-rose-950/40', text: 'text-rose-400', border: 'border-rose-800/60', hex: '#f43f5e' },
  Infrastructure: { bg: 'bg-violet-950/40', text: 'text-violet-400', border: 'border-violet-800/60', hex: '#8b5cf6' },
  Environmental: { bg: 'bg-teal-950/40', text: 'text-teal-400', border: 'border-teal-800/60', hex: '#14b8a6' },
};

/**
 * Returns matching domain styling for any domain value contained in the GeoJSON signal properties.
 * If an unexpected or custom domain is encountered, falls back to a deterministic color from the palette.
 */
export function getDomainColor(domain: string): { bg: string; text: string; border: string; hex: string } {
  const trimmed = (domain || '').trim();
  if (DOMAIN_COLORS[trimmed]) {
    return DOMAIN_COLORS[trimmed];
  }
  const dynamicPalette = [
    { bg: 'bg-cyan-950/40', text: 'text-cyan-400', border: 'border-cyan-800/60', hex: '#06b6d4' },
    { bg: 'bg-emerald-950/40', text: 'text-emerald-400', border: 'border-emerald-800/60', hex: '#10b981' },
    { bg: 'bg-amber-950/40', text: 'text-amber-400', border: 'border-amber-800/60', hex: '#f59e0b' },
    { bg: 'bg-fuchsia-950/40', text: 'text-fuchsia-400', border: 'border-fuchsia-800/60', hex: '#d946ef' },
    { bg: 'bg-indigo-950/40', text: 'text-indigo-400', border: 'border-indigo-800/60', hex: '#6366f1' },
    { bg: 'bg-teal-950/40', text: 'text-teal-400', border: 'border-teal-800/60', hex: '#14b8a6' },
    { bg: 'bg-rose-950/40', text: 'text-rose-400', border: 'border-rose-800/60', hex: '#f43f5e' },
  ];
  let hash = 0;
  for (let i = 0; i < trimmed.length; i++) {
    hash = (hash << 5) - hash + trimmed.charCodeAt(i);
  }
  const idx = Math.abs(hash) % dynamicPalette.length;
  return dynamicPalette[idx];
}

export const RELEVANCE_COLORS: Record<string, string> = {
  High: 'text-rose-400',
  Medium: 'text-amber-400',
  Low: 'text-slate-400',
};

export const CONFIDENCE_COLORS: Record<string, string> = {
  High: 'text-emerald-400',
  Medium: 'text-sky-400',
  Low: 'text-slate-400',
};
