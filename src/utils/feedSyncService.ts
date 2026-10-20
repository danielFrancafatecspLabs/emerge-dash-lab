import { SignalFeatureCollection, WatchlistCollection } from '../types/signal';
import { GraphData } from '../types/graph';

export type FeedSourceType = 'url' | 'local-file' | 'local-folder' | 'manual';
export type SyncMode = 'replace' | 'merge';

export interface FeedSyncConfig {
  sourceType: FeedSourceType;
  url: string;
  intervalSeconds: number; // 0 = manual
  mode: SyncMode;
  autoSyncEnabled: boolean;
}

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'success' | 'error';
  lastSyncTime: Date | null;
  lastSource: string;
  itemCount: number;
  errorMessage: string | null;
  hasChanged: boolean;
}

export type SyncDataset = 'signals' | 'watchlist';

type SyncCollection = SignalFeatureCollection | WatchlistCollection;

// In-memory file bindings are isolated by dataset so Signals and Watchlist can poll independently.
const activeFileHandles: Record<SyncDataset, FileSystemFileHandle | null> = { signals: null, watchlist: null };
const lastKnownFileTimestamps: Record<SyncDataset, number> = { signals: 0, watchlist: 0 };
let lastContentFingerprint: string = '';

// Quick string hash for change detection
export function computeFingerprint(data: any): string {
  try {
    const str = typeof data === 'string' ? data : JSON.stringify(data);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return `${hash}_${str.length}`;
  } catch {
    return `${Date.now()}`;
  }
}

export function setContentFingerprint(data: any): void {
  lastContentFingerprint = computeFingerprint(data);
}

