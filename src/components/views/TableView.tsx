import React, { useState } from 'react';
import { DataType, CustomField, DataRecord, ObjectTemplate, RecordRelationship } from '../../types';
import { getDynamicIcon, COLOR_VARIANTS } from '../../lib/icons';
import {
  ArrowUpDown,
  MoreVertical,
  Plus,
  Eye,
  Link2,
  Tag,
  CheckCircle2,
  Clock,
  Calendar,
  DollarSign,
  FileText,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';

interface TableViewProps {
  records: DataRecord[];
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
  allRecords: DataRecord[];
  relationships: RecordRelationship[];
  currentDataType: DataType | null;
  onOpenRecord: (record: DataRecord) => void;
  onQuickCreateRecord: () => void;
  onUpdateRecordField: (recordId: string, fieldId: string, value: any) => void;
}

export const TableView: React.FC<TableViewProps> = ({
  records,
  dataTypes,
  customFields,
  templates,
  allRecords,
  relationships,
  currentDataType,
  onOpenRecord,
  onQuickCreateRecord,
  onUpdateRecordField,
}) => {
  const [sortField, setSortField] = useState<string>('title');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Relevant custom fields to display as columns
  const visibleFields = currentDataType
    ? customFields
        .filter((f) => f.dataTypeId === currentDataType.id && f.isListVisible !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder)
    : customFields.filter((f) => f.isListVisible !== false).slice(0, 6);

  // Sorting
  const sortedRecords = [...records].sort((a, b) => {
    let valA = sortField === 'title' ? a.title : a.fields[sortField];
    let valB = sortField === 'title' ? b.title : b.fields[sortField];

    if (valA === undefined || valA === null) valA = '';
    if (valB === undefined || valB === null) valB = '';

    if (valA < valB) return sortAsc ? -1 : 1;
    if (valA > valB) return sortAsc ? 1 : -1;
    return 0;
  });

  const toggleSort = (fieldId: string) => {
    if (sortField === fieldId) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(fieldId);
      setSortAsc(true);
    }
  };

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden select-none">
      {/* Table Container */}
      <div className="flex-1 overflow-auto scrollbar-thin scrollbar-thumb-slate-300">
        <table className="w-full text-left border-collapse min-w-[700px]">
          {/* Header */}
          <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4 w-12 text-center text-slate-400">#</th>
              {!currentDataType && <th className="py-3 px-4 w-28">Type</th>}

              <th
                onClick={() => toggleSort('title')}
                className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition min-w-[200px]"
              >
                <div className="flex items-center gap-1.5">
                  <span>Title & Object</span>
                  <ArrowUpDown className="w-3 h-3 text-slate-400" />
                </div>
              </th>

              {visibleFields.map((field) => (
                <th
                  key={field.id}
                  onClick={() => toggleSort(field.id)}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition min-w-[130px]"
                >
                  <div className="flex items-center gap-1.5">
                    <span>{field.name}</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
              ))}

              <th className="py-3 px-4 w-24 text-right">Actions</th>
            </tr>
          </thead>

          {/* Body */}
          <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
            {sortedRecords.map((record, idx) => {
              const dt = dataTypes.find((t) => t.id === record.dataTypeId);
              const tmpl = templates.find((t) => t.id === record.templateId);
              const colorInfo = COLOR_VARIANTS[dt?.color || 'indigo'];

              return (
                <tr
                  key={record.id}
                  onClick={() => onOpenRecord(record)}
                  className="hover:bg-slate-50/80 transition cursor-pointer group"
                >
                  {/* Row index */}
                  <td className="py-3 px-4 text-center text-slate-400 font-mono text-[11px]">
                    {idx + 1}
                  </td>

                  {/* Dynamic Type Badge (if viewing all) */}
                  {!currentDataType && (
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${colorInfo.badge}`}
                      >
                        {getDynamicIcon(dt?.icon || 'FileText', 'w-3 h-3')}
                        <span>{dt?.singularName || record.dataTypeId}</span>
                      </span>
                    </td>
                  )}

                  {/* Title & Template */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      {currentDataType && (
                        <span className={`p-1 rounded ${colorInfo.bg} ${colorInfo.text}`}>
                          {getDynamicIcon(dt?.icon || 'FileText', 'w-3.5 h-3.5')}
                        </span>
                      )}
                      <div>
                        <span className="font-medium text-slate-900 group-hover:text-indigo-600 transition block truncate max-w-sm">
                          {record.title}
                        </span>
                        {tmpl && (
                          <span className="text-[10px] text-slate-400 truncate block">
                            Template: {tmpl.name}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Custom Field Columns */}
                  {visibleFields.map((field) => {
                    const val = record.fields[field.id];

                    return (
                      <td key={field.id} className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        {/* Render based on field type */}
                        {field.type === 'select' && (
                          <div className="relative">
                            {(() => {
                              const opt = field.options?.find((o) => o.value === val);
                              return (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700">
                                  {opt?.label || val || '—'}
                                </span>
                              );
                            })()}
                          </div>
                        )}

                        {field.type === 'multiselect' && (
                          <div className="flex flex-wrap gap-1">
                            {Array.isArray(val) && val.length > 0 ? (
                              val.map((tagVal: string) => (
                                <span
                                  key={tagVal}
                                  className="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 text-[10px] font-mono"
                                >
                                  #{tagVal}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </div>
                        )}

                        {field.type === 'relationship' && (
                          <div>
                            {val ? (
                              (() => {
                                const targetRec = allRecords.find((r) => r.id === val);
                                return (
                                  <span
                                    onClick={() => onOpenRecord(targetRec || record)}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                                  >
                                    <Link2 className="w-3 h-3" />
                                    <span className="truncate max-w-[140px]">
                                      {targetRec?.title || val}
                                    </span>
                                  </span>
                                );
                              })()
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </div>
                        )}

                        {field.type === 'currency' && (
                          <span className="font-mono text-slate-700">
                            {val !== undefined && val !== '' ? `$${Number(val).toLocaleString()}` : '—'}
                          </span>
                        )}

                        {field.type === 'date' && (
                          <span className="text-slate-600 text-[11px] font-mono">
                            {val || '—'}
                          </span>
                        )}

                        {field.type === 'datetime' && (
                          <span className="text-slate-600 text-[11px] font-mono">
                            {val ? val.replace('T', ' ') : '—'}
                          </span>
                        )}

                        {field.type === 'boolean' && (
                          <span className={`inline-block w-3.5 h-3.5 rounded ${val ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                        )}

                        {['text', 'number', 'email', 'url'].includes(field.type) && (
                          <span className="text-slate-700 truncate max-w-[150px] block">
                            {val !== undefined && val !== '' ? String(val) : '—'}
                          </span>
                        )}

                        {field.type === 'markdown' && (
                          <span className="text-slate-400 italic truncate max-w-[150px] block text-[11px]">
                            {val ? 'Markdown content...' : '—'}
                          </span>
                        )}
                      </td>
                    );
                  })}

                  {/* Actions */}
                  <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onOpenRecord(record)}
                      className="p-1 text-slate-400 hover:text-indigo-600 rounded hover:bg-slate-100 transition"
                      title="Open Inspector"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}

            {sortedRecords.length === 0 && (
              <tr>
                <td
                  colSpan={visibleFields.length + (currentDataType ? 3 : 4)}
                  className="py-12 text-center text-slate-400"
                >
                  <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-600">No objects found</p>
                  <p className="text-xs text-slate-400 mt-1">Create a new record or customize the schema.</p>
                  <button
                    onClick={onQuickCreateRecord}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create First Record</span>
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Table Footer Stats */}
      <div className="px-6 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between">
        <span>Showing {sortedRecords.length} records</span>
        <span className="font-mono text-[11px]">
          {visibleFields.length} custom field columns active
        </span>
      </div>
    </div>
  );
};
