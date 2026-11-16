import React, { useMemo, useState } from 'react';
import { ExternalLink, Search, SlidersHorizontal, RotateCcw, ArrowUpDown, Radar } from 'lucide-react';
import { WatchlistCollection, WatchlistItem } from '../types/signal';

interface WatchlistViewProps {
  collection: WatchlistCollection | null;
  isLoading: boolean;
  syncError: string | null;
  lastSyncedAt: Date | null;
}

type SortColumn = 'module' | 'scan_date' | 'title' | 'horizon' | 'status';

const hasSourceUrl = (item: WatchlistItem) => Boolean(item.source_url?.trim());

export const WatchlistView: React.FC<WatchlistViewProps> = ({ collection, isLoading, syncError, lastSyncedAt }) => {
  const [query, setQuery] = useState('');
  const [module, setModule] = useState('');
  const [horizon, setHorizon] = useState('');
  const [status, setStatus] = useState('');
  const [sortColumn, setSortColumn] = useState<SortColumn>('scan_date');
  const [sortAscending, setSortAscending] = useState(false);
  const items = collection?.items ?? [];

  const modules = useMemo(() => Array.from(new Set(items.map((item) => item.module).filter(Boolean))).sort(), [items]);
  const horizons = useMemo(() => Array.from(new Set(items.map((item) => item.horizon).filter(Boolean))).sort(), [items]);
  const statuses = useMemo(() => Array.from(new Set(items.map((item) => item.status).filter(Boolean))).sort(), [items]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return items.filter((item) => {
      if (module && item.module !== module) return false;
      if (horizon && item.horizon !== horizon) return false;
      if (status && item.status !== status) return false;
      if (!normalizedQuery) return true;
      return [item.id, item.local_id, item.module, item.module_slug, item.scan_date, item.title, item.why_not_signal, item.promotion_trigger, item.horizon, item.status]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(normalizedQuery));
    });
  }, [horizon, items, module, query, status]);

  const sortedItems = useMemo(() => [...filteredItems].sort((a, b) => {
    const comparison = (a[sortColumn] || '').localeCompare(b[sortColumn] || '', undefined, { numeric: true });
    return sortAscending ? comparison : -comparison;
  }), [filteredItems, sortAscending, sortColumn]);

  const groupedItems = useMemo(() => sortedItems.reduce<Record<string, WatchlistItem[]>>((groups, item) => {
    (groups[item.module] ||= []).push(item);
    return groups;
  }, {}), [sortedItems]);

  const setSort = (column: SortColumn) => {
    if (column === sortColumn) setSortAscending((current) => !current);
    else {
      setSortColumn(column);
      setSortAscending(true);
    }
  };

  const resetFilters = () => {
    setQuery('');
    setModule('');
    setHorizon('');
    setStatus('');
  };

  const hasFilters = Boolean(query || module || horizon || status);

  return (
    <section className="flex-1 h-full bg-slate-950 overflow-y-auto p-6 select-none">
      <div className="max-w-[1800px] mx-auto">
        <div className="mb-5 flex flex-col xl:flex-row xl:items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Radar className="w-5 h-5 text-cyan-400" />
              <h2 className="text-lg font-bold text-slate-100 tracking-tight">Vault Signal Watchlist</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl">
              Deferred observations from module vaults. Promote an item to the Signals Registry only when its stated trigger is verified.
            </p>
          </div>
          <div className="text-right text-[11px] font-mono text-slate-500">
            <div>{filteredItems.length} of {items.length} watch items</div>
            <div className={syncError ? 'text-amber-400 mt-1' : 'mt-1'}>
              {syncError ? `Last sync issue: ${syncError}` : lastSyncedAt ? `Synced ${lastSyncedAt.toLocaleTimeString()}` : isLoading ? 'Loading watchlistÔÇª' : 'Awaiting watchlist data'}
            </div>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_220px_170px_150px_auto] gap-2">
          <label className="relative block">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, trigger, rationale, or IDÔÇª" className="w-full bg-slate-900 border border-slate-800 rounded-md pl-8 pr-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 outline-none focus:border-cyan-700" />
          </label>
          <select value={module} onChange={(event) => setModule(event.target.value)} className="bg-slate-900 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-700">
            <option value="">All modules</option>{modules.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select value={horizon} onChange={(event) => setHorizon(event.target.value)} className="bg-slate-900 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-700">
            <option value="">All horizons</option>{horizons.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="bg-slate-900 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-700">
            <option value="">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <button onClick={resetFilters} disabled={!hasFilters} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-mono rounded-md border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 disabled:opacity-40">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>

        <div className="hidden lg:block overflow-x-auto border border-slate-800 rounded-lg bg-slate-900/35">
          <table className="w-full min-w-[1250px] text-left text-xs">
            <thead className="bg-slate-900 text-slate-400 font-mono uppercase text-[10px] tracking-wider">
              <tr>
                {([['module', 'Module'], ['scan_date', 'Scanned'], ['title', 'Watch item'], ['horizon', 'Horizon'], ['status', 'Status']] as [SortColumn, string][]).map(([column, label]) => (
                  <th key={column} className="px-4 py-3 border-b border-slate-800"><button onClick={() => setSort(column)} className="inline-flex items-center gap-1 hover:text-cyan-300">{label}<ArrowUpDown className="w-3 h-3" /></button></th>
                ))}
                <th className="px-4 py-3 border-b border-slate-800">Why not a signal yet?</th>
                <th className="px-4 py-3 border-b border-slate-800">Promotion trigger</th>
                <th className="px-4 py-3 border-b border-slate-800 text-right">Source</th>
              </tr>
            </thead>
            <tbody>
              {sortedItems.map((item) => <tr key={item.id} className="border-b border-slate-800/70 last:border-0 hover:bg-slate-800/30 align-top">
                <td className="px-4 py-3 text-slate-300 font-medium"><div>{item.module}</div><div className="mt-1 font-mono text-[10px] text-slate-600">{item.local_id} ┬À {item.module_slug || item.id.split(':')[0]}</div></td>
                <td className="px-4 py-3 font-mono text-slate-400 whitespace-nowrap">{item.scan_date}</td>
                <td className="px-4 py-3 text-slate-100 font-medium max-w-xs">{item.title}</td>
                <td className="px-4 py-3 text-cyan-300 whitespace-nowrap">{item.horizon}</td>
                <td className="px-4 py-3"><span className="font-mono uppercase text-[10px] text-amber-300 bg-amber-950/40 border border-amber-800/60 px-1.5 py-0.5 rounded">{item.status}</span></td>
                <td className="px-4 py-3 text-slate-400 leading-relaxed max-w-sm">{item.why_not_signal}</td>
                <td className="px-4 py-3 text-slate-200 leading-relaxed max-w-md">{item.promotion_trigger}</td>
                <td className="px-4 py-3 text-right">{hasSourceUrl(item) ? <a href={item.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex text-slate-400 hover:text-cyan-300" title="Open source"><ExternalLink className="w-3.5 h-3.5" /></a> : <span className="text-slate-700">ÔÇö</span>}</td>
              </tr>)}
            </tbody>
          </table>
        </div>

        <div className="lg:hidden space-y-3">
          {Object.entries(groupedItems).map(([group, groupItems]) => <div key={group} className="border border-slate-800 rounded-lg overflow-hidden"><div className="px-4 py-2 bg-slate-900 font-mono text-xs text-cyan-300">{group} ┬À {groupItems.length}</div>{groupItems.map((item) => <article key={item.id} className="p-4 border-t border-slate-800"><div className="flex gap-3 justify-between"><h3 className="text-sm font-medium text-slate-100">{item.title}</h3><span className="shrink-0 text-xs text-cyan-300">{item.horizon}</span></div><p className="mt-2 text-xs text-slate-400"><span className="text-slate-500">Awaiting:</span> {item.why_not_signal}</p><p className="mt-2 text-xs text-slate-200"><span className="text-slate-500">Promote when:</span> {item.promotion_trigger}</p></article>)}</div>)}
        </div>

        {!isLoading && sortedItems.length === 0 && <div className="py-16 text-center border border-dashed border-slate-800 rounded-lg"><SlidersHorizontal className="w-5 h-5 mx-auto mb-2 text-slate-600" /><p className="text-sm text-slate-400">No watchlist entries match the active filters.</p></div>}
      </div>
    </section>
  );
};
