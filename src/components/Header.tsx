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
  FileText,
  PanelLeft,
  Settings,
  Menu,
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
  onToggleSidebar: () => void;
  onOpenSettings: () => void;
}

const VIEW_OPTIONS = [
  { id: 'table', label: 'Table View', shortLabel: 'Table', icon: TableIcon, desc: 'Spreadsheet-like tabular grid' },
  { id: 'board', label: 'Kanban Board', shortLabel: 'Board', icon: Kanban, desc: 'Drag-and-drop grouped columns' },
  { id: 'list', label: 'List View', shortLabel: 'List', icon: List, desc: 'Compact chronological list' },
  { id: 'calendar', label: 'Calendar View', shortLabel: 'Calendar', icon: Calendar, desc: 'Timeline and date scheduler' },
  { id: 'graph', label: 'Graph View', shortLabel: 'Graph', icon: Network, desc: 'Relational knowledge graph' },
];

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
  onToggleSidebar,
  onOpenSettings,
}) => {
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);

  const currentViewOption = VIEW_OPTIONS.find((v) => v.id === viewMode) || VIEW_OPTIONS[0];

  // Available templates for the current data type or all
  const relevantTemplates = currentDataType
    ? templates.filter((t) => t.dataTypeId === currentDataType.id)
    : templates;

  const colorInfo = currentDataType
    ? COLOR_VARIANTS[currentDataType.color] || COLOR_VARIANTS.indigo
    : COLOR_VARIANTS.indigo;

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 select-none z-20 flex-shrink-0">
      {/* Left: Sidebar Toggle & Context Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-shrink">
        {/* Sidebar Toggle Button */}
        <button
          onClick={onToggleSidebar}
          title="Toggle Navigation Sidebar"
          className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer flex-shrink-0"
        >
          <PanelLeft className="w-5 h-5" />
        </button>

        {currentDataType ? (
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`p-1.5 rounded-lg ${colorInfo.bg} ${colorInfo.text} border ${colorInfo.border} flex-shrink-0 hidden xs:inline-flex`}
            >
              {getDynamicIcon(currentDataType.icon, 'w-4 h-4')}
            </span>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 text-sm sm:text-base leading-tight truncate">
                {currentDataType.name}
              </h2>
              <p className="text-[11px] text-slate-500 truncate hidden md:block">
                {currentDataType.description || `Manage and link ${currentDataType.name}`}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 flex-shrink-0 hidden xs:inline-flex">
              <TableIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 text-sm sm:text-base leading-tight truncate">
                All Objects
              </h2>
              <p className="text-[11px] text-slate-500 hidden md:block truncate">
                Cross-type view and relationship map
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Center: Search & View Switcher */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-shrink">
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

        {/* Single Collapsed View Options Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setViewMenuOpen(!viewMenuOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition cursor-pointer border border-slate-200 shadow-2xs"
            title="Change visual layout view"
          >
            {currentViewOption && <currentViewOption.icon className="w-3.5 h-3.5 text-indigo-600" />}
            <span className="font-medium">{currentViewOption?.shortLabel || 'View'}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${viewMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {viewMenuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setViewMenuOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-xl z-40 py-1 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  Select Layout View
                </div>
                {VIEW_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const isSelected = viewMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onSetViewMode(opt.id as ViewMode);
                        setViewMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left flex items-start gap-2.5 hover:bg-slate-50 transition cursor-pointer ${
                        isSelected ? 'bg-indigo-50/70 text-indigo-900 font-semibold' : 'text-slate-700'
                      }`}
                    >
                      <div className={`p-1.5 rounded-md mt-0.5 ${isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs flex items-center justify-between">
                          <span>{opt.label}</span>
                          {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />}
                        </div>
                        <p className="text-[10px] text-slate-400 truncate">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {/* Fast AI Quick Capture */}
        <button
          onClick={onOpenFastAi}
          title="Quick capture notes or tasks with Gemini Flash Lite"
          className="h-9 px-3 bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 rounded-lg text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5 text-sky-600" />
          <span className="hidden sm:inline">AI Capture</span>
        </button>

        {/* Settings & Integrations Modal Trigger */}
        <button
          onClick={onOpenSettings}
          title="Workspace Settings & Cloud Integrations"
          className="h-9 px-2.5 sm:px-3 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-slate-200 rounded-lg text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition cursor-pointer"
        >
          <Settings className="w-4 h-4 text-slate-600" />
          <span className="hidden md:inline">Settings</span>
        </button>

        {/* Primary "+ New [Type]" Button Group */}
        <div className="relative">
          <div className="inline-flex rounded-lg shadow-xs">
            <button
              onClick={() => {
                const targetType = currentDataType?.id || (dataTypes[0]?.id || 'tasks');
                onOpenNewRecord(targetType);
              }}
              className="h-9 px-3 sm:px-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-l-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>New {currentDataType ? currentDataType.singularName : 'Record'}</span>
            </button>

            <button
              onClick={() => setTemplateMenuOpen(!templateMenuOpen)}
              className="h-9 px-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-r-lg border-l border-indigo-500 text-xs flex items-center transition cursor-pointer"
              title="Select a template"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Template Dropdown */}
          {templateMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setTemplateMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-40 divide-y divide-slate-100">
                <div className="px-3 py-2 bg-slate-50">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Choose an Object Template
                  </span>
                </div>

                <div className="py-1 max-h-60 overflow-y-auto">
                  {relevantTemplates.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-slate-400">
                      No custom templates for this type.
                    </div>
                  ) : (
                    relevantTemplates.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          setTemplateMenuOpen(false);
                          onOpenNewRecord(t.dataTypeId, t.id);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-start gap-2.5 transition cursor-pointer"
                      >
                        <div className="p-1 rounded bg-slate-100 text-slate-600 mt-0.5 flex-shrink-0">
                          {getDynamicIcon(t.icon, 'w-3.5 h-3.5')}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">{t.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">{t.description}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
