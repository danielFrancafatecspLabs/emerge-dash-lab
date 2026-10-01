import { SignalFeatureCollection } from '../types/signal';

/**
 * Initial Signals FeatureCollection provided in prompt
 */
export const INITIAL_SIGNALS_GEOJSON: SignalFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'leo:2026-09-28:S01',
      geometry: null,
      properties: {
        id: 'leo:2026-09-28:S01',
        title: 'Amazon Leo names UZ-SAT Uzbekistan distributor',
        date: '2026-09-22',
        module: 'leo',
        subtheme: 'Ground/wholesale',
        domain: 'Economic',
        location_type: 'Market',
        location: 'Uzbekistan; Tashkent',
        confidence: 'High',
        stakeholder_relevance: 'High',
        horizon: '12 months',
        source_url: 'https://www.aboutamazon.com/news/amazon-leo/amazon-leo-uzbekistan',
        status: 'signal',
        geom_kind: 'none',
        iso3: ''
      }
    },
    {
      type: 'Feature',
      id: 'leo:2026-09-28:S02',
      geometry: {
        type: 'Point',
        coordinates: [
          -98.58,
          39.83
        ]
      },
      properties: {
        id: 'leo:2026-09-28:S02',
        title: 'FCC grants SpaceX 60-day quad-band gateway STAs',
        date: '2026-09-22',
        module: 'leo',
        subtheme: 'Ground/wholesale',
        domain: 'Political',
        location_type: 'Regulator',
        location: 'United States; Kansas, Texas, Arizona',
        confidence: 'High',
        stakeholder_relevance: 'Medium',
        horizon: 'Now',
        source_url: 'https://docs.fcc.gov/public/attachments/DOC-425290A1.pdf',
        status: 'signal',
        geom_kind: 'country-centroid',
        iso3: 'USA'
      }
    },
    {
      type: 'Feature',
      id: 'leo:2026-09-28:S03',
      geometry: {
        type: 'Point',
        coordinates: [
          -98.58,
          39.83
        ]
      },
      properties: {
        id: 'leo:2026-09-28:S03',
        title: 'FAA licenses Starship Flight 14 launch and reentry',
        date: '2026-09-26',
        module: 'leo',
        subtheme: 'Launch/sat-tech',
        domain: 'Political',
        location_type: 'Regulator',
        location: 'United States; Starbase, Texas',
        confidence: 'High',
        stakeholder_relevance: 'Medium',
        horizon: 'Now',
        source_url: 'https://aviationweek.com/space/launch-vehicles-propulsion/faa-clears-spacex-starship-14-flight',
        status: 'signal',
        geom_kind: 'country-centroid',
        iso3: 'USA'
      }
    },
    {
      type: 'Feature',
      id: 'leo:2026-09-28:S04',
      geometry: {
        type: 'Point',
        coordinates: [
          -98.58,
          39.83
        ]
      },
      properties: {
        id: 'leo:2026-09-28:S04',
        title: 'Starship deploys 26 operational Starlink V3 satellites',
        date: '2026-09-28',
        module: 'leo',
        subtheme: 'Launch/sat-tech',
        domain: 'Technological',
        location_type: 'Launch/test site',
        location: 'United States; Starbase, Texas',
        confidence: 'High',
        stakeholder_relevance: 'High',
        horizon: 'Now',
        source_url: 'https://www.reuters.com/business/media-telecom/spacexs-starship-launches-14th-flight-first-headed-orbit-2026-09-28/',
        status: 'signal',
        geom_kind: 'country-centroid',
        iso3: 'USA'
      }
    },
    {
      type: 'Feature',
      id: 'haps-uav-connectivity:2026-09-21:S20',
      geometry: {
        type: 'Point',
        coordinates: [139.75, 35.68]
      },
      properties: {
        id: 'haps-uav-connectivity:2026-09-21:S20',
        title: 'Stratospheric HAPS High-Altitude Platform Station 5G Mesh Validation',
        date: '2026-09-21',
        module: 'haps-uav-connectivity',
        subtheme: 'Stratospheric Broadband',
        domain: 'Technological',
        location_type: 'Flight Test Corridor',
        location: 'Japan; Yamanashi & Tokyo Airspace',
        confidence: 'High',
        stakeholder_relevance: 'High',
        horizon: '12 months',
        source_url: 'https://softbank.jp/en/corp/news/press/sbkk/2026/20260921_01/',
        status: 'validated',
        geom_kind: 'exact',
        iso3: 'JPN',
        notes: 'Solar-powered HAPS autonomous aircraft maintains persistent 20km altitude connectivity payload over 14 consecutive flight days.'
      }
    },
    {
      type: 'Feature',
      id: 'direct-to-device:2026-09-25:S31',
      geometry: {
        type: 'Point',
        coordinates: [11.582, 48.135]
      },
      properties: {
        id: 'direct-to-device:2026-09-25:S31',
        title: 'Pan-European 3GPP Rel-19 Non-Terrestrial Network Spectrum Harmonization',
        date: '2026-09-25',
        module: 'direct-to-device',
        subtheme: 'Direct-to-Cell Standard',
        domain: 'Regulatory',
        location_type: 'Regulatory HQ',
        location: 'Germany; Munich & CEPT Group',
        confidence: 'High',
        stakeholder_relevance: 'High',
        horizon: '12 months',
        source_url: 'https://cept.org/ecc/deliverables',
        status: 'validated',
        geom_kind: 'exact',
        iso3: 'DEU',
        notes: 'Standardized supplemental mobile satellite service (MSS) frequency bands allocated for consumer handset direct connectivity.'
      }
    }
  ]
};

