import React from 'react';
import { DataType, CustomField, DataRecord, ObjectTemplate, RecordRelationship } from '../../types';
import { getDynamicIcon, COLOR_VARIANTS } from '../../lib/icons';
import {
  CheckCircle2,
  Circle,
  Calendar,
  Link2,
  Clock,
  Pin,
  Tag,
  Repeat,
  Plus,
  FileText,
} from 'lucide-react';

interface ListViewProps {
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

export const ListView: React.FC<ListViewProps> = ({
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
  return (
    <div className="h-full flex flex-col bg-white overflow-hidden select-none">
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2 scrollbar-thin scrollbar-thumb-slate-300">
        {records.map((record) => {
          const dt = dataTypes.find((t) => t.id === record.dataTypeId);
          const colorInfo = COLOR_VARIANTS[dt?.color || 'indigo'];
          const tmpl = templates.find((t) => t.id === record.templateId);

          const statusVal = record.fields.task_status || record.fields.proj_status;
          const isDone = statusVal === 'done' || statusVal === 'completed';

          // Linked project or record
          const relField = customFields.find((f) => f.dataTypeId === record.dataTypeId && f.type === 'relationship');
          const relVal = relField ? record.fields[relField.id] : null;
          const relRecord = relVal ? allRecords.find((r) => r.id === relVal) : null;

          const dueDate = record.fields.task_due_date || record.fields.note_due_date || record.fields.proj_target_date;
          const isPinned = record.fields.note_is_pinned;
          const recurring = record.fields.note_recurring;

          return (
            <div
              key={record.id}
              onClick={() => onOpenRecord(record)}
              className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-4 group ${
                isDone
                  ? 'bg-slate-50 border-slate-200 opacity-75'
                  : 'bg-white border-slate-200/90 hover:border-indigo-400 hover:shadow-xs'
              }`}
            >
              {/* Left Checkbox & Title */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {/* Toggle status */}
                {record.dataTypeId === 'tasks' ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateRecordField(record.id, 'task_status', isDone ? 'todo' : 'done');
                    }}
                    className="p-1 text-slate-400 hover:text-emerald-600 transition"
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 group-hover:text-slate-400" />
                    )}
                  </button>
                ) : (
                  <span className={`p-1.5 rounded-lg ${colorInfo.bg} ${colorInfo.text}`}>
                    {getDynamicIcon(dt?.icon || 'FileText', 'w-4 h-4')}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold ${
                        isDone ? 'line-through text-slate-400' : 'text-slate-900 group-hover:text-indigo-600'
                      } truncate transition`}
                    >
                      {record.title}
                    </span>

                    {isPinned && (
                      <Pin className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                    )}
                  </div>

                  {/* Subline: Template & Project Link */}
                  <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                    {relRecord && (
                      <span className="flex items-center gap-1 text-indigo-600 bg-indigo-50 px-1.5 py-0.2 rounded font-medium truncate max-w-[200px]">
                        <Link2 className="w-3 h-3" />
                        <span className="truncate">{relRecord.title}</span>
                      </span>
                    )}

                    {tmpl && <span className="truncate">Template: {tmpl.name}</span>}
                  </div>
                </div>
              </div>

              {/* Right Attributes (Due Date, Priority, Recurring, Tags) */}
              <div className="flex items-center gap-2.5 shrink-0 text-xs">
                {recurring && recurring !== 'none' && (
                  <span className="flex items-center gap-1 text-[10px] font-medium bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-200">
                    <Repeat className="w-3 h-3 text-purple-500" />
                    <span className="capitalize">{recurring}</span>
                  </span>
                )}

                {record.fields.task_priority && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase font-mono ${
                      record.fields.task_priority === 'urgent'
                        ? 'bg-rose-100 text-rose-700'
                        : record.fields.task_priority === 'high'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {record.fields.task_priority}
                  </span>
                )}

                {dueDate && (
                  <span className="flex items-center gap-1 text-[11px] text-slate-500 font-mono bg-slate-100 px-2 py-0.5 rounded">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>{dueDate}</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {records.length === 0 && (
          <div className="py-16 text-center text-slate-400">
            <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">No items found</p>
            <button
              onClick={onQuickCreateRecord}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Item</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