// Fetch GeoJSON from an HTTP endpoint / public directory
export async function fetchGeoJsonFromUrl(url: string): Promise<{ data: SignalFeatureCollection; changed: boolean }> {
  // Add cache buster timestamp to ensure fresh reads from server
  const cacheBuster = `_t=${Date.now()}`;
  const fetchUrl = url.includes('?') ? `${url}&${cacheBuster}` : `${url}?${cacheBuster}`;

  const response = await fetch(fetchUrl, {
    headers: {
      Accept: 'application/geo+json, application/json',
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const raw = await response.json();
  if (!raw || raw.type !== 'FeatureCollection' || !Array.isArray(raw.features)) {
    throw new Error('Invalid GeoJSON: Expected a FeatureCollection with a features array.');
  }

  const fingerprint = computeFingerprint(raw);
  const changed = fingerprint !== lastContentFingerprint;
  lastContentFingerprint = fingerprint;

  return { data: raw as SignalFeatureCollection, changed };
}

let lastGraphFingerprint: string = '';

let lastWatchlistFingerprint: string = '';

/** Fetch the generated vault watchlist with the same no-cache semantics as the signal feed. */
export async function fetchWatchlistFromUrl(
  url: string = '/data/watchlist.json'
): Promise<{ data: WatchlistCollection; changed: boolean }> {
  const cacheBuster = `_t=${Date.now()}`;
  const fetchUrl = url.includes('?') ? `${url}&${cacheBuster}` : `${url}?${cacheBuster}`;
  const response = await fetch(fetchUrl, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const raw = await response.json();
  if (!raw || raw.type !== 'WatchlistCollection' || !Array.isArray(raw.items)) {
    throw new Error('Invalid watchlist JSON: Expected a WatchlistCollection with an items array.');
  }

  const fingerprint = computeFingerprint(raw);
  const changed = fingerprint !== lastWatchlistFingerprint;
  lastWatchlistFingerprint = fingerprint;
  return { data: raw as WatchlistCollection, changed };
}

function validateCollection(dataset: SyncDataset, data: unknown): data is SyncCollection {
  if (!data || typeof data !== 'object') return false;
  if (dataset === 'signals') {
    return (data as SignalFeatureCollection).type === 'FeatureCollection' && Array.isArray((data as SignalFeatureCollection).features);
  }
  return (data as WatchlistCollection).type === 'WatchlistCollection' && Array.isArray((data as WatchlistCollection).items);
}

// Fetch Graph JSON from an HTTP endpoint / public directory
export async function fetchGraphFromUrl(url: string = '/data/graph.json'): Promise<{ data: GraphData; changed: boolean }> {
  const cacheBuster = `_t=${Date.now()}`;
  const fetchUrl = url.includes('?') ? `${url}&${cacheBuster}` : `${url}?${cacheBuster}`;

  const response = await fetch(fetchUrl, {
    headers: {
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const raw = await response.json();
  if (!raw || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
    throw new Error('Invalid Graph JSON: Expected an object with nodes and edges arrays.');
  }

  const fingerprint = computeFingerprint(raw);
  const changed = fingerprint !== lastGraphFingerprint;
  lastGraphFingerprint = fingerprint;

  return { data: raw as GraphData, changed };
}

// Check if modern File System Access API is supported
export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && 'showOpenFilePicker' in window;
}

/** Pick a locally shared Signals GeoJSON or Watchlist JSON file. */
export async function pickLocalDatasetFile(dataset: SyncDataset): Promise<{ fileName: string; data: SyncCollection }> {
  if (!isFileSystemAccessSupported()) {
    throw new Error('The File System Access API is not supported in this browser. Please use the URL sync option or upload manually.');
  }

  const [handle] = await (window as any).showOpenFilePicker({
    types: [
      {
        description: dataset === 'signals' ? 'GeoJSON Signal Feed' : 'Watchlist JSON Feed',
        accept: {
          ...(dataset === 'signals' ? { 'application/geo+json': ['.geojson'] } : {}),
          'application/json': ['.json'],
        },
      },
    ],
    multiple: false,
  });

  activeFileHandles[dataset] = handle;
  const file = await handle.getFile();
  lastKnownFileTimestamps[dataset] = file.lastModified;

  const text = await file.text();
  const json = JSON.parse(text);

  if (!validateCollection(dataset, json)) {
    throw new Error(dataset === 'signals'
      ? 'Selected file does not appear to be a valid GeoJSON FeatureCollection.'
      : 'Selected file does not appear to be a WatchlistCollection with an items array.');
  }

  if (dataset === 'signals') lastContentFingerprint = computeFingerprint(json);
  else lastWatchlistFingerprint = computeFingerprint(json);
  return { fileName: file.name, data: json };
}

/** Poll a selected local file, without affecting the other dashboard dataset. */
export async function pollLocalDatasetFile(dataset: SyncDataset): Promise<{ data: SyncCollection | null; changed: boolean } | null> {
  const activeFileHandle = activeFileHandles[dataset];
  if (!activeFileHandle) return null;

  try {
    const file = await activeFileHandle.getFile();
    // Fast path: if file modification timestamp hasn't changed, skip parsing
    if (file.lastModified === lastKnownFileTimestamps[dataset]) {
      return { data: null, changed: false };
    }

    lastKnownFileTimestamps[dataset] = file.lastModified;
    const text = await file.text();
    const json = JSON.parse(text);

    if (!validateCollection(dataset, json)) {
      throw new Error(`Local ${dataset} file has an invalid collection structure.`);
    }
    const fingerprint = computeFingerprint(json);
    const changed = dataset === 'signals' ? fingerprint !== lastContentFingerprint : fingerprint !== lastWatchlistFingerprint;
    if (dataset === 'signals') lastContentFingerprint = fingerprint;
    else lastWatchlistFingerprint = fingerprint;

    return { data: json, changed };
  } catch (err: any) {
    throw new Error(`Failed to read local file handle: ${err?.message || err}`);
  }
}

/** Pick a local folder and bind the matching Signals or Watchlist dataset file within it. */
export async function pickLocalDatasetFolder(dataset: SyncDataset): Promise<{ folderName: string; fileName: string; data: SyncCollection }> {
  if (typeof window === 'undefined' || !('showDirectoryPicker' in window)) {
    throw new Error('Directory access is not supported in this browser. Please use the URL or File picker.');
  }

  const dirHandle = await (window as any).showDirectoryPicker({
    mode: 'read',
  });
  // Prefer the conventional filename, otherwise accept a compatible extension.
  let candidateFileHandle: FileSystemFileHandle | null = null;
  let candidateName = '';

  for await (const entry of (dirHandle as any).values()) {
    if (entry.kind === 'file') {
      const name = entry.name.toLowerCase();
      const isCandidate = dataset === 'signals'
        ? name === 'signals.geojson' || name === 'signals.json' || name.endsWith('.geojson')
        : name === 'watchlist.json';
      if (isCandidate) {
        candidateFileHandle = entry;
        candidateName = entry.name;
        break;
      }
    }
  }

  if (!candidateFileHandle) {
    throw new Error(dataset === 'signals'
      ? `No Signals GeoJSON file found in folder "${dirHandle.name}".`
      : `No watchlist.json file found in folder "${dirHandle.name}".`);
  }

  activeFileHandles[dataset] = candidateFileHandle;
  const file = await candidateFileHandle.getFile();
  lastKnownFileTimestamps[dataset] = file.lastModified;
  const text = await file.text();
  const json = JSON.parse(text);
  if (!validateCollection(dataset, json)) {
    throw new Error(`Selected ${dataset} folder file has an invalid collection structure.`);
  }
  if (dataset === 'signals') lastContentFingerprint = computeFingerprint(json);
  else lastWatchlistFingerprint = computeFingerprint(json);

  return {
    folderName: dirHandle.name,
    fileName: candidateName,
    data: json,
  };
}