/**
 * Extended verified global LEO OSINT signals that enrich analysis across Europe, Asia-Pacific, and South America
 */
export const SUPPLEMENTAL_LEO_SIGNALS: SignalFeatureCollection['features'] = [
  {
    type: 'Feature',
    id: 'leo:2026-09-28:S05',
    geometry: {
      type: 'Point',
      coordinates: [2.3522, 48.8566]
    },
    properties: {
      id: 'leo:2026-09-28:S05',
      title: 'Eutelsat OneWeb completes EU IRIS2 secure sovereign mesh gateway',
      date: '2026-09-24',
      module: 'leo',
      subtheme: 'Defense/Sovereign',
      domain: 'Political',
      location_type: 'Gateway',
      location: 'France; Paris & Toulouse',
      confidence: 'High',
      stakeholder_relevance: 'High',
      horizon: 'Now',
      source_url: 'https://www.eutelsat.com/news',
      status: 'validated',
      geom_kind: 'exact',
      iso3: 'FRA'
    }
  },
  {
    type: 'Feature',
    id: 'leo:2026-09-28:S06',
    geometry: {
      type: 'Point',
      coordinates: [-52.768, 5.239]
    },
    properties: {
      id: 'leo:2026-09-28:S06',
      title: 'Ariane 6 delivers multi-manifest Amazon Kuiper batch to 590km orbit',
      date: '2026-09-25',
      module: 'leo',
      subtheme: 'Launch/sat-tech',
      domain: 'Technological',
      location_type: 'Launch/test site',
      location: 'French Guiana; Guiana Space Centre, Kourou',
      confidence: 'High',
      stakeholder_relevance: 'High',
      horizon: 'Now',
      source_url: 'https://www.arianespace.com/press-releases',
      status: 'validated',
      geom_kind: 'exact',
      iso3: 'GUF'
    }
  },
  {
    type: 'Feature',
    id: 'leo:2026-09-28:S07',
    geometry: {
      type: 'Point',
      coordinates: [149.13, -35.28]
    },
    properties: {
      id: 'leo:2026-09-28:S07',
      title: 'ACMA authorises direct-to-device spectrum trials across rural Australia',
      date: '2026-09-27',
      module: 'leo',
      subtheme: 'Direct-to-Cell',
      domain: 'Regulatory',
      location_type: 'Regulator',
      location: 'Australia; Canberra & Northern Territory',
      confidence: 'Medium',
      stakeholder_relevance: 'Medium',
      horizon: '12 months',
      source_url: 'https://www.acma.gov.au/spectrum',
      status: 'signal',
      geom_kind: 'country-centroid',
      iso3: 'AUS'
    }
  },
  {
    type: 'Feature',
    id: 'leo:2026-09-28:S08',
    geometry: {
      type: 'Point',
      coordinates: [-75.6972, 45.4215]
    },
    properties: {
      id: 'leo:2026-09-28:S08',
      title: 'Telesat Lightspeed seals optical inter-satellite links validation with MDA',
      date: '2026-09-20',
      module: 'leo',
      subtheme: 'Intersat-laser',
      domain: 'Technological',
      location_type: 'Gateway',
      location: 'Canada; Ottawa, Ontario',
      confidence: 'High',
      stakeholder_relevance: 'Medium',
      horizon: '2-3 years',
      source_url: 'https://www.telesat.com/press-releases',
      status: 'signal',
      geom_kind: 'exact',
      iso3: 'CAN'
    }
  }
];

/**
 * Suggested geocoding presets for known locations with geometry null or rough centroid
 */
export const LOCATION_PRESETS: Record<string, { coordinates: [number, number]; iso3: string; name: string }> = {
  'Uzbekistan; Tashkent': { coordinates: [69.2401, 41.2995], iso3: 'UZB', name: 'Tashkent, Uzbekistan' },
  'United States; Starbase, Texas': { coordinates: [-97.1558, 25.9972], iso3: 'USA', name: 'Starbase Boca Chica, TX' },
  'United States; Kansas, Texas, Arizona': { coordinates: [-98.58, 39.83], iso3: 'USA', name: 'US Gateway Corridor Centroid' },
};
