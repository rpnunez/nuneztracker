import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  X,
  FileText,
  Layers,
  Tag,
  ArrowRight,
  CornerDownLeft,
  Sparkles,
  Command,
  Plus,
  SlidersHorizontal,
  CheckCircle,
} from 'lucide-react';
import { DataType, CustomField, ObjectTemplate, DataRecord } from '../types';
import { searchWorkspace, SearchMatchItem, SearchResultType } from '../lib/searchIndexer';
import { getDynamicIcon, COLOR_VARIANTS } from '../lib/icons';

interface GlobalSearchTypeaheadProps {
  records: DataRecord[];
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
  searchQuery: string;
  onSetSearchQuery: (query: string) => void;
  onOpenRecord: (record: DataRecord) => void;
  onOpenNewRecord: (dataTypeId: string, templateId?: string) => void;
  onSelectType: (dataTypeId: string) => void;
  onOpenSchemaStudio?: () => void;
}

export const GlobalSearchTypeahead: React.FC<GlobalSearchTypeaheadProps> = ({
  records,
  dataTypes,
  customFields,
  templates,
  searchQuery,
  onSetSearchQuery,
  onOpenRecord,
  onOpenNewRecord,
  onSelectType,
  onOpenSchemaStudio,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'all' | SearchResultType>('all');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [isFocused, setIsFocused] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Global Keyboard shortcut (Cmd+K or Ctrl+K or /)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setIsOpen(true);
      } else if (e.key === '/' && document.activeElement !== inputRef.current && !['INPUT', 'TEXTAREA'].includes((document.activeElement as HTMLElement)?.tagName)) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Compute search matches using our full-text indexer
  const allMatches = useMemo(() => {
    return searchWorkspace(searchQuery, {
      records,
      dataTypes,
      customFields,
      templates,
    });
  }, [searchQuery, records, dataTypes, customFields, templates]);

  // Filtered by category tab
  const filteredMatches = useMemo(() => {
    if (activeCategory === 'all') return allMatches;
    return allMatches.filter((item) => item.type === activeCategory);
  }, [allMatches, activeCategory]);

  // Count by category
  const categoryCounts = useMemo(() => {
    const counts = { all: allMatches.length, record: 0, template: 0, dataType: 0, field: 0 };
    for (const m of allMatches) {
      counts[m.type] = (counts[m.type] || 0) + 1;
    }
    return counts;
  }, [allMatches]);

  // Handle open/close based on input length
  useEffect(() => {
    if (searchQuery.trim().length >= 3 && isFocused) {
      setIsOpen(true);
      setSelectedIndex(0);
    } else if (searchQuery.trim().length === 0) {
      setIsOpen(false);
    }
  }, [searchQuery, isFocused]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Keyboard navigation within dropdown
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || filteredMatches.length === 0) {
      if (e.key === 'Escape') {
        inputRef.current?.blur();
        setIsOpen(false);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredMatches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredMatches.length) % filteredMatches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selectedItem = filteredMatches[selectedIndex];
      if (selectedItem) {
        handleSelectItem(selectedItem);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  // Scroll active item into view
  useEffect(() => {
    if (isOpen && listRef.current) {
      const activeEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`) as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex, isOpen]);

  // Select Item & Dispatch Action
  const handleSelectItem = (item: SearchMatchItem) => {
    setIsOpen(false);
    if (item.type === 'record' && item.rawRecord) {
      onOpenRecord(item.rawRecord);
    } else if (item.type === 'template' && item.rawTemplate) {
      onOpenNewRecord(item.rawTemplate.dataTypeId, item.rawTemplate.id);
    } else if (item.type === 'dataType' && item.rawDataType) {
      onSelectType(item.rawDataType.id);
    } else if (item.type === 'field' && item.rawField) {
      if (onOpenSchemaStudio) {
        onOpenSchemaStudio();
      } else {
        onSelectType(item.rawField.dataTypeId);
      }
    }
  };

  // Safe Highlight text helper
  const highlightMatch = (text: string, query: string) => {
    if (!text || !query.trim()) return text;
    const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <mark key={i} className="bg-amber-200/80 text-amber-950 font-semibold px-0.5 rounded">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  const charCount = searchQuery.trim().length;
  const isBelowThreshold = charCount > 0 && charCount < 3;

  return (
    <div ref={containerRef} className="relative z-30 flex-shrink min-w-0">
      {/* Search Input Box */}
      <div
        className={`relative flex items-center transition-all duration-200 w-36 sm:w-48 md:w-60 lg:w-72 max-w-full`}
      >
        <Search
          className={`w-4 h-4 absolute left-3 transition-colors ${
            isFocused ? 'text-indigo-600' : 'text-slate-400'
          }`}
        />
        <input
          ref={inputRef}
          type="text"
          id="global-typeahead-search-input"
          placeholder="Global search (records, fields, templates)..."
          value={searchQuery}
          onChange={(e) => {
            onSetSearchQuery(e.target.value);
            if (e.target.value.trim().length >= 3) {
              setIsOpen(true);
            }
          }}
          onFocus={() => {
            setIsFocused(true);
            if (searchQuery.trim().length >= 3) {
              setIsOpen(true);
            }
          }}
          onBlur={() => {
            setIsFocused(false);
          }}
          onKeyDown={handleKeyDown}
          className={`w-full pl-9 pr-16 py-1.5 bg-slate-50 border rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none transition ${
            isFocused
              ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-white shadow-xs'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        />

        {/* Right side controls: Clear or Keyboard shortcut badge */}
        <div className="absolute right-2.5 flex items-center gap-1">
          {searchQuery ? (
            <button
              onClick={() => {
                onSetSearchQuery('');
                setIsOpen(false);
                inputRef.current?.focus();
              }}
              title="Clear search"
              className="text-slate-400 hover:text-slate-600 p-0.5 rounded hover:bg-slate-200/50"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-100 border border-slate-200 rounded">
              <Command className="w-2.5 h-2.5" />K
            </kbd>
          )}
        </div>
      </div>

      {/* 1-2 Characters Typed Helper Banner */}
      {isBelowThreshold && isFocused && (
        <div className="absolute left-0 mt-1.5 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-2.5 text-xs text-slate-600 animate-in fade-in slide-in-from-top-1 duration-150 flex items-center gap-2">
          <div className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center text-[10px] font-bold shrink-0">
            {charCount}/3
          </div>
          <p className="text-[11px] leading-tight">
            Type at least <span className="font-semibold text-indigo-700">3 characters</span> to activate full-text workspace typeahead.
          </p>
        </div>
      )}

      {/* Typeahead Search Results Dropdown */}
      {isOpen && searchQuery.trim().length >= 3 && (
        <div
          id="global-search-typeahead-menu"
          className="absolute left-0 sm:left-auto sm:right-0 md:left-0 mt-1.5 w-[calc(100vw-2rem)] sm:w-[420px] md:w-[480px] lg:w-[540px] max-w-[90vw] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[500px] animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {/* Header Summary & Category Tabs */}
          <div className="px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span className="text-xs font-semibold text-slate-800">
                Workspace Search: <span className="text-indigo-600 font-bold">"{searchQuery}"</span>
              </span>
              <span className="text-[10px] font-medium text-slate-500 bg-slate-200 px-1.5 py-0.5 rounded-full">
                {allMatches.length} {allMatches.length === 1 ? 'match' : 'matches'}
              </span>
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-1 text-[11px]">
              <button
                onClick={() => setActiveCategory('all')}
                className={`px-2 py-0.5 rounded-md font-medium transition ${
                  activeCategory === 'all'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                All ({categoryCounts.all})
              </button>
              {categoryCounts.record > 0 && (
                <button
                  onClick={() => setActiveCategory('record')}
                  className={`px-2 py-0.5 rounded-md font-medium transition ${
                    activeCategory === 'record'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Records ({categoryCounts.record})
                </button>
              )}
              {categoryCounts.template > 0 && (
                <button
                  onClick={() => setActiveCategory('template')}
                  className={`px-2 py-0.5 rounded-md font-medium transition ${
                    activeCategory === 'template'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Templates ({categoryCounts.template})
                </button>
              )}
              {(categoryCounts.dataType > 0 || categoryCounts.field > 0) && (
                <button
                  onClick={() => setActiveCategory('dataType')}
                  className={`px-2 py-0.5 rounded-md font-medium transition ${
                    activeCategory === 'dataType'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Types ({categoryCounts.dataType + categoryCounts.field})
                </button>
              )}
            </div>
          </div>

          {/* Results List */}
          <div ref={listRef} className="flex-1 overflow-y-auto divide-y divide-slate-100 p-1 max-h-[380px]">
            {filteredMatches.length > 0 ? (
              filteredMatches.map((item, idx) => {
                const isSelected = selectedIndex === idx;
                const colorInfo = COLOR_VARIANTS[item.dataTypeColor] || COLOR_VARIANTS.indigo;

                return (
                  <div
                    key={item.id}
                    data-index={idx}
                    onClick={() => handleSelectItem(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`group px-3 py-2.5 rounded-xl cursor-pointer transition flex items-start gap-3 ${
                      isSelected
                        ? 'bg-indigo-50/80 border border-indigo-200/60 shadow-xs'
                        : 'hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    {/* Item Icon */}
                    <div
                      className={`p-2 rounded-lg shrink-0 mt-0.5 border ${
                        item.type === 'record'
                          ? `${colorInfo.bg} ${colorInfo.text} ${colorInfo.border}`
                          : item.type === 'template'
                          ? 'bg-purple-50 text-purple-700 border-purple-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {getDynamicIcon(item.dataTypeIcon, 'w-4 h-4')}
                    </div>

                    {/* Content Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h4 className="font-semibold text-xs text-slate-900 truncate">
                            {highlightMatch(item.title, searchQuery)}
                          </h4>
                          {/* Type Badge */}
                          <span
                            className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0 border ${
                              item.type === 'record'
                                ? `${colorInfo.badge} ${colorInfo.border}`
                                : item.type === 'template'
                                ? 'bg-purple-100 text-purple-800 border-purple-200'
                                : 'bg-amber-100 text-amber-800 border-amber-200'
                            }`}
                          >
                            {item.type === 'record'
                              ? item.dataTypeName
                              : item.type === 'template'
                              ? 'Template'
                              : 'Schema'}
                          </span>
                        </div>

                        {/* Match Location Indicator */}
                        <span className="text-[10px] font-mono text-slate-400 group-hover:text-indigo-600 shrink-0">
                          {item.matchContext}
                        </span>
                      </div>

                      {/* Snippet / Subtitle */}
                      {item.snippet ? (
                        <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 leading-relaxed bg-white/60 p-1 rounded border border-slate-100/80">
                          {highlightMatch(item.snippet, searchQuery)}
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-400 mt-0.5">{item.subtitle}</p>
                      )}
                    </div>

                    {/* Action Arrow indicator */}
                    <div className="shrink-0 mt-2 text-slate-300 group-hover:text-indigo-600 transition">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 px-4 text-center">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center mb-2">
                  <Search className="w-5 h-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700">No matching workspace items</p>
                <p className="text-[11px] text-slate-500 mt-1 max-w-xs mx-auto">
                  No records, custom fields, or templates matched <span className="font-semibold text-slate-700">"{searchQuery}"</span>.
                </p>
              </div>
            )}
          </div>

          {/* Footer Guide & Shortcuts */}
          <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono">↑</kbd>
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono">↓</kbd>
                <span>navigate</span>
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono">↵</kbd>
                <span>open</span>
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono">esc</kbd>
                <span>close</span>
              </span>
            </div>

            <button
              onClick={() => {
                setIsOpen(false);
              }}
              className="text-indigo-600 hover:text-indigo-800 font-medium text-[11px]"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
