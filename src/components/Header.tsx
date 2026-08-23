import React, { useState } from 'react';
import { DataType, ObjectTemplate, ViewMode, DataRecord, CustomField } from '../types';
import { getDynamicIcon, COLOR_VARIANTS } from '../lib/icons';
import { GlobalSearchTypeahead } from './GlobalSearchTypeahead';
import {
  Search,
  Plus,
  Table as TableIcon,
  Kanban,
  List,
  Calendar,
  Network,
  ChevronDown,
  Sparkles,
  Zap,
  SlidersHorizontal,
  RefreshCw,
  X,
  FileCode,
} from 'lucide-react';

interface HeaderProps {
  currentDataType: DataType | null;
  dataTypes: DataType[];
  templates: ObjectTemplate[];
  records: DataRecord[];
  customFields: CustomField[];
  viewMode: ViewMode;
  searchQuery: string;
  onSetSearchQuery: (query: string) => void;
  onSetViewMode: (mode: ViewMode) => void;
  onOpenNewRecord: (dataTypeId: string, templateId?: string) => void;
  onOpenRecord: (record: DataRecord) => void;
  onSelectType: (dataTypeId: string) => void;
  onOpenSchemaStudio?: () => void;
  onOpenFastAi: () => void;
  onOpenDeepPlan: () => void;
  onResetDatabase: () => void;
  onOpenKeepSync?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentDataType,
  dataTypes,
  templates,
  records,
  customFields,
  viewMode,
  searchQuery,
  onSetSearchQuery,
  onSetViewMode,
  onOpenNewRecord,
  onOpenRecord,
  onSelectType,
  onOpenSchemaStudio,
  onOpenFastAi,
  onOpenDeepPlan,
  onResetDatabase,
  onOpenKeepSync,
}) => {
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);

  // Available templates for the current data type or all
  const relevantTemplates = currentDataType
    ? templates.filter((t) => t.dataTypeId === currentDataType.id)
    : templates;

  const colorInfo = currentDataType
    ? COLOR_VARIANTS[currentDataType.color] || COLOR_VARIANTS.indigo
    : COLOR_VARIANTS.indigo;

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 select-none z-10">
      {/* Title & Context */}
      <div className="flex items-center gap-3 min-w-0">
        {currentDataType ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`p-1.5 rounded-lg ${colorInfo.bg} ${colorInfo.text} border ${colorInfo.border}`}>
              {getDynamicIcon(currentDataType.icon, 'w-5 h-5')}
            </span>
            <div className="min-w-0">
              <h2 className="font-semibold text-slate-900 text-base leading-tight truncate">
                {currentDataType.name}
              </h2>
              <p className="text-xs text-slate-500 truncate hidden sm:block">
                {currentDataType.description || `Manage and link ${currentDataType.name}`}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200">
              <TableIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 text-base leading-tight">All Workspace Objects</h2>
              <p className="text-xs text-slate-500 hidden sm:block">Unified cross-type view and relationship map</p>
            </div>
          </div>
        )}
      </div>

      {/* Center / Search & View Switcher */}
      <div className="flex items-center gap-3">
        {/* Full-text Global Typeahead Search */}
        <GlobalSearchTypeahead
          records={records}
          dataTypes={dataTypes}
          customFields={customFields}
          templates={templates}
          searchQuery={searchQuery}
          onSetSearchQuery={onSetSearchQuery}
          onOpenRecord={onOpenRecord}
          onOpenNewRecord={onOpenNewRecord}
          onSelectType={onSelectType}
          onOpenSchemaStudio={onOpenSchemaStudio}
        />

        {/* View Mode Toggle Switcher */}
        <div className="hidden lg:flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
          <button
            onClick={() => onSetViewMode('table')}
            title="Table View"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition ${
              viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span>Table</span>
          </button>

          <button
            onClick={() => onSetViewMode('board')}
            title="Kanban Board View"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition ${
              viewMode === 'board' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            <span>Board</span>
          </button>

          <button
            onClick={() => onSetViewMode('list')}
            title="List View"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition ${
              viewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>List</span>
          </button>

          <button
            onClick={() => onSetViewMode('calendar')}
            title="Calendar View"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition ${
              viewMode === 'calendar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Calendar</span>
          </button>

          <button
            onClick={() => onSetViewMode('graph')}
            title="Relationship Graph View"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition ${
              viewMode === 'graph' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>Graph</span>
          </button>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2">
        {/* Google Keep Sync Button */}
        {onOpenKeepSync && (
          <button
            onClick={onOpenKeepSync}
            title="Import & Sync notes from Google Keep"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 rounded-lg text-xs font-medium transition"
          >
            <div className="w-3.5 h-3.5 rounded bg-amber-500 flex items-center justify-center text-white text-[8px]">
              <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 fill-current">
                <path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-1.3l-.85-.6C7.8 13.16 7 11.18 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 2.18-.8 4.16-2.15 5.1z" />
              </svg>
            </div>
            <span className="hidden sm:inline">Google Keep</span>
          </button>
        )}

        {/* Fast AI Capture Button */}
        <button
          onClick={onOpenFastAi}
          title="Quick capture one-liner or notes with Gemini Flash Lite"
          className="flex items-center gap-1 px-2.5 py-1.5 bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 rounded-lg text-xs font-medium transition"
        >
          <Zap className="w-3.5 h-3.5 text-sky-600" />
          <span className="hidden sm:inline">AI Quick Capture</span>
        </button>

        {/* Primary "+ New [Type]" Button with Template dropdown */}
        <div className="relative">
          <div className="inline-flex rounded-lg shadow-xs">
            <button
              onClick={() => {
                const targetType = currentDataType?.id || (dataTypes[0]?.id || 'tasks');
                onOpenNewRecord(targetType);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-l-lg text-xs font-medium transition"
            >
              <Plus className="w-4 h-4" />
              <span>
                New {currentDataType ? currentDataType.singularName : 'Record'}
              </span>
            </button>
            <button
              onClick={() => setTemplateMenuOpen(!templateMenuOpen)}
              className="px-2 py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-r-lg border-l border-indigo-500 text-xs transition"
              title="Select a template"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Template Dropdown */}
          {templateMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setTemplateMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-30 divide-y divide-slate-100">
                <div className="px-3 py-2">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Choose an Object Template
                  </span>
                </div>

                <div className="py-1 max-h-64 overflow-y-auto">
                  {relevantTemplates.map((tmpl) => {
                    const parentType = dataTypes.find((t) => t.id === tmpl.dataTypeId);
                    return (
                      <button
                        key={tmpl.id}
                        onClick={() => {
                          setTemplateMenuOpen(false);
                          onOpenNewRecord(tmpl.dataTypeId, tmpl.id);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-indigo-50 flex items-start gap-2.5 transition group"
                      >
                        <div className="p-1 rounded bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700 mt-0.5">
                          {getDynamicIcon(tmpl.icon || 'FileText', 'w-3.5 h-3.5')}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-xs text-slate-800 group-hover:text-indigo-900 truncate">
                              {tmpl.name}
                            </span>
                            {parentType && !currentDataType && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {parentType.singularName}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-1">
                            {tmpl.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}

                  {relevantTemplates.length === 0 && (
                    <div className="px-3 py-3 text-center text-xs text-slate-400">
                      No custom templates configured yet.
                    </div>
                  )}
                </div>

                <div className="px-3 py-2 bg-slate-50 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">Blank Object</span>
                  <button
                    onClick={() => {
                      setTemplateMenuOpen(false);
                      const targetType = currentDataType?.id || (dataTypes[0]?.id || 'tasks');
                      onOpenNewRecord(targetType);
                    }}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    Create blank &rarr;
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
