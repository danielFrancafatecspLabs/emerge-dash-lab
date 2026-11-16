import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SignalFeatureCollection, WatchlistCollection } from '../types/signal';
import {
  FeedSourceType,
  SyncDataset,
  SyncMode,
  SyncStatus,
  fetchGeoJsonFromUrl,
  fetchWatchlistFromUrl,
  isFileSystemAccessSupported,
  pickLocalDatasetFile,
  pickLocalDatasetFolder,
  pollLocalDatasetFile,
} from '../utils/feedSyncService';
import { AlertTriangle, CheckCircle2, Clock, FileCode, FolderOpen, Globe, RefreshCw, Settings2, X } from 'lucide-react';

interface DatasetConfig {
  sourceType: FeedSourceType;
  url: string;
  localSourceLabel: string;
  intervalSeconds: number;
  autoSyncEnabled: boolean;
}

interface FeedSyncToolbarProps {
  currentSignalsCount: number;
  currentWatchlistCount: number;
  onSignalsUpdated: (collection: SignalFeatureCollection, mode: SyncMode, sourceDescription: string) => void;
  onWatchlistUpdated: (collection: WatchlistCollection, sourceDescription: string) => void;
  isManualUploadActive?: boolean;
  activeSignalsSourceLabel?: string;
  activeWatchlistSourceLabel?: string;
}

const DEFAULT_CONFIGS: Record<SyncDataset, DatasetConfig> = {
  signals: { sourceType: 'url', url: '/data/signals.geojson', localSourceLabel: '', intervalSeconds: 30, autoSyncEnabled: true },
  watchlist: { sourceType: 'url', url: '/data/watchlist.json', localSourceLabel: '', intervalSeconds: 30, autoSyncEnabled: true },
};

const DATASET_LABEL: Record<SyncDataset, string> = { signals: 'Signals GeoJSON', watchlist: 'Watchlist JSON' };

function getSourcePath(source: string, config: DatasetConfig): string {
  const sourcePath = source.replace(/^(URL|Local|Folder):\s*/i, '').trim();
  if (sourcePath && sourcePath !== 'Default Feed') return sourcePath;
  return config.sourceType === 'url'
    ? config.url
    : config.localSourceLabel || (config.sourceType === 'manual' ? '/data/signals.geojson' : 'Local file not selected');
}

