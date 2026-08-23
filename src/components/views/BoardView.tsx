import React, { useState } from 'react';
import { DataType, CustomField, DataRecord, ObjectTemplate, RecordRelationship } from '../../types';
import { getDynamicIcon, COLOR_VARIANTS } from '../../lib/icons';
import { Plus, Link2, Tag, Calendar, MoreVertical, Sparkles } from 'lucide-react';

interface BoardViewProps {
  records: DataRecord[];
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
  allRecords: DataRecord[];
  relationships: RecordRelationship[];
  currentDataType: DataType | null;
  onOpenRecord: (record: DataRecord) => void;
  onQuickCreateRecord: (prefilledFields?: Record<string, any>) => void;
  onUpdateRecordField: (recordId: string, fieldId: string, value: any) => void;
}

export const BoardView: React.FC<BoardViewProps> = ({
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
  // Find select fields for grouping
  const groupableFields = customFields.filter(
    (f) => (!currentDataType || f.dataTypeId === currentDataType.id) && f.type === 'select' && f.options && f.options.length > 0
  );

  const [selectedGroupFieldId, setSelectedGroupFieldId] = useState<string>(() => {
    // Default to 'task_status', 'proj_status', 'note_category', or the first select field
    const defaultField = groupableFields.find((f) => f.id.includes('status') || f.id.includes('category'));
    return defaultField?.id || groupableFields[0]?.id || '';
  });

  const activeGroupField = customFields.find((f) => f.id === selectedGroupFieldId) || groupableFields[0];
  const columns = activeGroupField?.options || [
    { value: 'all', label: 'All Items' },
  ];

  return (
    <div className="h-full flex flex-col bg-slate-100 overflow-hidden select-none">
      {/* Board Controls */}
      <div className="px-6 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-medium">Group Board by:</span>
          <select
            value={selectedGroupFieldId}
            onChange={(e) => setSelectedGroupFieldId(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1 text-xs text-slate-800 font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          >
            {groupableFields.map((gf) => (
              <option key={gf.id} value={gf.id}>
                {gf.name} ({dataTypes.find((t) => t.id === gf.dataTypeId)?.singularName})
              </option>
            ))}
            {groupableFields.length === 0 && <option value="">No select fields available</option>}
          </select>
        </div>

        <span className="text-slate-400 font-mono text-[11px]">
          {records.length} cards across {columns.length} columns
        </span>
      </div>

      {/* Kanban Columns Container */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-6 flex gap-5 scrollbar-thin scrollbar-thumb-slate-300">
        {columns.map((col) => {
          // Filter records belonging to this column
          const colRecords = activeGroupField
            ? records.filter((r) => r.fields[activeGroupField.id] === col.value)
            : records;

          return (
            <div
              key={col.value}
              className="w-80 flex-shrink-0 flex flex-col bg-slate-200/70 rounded-xl border border-slate-300/80 max-h-full shadow-2xs"
            >
              {/* Column Header */}
              <div className="p-3 border-b border-slate-300/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                  <h3 className="font-semibold text-xs text-slate-800">{col.label}</h3>
                  <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-full bg-slate-300/80 text-slate-700">
                    {colRecords.length}
                  </span>
                </div>

                <button
                  onClick={() => {
                    if (activeGroupField) {
                      onQuickCreateRecord({ [activeGroupField.id]: col.value });
                    } else {
                      onQuickCreateRecord();
                    }
                  }}
                  className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-slate-300/60 rounded transition"
                  title="Add card to this column"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Column Cards List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-3 scrollbar-thin scrollbar-thumb-slate-400">
                {colRecords.map((record) => {
                  const dt = dataTypes.find((t) => t.id === record.dataTypeId);
                  const colorInfo = COLOR_VARIANTS[dt?.color || 'indigo'];
                  const tmpl = templates.find((t) => t.id === record.templateId);

                  // Extract relationship values
                  const relField = customFields.find(
                    (f) => f.dataTypeId === record.dataTypeId && f.type === 'relationship'
                  );
                  const relVal = relField ? record.fields[relField.id] : null;
                  const relRecord = relVal ? allRecords.find((r) => r.id === relVal) : null;

                  // Extract due date or date field
                  const dateField = customFields.find(
                    (f) => f.dataTypeId === record.dataTypeId && (f.type === 'date' || f.type === 'datetime')
                  );
                  const dateVal = dateField ? record.fields[dateField.id] : null;

                  return (
                    <div
                      key={record.id}
                      onClick={() => onOpenRecord(record)}
                      className="p-3.5 bg-white rounded-lg border border-slate-200/90 hover:border-indigo-400 shadow-xs hover:shadow-md transition cursor-pointer group space-y-2.5"
                    >
                      {/* Top Type & Template badge */}
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${colorInfo.badge}`}
                        >
                          {getDynamicIcon(dt?.icon || 'FileText', 'w-3 h-3')}
                          <span>{dt?.singularName}</span>
                        </span>

                        {dateVal && (
                          <span className="flex items-center gap-1 text-[10px] text-slate-500 font-mono">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            <span>{dateVal.substring(0, 10)}</span>
                          </span>
                        )}
                      </div>

                      {/* Title */}
                      <h4 className="font-semibold text-xs text-slate-900 group-hover:text-indigo-600 transition leading-snug">
                        {record.title}
                      </h4>

                      {/* Linked Parent Record (e.g. Project) */}
                      {relRecord && (
                        <div className="flex items-center gap-1 text-[11px] text-indigo-700 bg-indigo-50/80 px-2 py-0.5 rounded border border-indigo-100/80 truncate">
                          <Link2 className="w-3 h-3 text-indigo-500 shrink-0" />
                          <span className="truncate font-medium">{relRecord.title}</span>
                        </div>
                      )}

                      {/* Tags */}
                      {record.fields.task_tags && Array.isArray(record.fields.task_tags) && (
                        <div className="flex flex-wrap gap-1">
                          {record.fields.task_tags.map((tag: string) => (
                            <span
                              key={tag}
                              className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[10px] font-mono"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Move Column Quick Action */}
                      {activeGroupField && (
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                          <span>Move status:</span>
                          <select
                            value={record.fields[activeGroupField.id] || ''}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              e.stopPropagation();
                              onUpdateRecordField(record.id, activeGroupField.id, e.target.value);
                            }}
                            className="text-[10px] bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-slate-700 focus:outline-none"
                          >
                            {columns.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}

                {colRecords.length === 0 && (
                  <div className="py-8 text-center text-slate-400 text-xs italic">
                    No records in this column
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
