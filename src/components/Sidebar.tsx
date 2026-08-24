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
  FileText,
  Calendar,
  Mail,
  Settings,
  X,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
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
  onOpenSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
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
  onOpenSettings,
}) => {
  return (
    <>
      {/* Mobile/Tablet Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs lg:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 lg:z-auto w-64 flex-shrink-0 bg-slate-900 text-slate-200 border-r border-slate-800 flex flex-col h-full select-none transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:hidden'
        }`}
      >
        {/* Brand & App Title */}
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-sky-500 flex items-center justify-center text-white shadow-md shadow-indigo-900/30">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-semibold text-sm tracking-tight text-white flex items-center gap-1.5">
                NunezTracker
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  PRO
                </span>
              </h1>
              <p className="text-[11px] text-slate-400 font-mono truncate">Modular Workspace Engine</p>
            </div>
          </div>

          {/* Close button on mobile/tablet */}
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5 scrollbar-thin scrollbar-thumb-slate-700">
          {/* Workspace Data Types */}
          <div>
            <div className="flex items-center justify-between px-2 mb-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Data Types & Objects
              </span>
              <button
                onClick={() => {
                  onOpenSchemaStudio();
                  if (window.innerWidth < 1024) onClose();
                }}
                title="Add or Customize Data Types"
                className="text-xs text-slate-400 hover:text-indigo-300 p-1 rounded hover:bg-slate-800 transition cursor-pointer"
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
                  if (window.innerWidth < 1024) onClose();
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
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
                        if (window.innerWidth < 1024) onClose();
                      }}
                      className={`flex-1 flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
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
                        if (window.innerWidth < 1024) onClose();
                      }}
                      title={`Create new ${dt.singularName}`}
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition mr-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Intelligence & Graph */}
          <div>
            <div className="px-2 mb-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Intelligence & Graph
              </span>
            </div>

            <div className="space-y-0.5">
              <button
                onClick={() => {
                  onSelectTab('graph');
                  if (window.innerWidth < 1024) onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                  currentViewTab === 'graph'
                    ? 'bg-slate-800 text-white border-l-2 border-sky-500'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <Network className="w-4 h-4 text-sky-400" />
                <span>Relationship Graph</span>
              </button>

              <button
                onClick={() => {
                  onOpenDeepPlan();
                  if (window.innerWidth < 1024) onClose();
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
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
            </div>
          </div>

          {/* Developer & Self-Hosting */}
          <div>
            <div className="px-2 mb-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Architecture & Schema
              </span>
            </div>

            <div className="space-y-0.5">
              <button
                onClick={() => {
                  onOpenSchemaStudio();
                  if (window.innerWidth < 1024) onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                  currentViewTab === 'schema'
                    ? 'bg-slate-800 text-white border-l-2 border-amber-500'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                <span>Schema & Templates Studio</span>
              </button>

              <button
                onClick={() => {
                  onOpenPhpExport();
                  if (window.innerWidth < 1024) onClose();
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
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

        {/* Footer / Settings & Integrations Trigger */}
        <div className="p-3 border-t border-slate-800/80 bg-slate-950/60">
          <button
            onClick={() => {
              onOpenSettings();
              if (window.innerWidth < 1024) onClose();
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-700/70 shadow-2xs transition group cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-indigo-600/30 text-indigo-400 border border-indigo-500/30 group-hover:bg-indigo-600 group-hover:text-white transition">
                <Settings className="w-3.5 h-3.5" />
              </div>
              <div className="text-left">
                <span className="text-xs font-semibold block leading-tight">Settings</span>
                <span className="text-[10px] text-slate-400 block leading-tight">Google & Cloud Integrations</span>
              </div>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </button>
        </div>
      </aside>
    </>
  );
};