export const FeedSyncToolbar: React.FC<FeedSyncToolbarProps> = ({
  currentSignalsCount,
  currentWatchlistCount,
  onSignalsUpdated,
  onWatchlistUpdated,
  isManualUploadActive = false,
  activeSignalsSourceLabel = '',
  activeWatchlistSourceLabel = '/data/watchlist.json',
}) => {
  const [selectedDataset, setSelectedDataset] = useState<SyncDataset>('signals');
  const [configs, setConfigs] = useState<Record<SyncDataset, DatasetConfig>>(DEFAULT_CONFIGS);
  const [statuses, setStatuses] = useState<Record<SyncDataset, SyncStatus>>({
    signals: { state: isManualUploadActive ? 'success' : 'idle', lastSyncTime: isManualUploadActive ? new Date() : null, lastSource: activeSignalsSourceLabel || '/data/signals.geojson', itemCount: currentSignalsCount, errorMessage: null, hasChanged: false },
    watchlist: { state: 'idle', lastSyncTime: null, lastSource: activeWatchlistSourceLabel, itemCount: currentWatchlistCount, errorMessage: null, hasChanged: false },
  });
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const timersRef = useRef<Partial<Record<SyncDataset, number>>>({});

  const updateConfig = (dataset: SyncDataset, update: Partial<DatasetConfig>) => {
    setConfigs((current) => ({ ...current, [dataset]: { ...current[dataset], ...update } }));
  };

  const syncDataset = useCallback(async (dataset: SyncDataset, isManual = false) => {
    const config = configs[dataset];
    setStatuses((current) => ({ ...current, [dataset]: { ...current[dataset], state: 'syncing', errorMessage: null } }));

    try {
      let data: SignalFeatureCollection | WatchlistCollection | null = null;
      let changed = false;
      let source = '';

      if (config.sourceType === 'url') {
        const result = dataset === 'signals' ? await fetchGeoJsonFromUrl(config.url) : await fetchWatchlistFromUrl(config.url);
        data = result.data;
        changed = result.changed;
        source = `URL: ${config.url}`;
      } else if (config.sourceType === 'local-file' || config.sourceType === 'local-folder') {
        const result = await pollLocalDatasetFile(dataset);
        if (result?.data) {
          data = result.data;
          changed = result.changed;
          source = `Local: ${config.localSourceLabel || (dataset === 'signals' ? 'signals.geojson' : 'watchlist.json')}`;
        } else if (isManual) {
          const picked = await pickLocalDatasetFile(dataset);
          data = picked.data;
          changed = true;
          source = `Local: ${picked.fileName}`;
          updateConfig(dataset, { sourceType: 'local-file', localSourceLabel: picked.fileName });
        }
      }

      if (data && (changed || isManual)) {
        if (dataset === 'signals') onSignalsUpdated(data as SignalFeatureCollection, 'replace', source);
        else onWatchlistUpdated(data as WatchlistCollection, source);
      }

      const itemCount = data ? (data.type === 'FeatureCollection' ? data.features.length : data.items.length) : statuses[dataset].itemCount;
      setStatuses((current) => ({
        ...current,
        [dataset]: { state: 'success', lastSyncTime: new Date(), lastSource: source || current[dataset].lastSource, itemCount, errorMessage: null, hasChanged: changed },
      }));
    } catch (error: any) {
      setStatuses((current) => ({ ...current, [dataset]: { ...current[dataset], state: 'error', errorMessage: error?.message || 'Sync failed' } }));
    }
  }, [configs, onSignalsUpdated, onWatchlistUpdated, statuses]);

  useEffect(() => {
    if (isManualUploadActive) {
      updateConfig('signals', { autoSyncEnabled: false, sourceType: 'manual' });
      setStatuses((current) => ({ ...current, signals: { ...current.signals, state: 'success', lastSyncTime: new Date(), lastSource: activeSignalsSourceLabel || 'User Uploaded File', itemCount: currentSignalsCount } }));
    }
  }, [activeSignalsSourceLabel, currentSignalsCount, isManualUploadActive]);

  useEffect(() => {
    setStatuses((current) => ({ ...current, watchlist: { ...current.watchlist, itemCount: currentWatchlistCount } }));
  }, [currentWatchlistCount]);

  useEffect(() => {
    (['signals', 'watchlist'] as SyncDataset[]).forEach((dataset) => {
      const existingTimer = timersRef.current[dataset];
      if (existingTimer) window.clearInterval(existingTimer);
      const config = configs[dataset];
      if (config.autoSyncEnabled && config.intervalSeconds > 0 && config.sourceType !== 'manual') {
        timersRef.current[dataset] = window.setInterval(() => void syncDataset(dataset), config.intervalSeconds * 1000);
      }
    });
    return () => Object.values(timersRef.current).forEach((timer) => timer && window.clearInterval(timer));
  }, [configs, syncDataset]);

  const selectLocalFile = async () => {
    try {
      const picked = await pickLocalDatasetFile(selectedDataset);
      updateConfig(selectedDataset, { sourceType: 'local-file', localSourceLabel: picked.fileName });
      const source = `Local: ${picked.fileName}`;
      if (selectedDataset === 'signals') onSignalsUpdated(picked.data as SignalFeatureCollection, 'replace', source);
      else onWatchlistUpdated(picked.data as WatchlistCollection, source);
      const itemCount = picked.data.type === 'FeatureCollection' ? picked.data.features.length : picked.data.items.length;
      setStatuses((current) => ({ ...current, [selectedDataset]: { state: 'success', lastSyncTime: new Date(), lastSource: source, itemCount, errorMessage: null, hasChanged: true } }));
      setIsConfigOpen(false);
    } catch (error: any) {
      if (error?.name !== 'AbortError') setStatuses((current) => ({ ...current, [selectedDataset]: { ...current[selectedDataset], state: 'error', errorMessage: error?.message || 'Local file selection failed' } }));
    }
  };

  const selectLocalFolder = async () => {
    try {
      const picked = await pickLocalDatasetFolder(selectedDataset);
      updateConfig(selectedDataset, { sourceType: 'local-folder', localSourceLabel: `${picked.folderName}/${picked.fileName}` });
      const source = `Folder: ${picked.folderName}/${picked.fileName}`;
      if (selectedDataset === 'signals') onSignalsUpdated(picked.data as SignalFeatureCollection, 'replace', source);
      else onWatchlistUpdated(picked.data as WatchlistCollection, source);
      const itemCount = picked.data.type === 'FeatureCollection' ? picked.data.features.length : picked.data.items.length;
      setStatuses((current) => ({ ...current, [selectedDataset]: { state: 'success', lastSyncTime: new Date(), lastSource: source, itemCount, errorMessage: null, hasChanged: true } }));
      setIsConfigOpen(false);
    } catch (error: any) {
      if (error?.name !== 'AbortError') setStatuses((current) => ({ ...current, [selectedDataset]: { ...current[selectedDataset], state: 'error', errorMessage: error?.message || 'Local folder selection failed' } }));
    }
  };

  const selectedConfig = configs[selectedDataset];
  const selectedStatus = statuses[selectedDataset];
  const isAnyAutoSyncActive = (['signals', 'watchlist'] as SyncDataset[]).some(
    (dataset) => configs[dataset].autoSyncEnabled && configs[dataset].sourceType !== 'manual'
  );

  return (
    <div className="h-11 bg-slate-900/90 border-b border-slate-800 px-6 flex items-center justify-between gap-3 text-xs select-none">
      <div className="flex items-center gap-4 min-w-0 overflow-x-auto">
        {(['signals', 'watchlist'] as SyncDataset[]).map((dataset) => {
          const status = statuses[dataset];
          const isError = status.state === 'error';
          return <div key={dataset} className="flex items-center gap-2 whitespace-nowrap">
            {isError ? <AlertTriangle className="w-3.5 h-3.5 text-rose-400" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            <span className="text-slate-400">{dataset === 'signals' ? 'Signals:' : 'Watchlist:'}</span>
            <span className={isError ? 'text-rose-300 font-mono' : 'text-slate-200 font-mono'}>{status.itemCount}</span>
            <span className="text-slate-600">┬À</span>
            <span
              className={`inline-flex max-w-72 truncate rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                dataset === 'signals'
                  ? 'border-cyan-900/80 bg-cyan-950/40 text-cyan-200'
                  : 'border-violet-900/80 bg-violet-950/40 text-violet-200'
              }`}
              title={getSourcePath(status.lastSource, configs[dataset])}
            >
              {getSourcePath(status.lastSource, configs[dataset])}
            </span>
          </div>;
        })}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <div
          className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1 border rounded font-mono text-[10px] uppercase tracking-wider ${
            isAnyAutoSyncActive
              ? 'bg-emerald-950/60 border-emerald-800/80 text-emerald-300'
              : 'bg-slate-950/80 border-slate-800 text-slate-500'
          }`}
          title={isAnyAutoSyncActive ? 'At least one dataset is polling automatically' : 'Automatic polling is disabled for both datasets'}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isAnyAutoSyncActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
          <span>{isAnyAutoSyncActive ? 'Live Sync Active' : 'Live Sync Paused'}</span>
        </div>
        <button onClick={() => void syncDataset('signals', true)} disabled={statuses.signals.state === 'syncing'} className="p-1.5 text-slate-400 hover:text-cyan-300 hover:bg-slate-800 rounded" title="Refresh Signals GeoJSON"><RefreshCw className={`w-3.5 h-3.5 ${statuses.signals.state === 'syncing' ? 'animate-spin' : ''}`} /></button>
        <button onClick={() => void syncDataset('watchlist', true)} disabled={statuses.watchlist.state === 'syncing'} className="p-1.5 text-slate-400 hover:text-cyan-300 hover:bg-slate-800 rounded" title="Refresh Watchlist JSON"><RefreshCw className={`w-3.5 h-3.5 ${statuses.watchlist.state === 'syncing' ? 'animate-spin' : ''}`} /></button>
        <button onClick={() => setIsConfigOpen(true)} className="px-2.5 py-1 flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-slate-300 font-mono"><Settings2 className="w-3.5 h-3.5" /> Sync configuration</button>
      </div>

      {isConfigOpen && <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Dataset synchronization configuration">
        <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-5">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800"><div><h2 className="text-sm font-semibold text-slate-100">Dataset synchronization</h2><p className="mt-1 text-xs text-slate-400">Configure independent sources and polling for signals and watchlist records.</p></div><button onClick={() => setIsConfigOpen(false)} className="p-1 text-slate-400 hover:text-slate-100"><X className="w-4 h-4" /></button></div>
          <div className="mt-4 flex gap-2 border-b border-slate-800">{(['signals', 'watchlist'] as SyncDataset[]).map((dataset) => <button key={dataset} onClick={() => setSelectedDataset(dataset)} className={`px-3 py-2 text-xs font-mono border-b-2 ${selectedDataset === dataset ? 'border-cyan-500 text-cyan-300' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>{DATASET_LABEL[dataset]}</button>)}</div>
          <div className="space-y-4 pt-4">
            <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg p-3"><div><div className="font-mono text-xs text-slate-200">Active source</div><div className="mt-1 text-[11px] text-slate-500 break-all">{selectedStatus.lastSource}</div></div><div className="text-right text-xs"><div className="text-slate-300">{selectedStatus.itemCount} records</div><div className={selectedStatus.errorMessage ? 'text-rose-400 mt-1 max-w-64' : 'text-slate-500 mt-1'}>{selectedStatus.errorMessage || (selectedStatus.lastSyncTime ? `Last sync ${selectedStatus.lastSyncTime.toLocaleTimeString()}` : 'Not synced yet')}</div></div></div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-3"><label className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 font-mono text-xs text-slate-200"><Globe className="w-4 h-4 text-cyan-400" /> HTTP / static URL</span><input type="radio" checked={selectedConfig.sourceType === 'url'} onChange={() => updateConfig(selectedDataset, { sourceType: 'url' })} className="accent-cyan-500" /></label><input value={selectedConfig.url} onChange={(event) => updateConfig(selectedDataset, { url: event.target.value })} placeholder={selectedDataset === 'signals' ? '/data/signals.geojson' : '/data/watchlist.json'} className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-600" /><button onClick={() => void syncDataset(selectedDataset, true)} className="px-3 py-1.5 bg-cyan-950 hover:bg-cyan-900 border border-cyan-800 rounded text-xs text-cyan-200">Sync this URL now</button></div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-3"><div className="flex items-center justify-between"><span className="flex items-center gap-2 font-mono text-xs text-slate-200"><FolderOpen className="w-4 h-4 text-amber-400" /> Local shared file / folder</span><input type="radio" checked={selectedConfig.sourceType === 'local-file' || selectedConfig.sourceType === 'local-folder'} onChange={() => updateConfig(selectedDataset, { sourceType: 'local-file' })} className="accent-amber-500" /></div><p className="text-[11px] text-slate-400">Bind a local {selectedDataset === 'signals' ? '.geojson or signals.json' : 'watchlist.json'} file through the File System Access API and poll it on the selected interval.</p>{isFileSystemAccessSupported() ? <div className="flex flex-wrap gap-2"><button onClick={selectLocalFile} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded text-xs text-slate-200 flex items-center gap-1.5"><FileCode className="w-3.5 h-3.5 text-amber-400" /> Select file</button><button onClick={selectLocalFolder} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded text-xs text-slate-200 flex items-center gap-1.5"><FolderOpen className="w-3.5 h-3.5 text-amber-400" /> Select folder</button></div> : <p className="text-[11px] text-amber-300">This browser does not support direct file or folder bindings. Use a URL source instead.</p>}{selectedConfig.localSourceLabel && <p className="text-[11px] font-mono text-emerald-400">Connected: {selectedConfig.localSourceLabel}</p>}</div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" /><span className="font-mono text-xs text-slate-200">Polling interval</span></div><select value={selectedConfig.autoSyncEnabled ? selectedConfig.intervalSeconds : 0} onChange={(event) => { const value = Number(event.target.value); updateConfig(selectedDataset, value === 0 ? { autoSyncEnabled: false } : { autoSyncEnabled: true, intervalSeconds: value }); }} className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200"><option value={0}>Manual only</option><option value={10}>Every 10 seconds</option><option value={30}>Every 30 seconds</option><option value={60}>Every minute</option><option value={300}>Every 5 minutes</option></select></div>
          </div>
        </div>
      </div>}
    </div>
  );
};
