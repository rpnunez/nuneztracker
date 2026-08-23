import React from 'react';
import { DataType, ObjectTemplate } from '../types';
import { getDynamicIcon, COLOR_VARIANTS } from '../lib/icons';
import {
  Plus,
  SlidersHorizontal,
  Server,
  Sparkles,
  Network,
  Database,
  Layers,
  Zap,
  FolderPlus,
  Compass,
} from 'lucide-react';

interface SidebarProps {
  dataTypes: DataType[];
  selectedTypeId: string | null; // null means 'all' or special view
  currentViewTab: string; // 'records' | 'graph' | 'schema' | 'php-export' | 'deep-plan'
  recordCountsByType: Record<string, number>;
  templates: ObjectTemplate[];
  onSelectType: (typeId: string | null) => void;
  onSelectTab: (tab: string) => void;
  onOpenNewRecord: (dataTypeId: string, templateId?: string) => void;
  onOpenSchemaStudio: () => void;
  onOpenDeepPlan: () => void;
  onOpenPhpExport: () => void;
  onOpenKeepSync?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  dataTypes,
  selectedTypeId,
  currentViewTab,
  recordCountsByType,
  templates,
  onSelectType,
  onSelectTab,
  onOpenNewRecord,
  onOpenSchemaStudio,
  onOpenDeepPlan,
  onOpenPhpExport,
  onOpenKeepSync,
}) => {
  return (
    <aside className="w-64 flex-shrink-0 bg-slate-900 text-slate-200 border-r border-slate-800 flex flex-col h-full select-none">
      {/* Brand & App Title */}
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-sky-500 flex items-center justify-center text-white shadow-md shadow-indigo-900/30">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-semibold text-sm tracking-tight text-white flex items-center gap-1.5">
              Modular Engine
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                v1.0
              </span>
            </h1>
            <p className="text-[11px] text-slate-400 font-mono truncate">Self-Hostable PHP/MySQL</p>
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-6 scrollbar-thin scrollbar-thumb-slate-700">
        {/* Workspace Data Types */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Data Types & Objects
            </span>
            <button
              onClick={onOpenSchemaStudio}
              title="Add or Customize Data Types"
              className="text-xs text-slate-400 hover:text-indigo-300 p-1 rounded hover:bg-slate-800 transition"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-0.5">
            {/* All Objects view */}
            <button
              onClick={() => {
                onSelectType(null);
                onSelectTab('records');
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                currentViewTab === 'records' && selectedTypeId === null
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-slate-400" />
                <span>All Workspace Objects</span>
              </div>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                  currentViewTab === 'records' && selectedTypeId === null
                    ? 'bg-indigo-700 text-indigo-100'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {Object.values(recordCountsByType).reduce((a, b) => a + b, 0)}
              </span>
            </button>

            {/* Individual Data Types */}
            {dataTypes.map((dt) => {
              const isActive = currentViewTab === 'records' && selectedTypeId === dt.id;
              const count = recordCountsByType[dt.id] || 0;
              const colorInfo = COLOR_VARIANTS[dt.color] || COLOR_VARIANTS.indigo;

              return (
                <div key={dt.id} className="group relative flex items-center">
                  <button
                    onClick={() => {
                      onSelectType(dt.id);
                      onSelectTab('records');
                    }}
                    className={`flex-1 flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                      isActive
                        ? 'bg-slate-800 text-white font-semibold border-l-2 border-indigo-500'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`p-1 rounded-md ${colorInfo.bg} ${colorInfo.text}`}>
                        {getDynamicIcon(dt.icon, 'w-3.5 h-3.5')}
                      </span>
                      <span className="truncate">{dt.name}</span>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-400">
                      {count}
                    </span>
                  </button>

                  {/* Quick Add Button on Hover */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenNewRecord(dt.id);
                    }}
                    title={`Create new ${dt.singularName}`}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition mr-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Intelligence & Visual Tools */}
        <div>
          <div className="px-2 mb-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Intelligence & Graph
            </span>
          </div>

          <div className="space-y-0.5">
            <button
              onClick={() => onSelectTab('graph')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                currentViewTab === 'graph'
                  ? 'bg-slate-800 text-white border-l-2 border-sky-500'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <Network className="w-4 h-4 text-sky-400" />
              <span>Relationship Graph</span>
            </button>

            <button
              onClick={onOpenDeepPlan}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                currentViewTab === 'deep-plan'
                  ? 'bg-slate-800 text-white border-l-2 border-purple-500'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-purple-400" />
                <span>Gemini Deep Planner</span>
              </div>
              <span className="text-[9px] bg-purple-500/20 text-purple-300 px-1 py-0.5 rounded border border-purple-500/30">
                PRO
              </span>
            </button>

            {onOpenKeepSync && (
              <button
                onClick={onOpenKeepSync}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition text-slate-300 hover:bg-slate-800/60 hover:text-white group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-4 h-4 rounded bg-amber-500 flex items-center justify-center text-white text-[10px]">
                    <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 fill-current">
                      <path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-1.3l-.85-.6C7.8 13.16 7 11.18 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 2.18-.8 4.16-2.15 5.1z" />
                    </svg>
                  </div>
                  <span>Google Keep Notes</span>
                </div>
                <span className="text-[9px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/30">
                  SYNC
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Developer & Self-Hosting */}
        <div>
          <div className="px-2 mb-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Architecture & VPS
            </span>
          </div>

          <div className="space-y-0.5">
            <button
              onClick={onOpenSchemaStudio}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                currentViewTab === 'schema'
                  ? 'bg-slate-800 text-white border-l-2 border-amber-500'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-400" />
              <span>Schema & Templates Studio</span>
            </button>

            <button
              onClick={onOpenPhpExport}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                currentViewTab === 'php-export'
                  ? 'bg-slate-800 text-white border-l-2 border-emerald-500'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Server className="w-4 h-4 text-emerald-400" />
                <span>LAMP VPS / PHP Hub</span>
              </div>
              <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-1 py-0.5 rounded border border-emerald-500/30">
                MySQL
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer / Environment Status */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-950/40 text-[11px] text-slate-400">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-slate-300">MySQL / REST Engine</span>
          </div>
          <span className="font-mono text-[10px] text-slate-500">Port 3000</span>
        </div>
      </div>
    </aside>
  );
};
