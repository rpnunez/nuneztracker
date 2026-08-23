import React, { useState } from 'react';
import { DataType, CustomField, DataRecord, ObjectTemplate, RecordRelationship } from '../../types';
import { getDynamicIcon, COLOR_VARIANTS } from '../../lib/icons';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, Link2, Plus } from 'lucide-react';

interface CalendarViewProps {
  records: DataRecord[];
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
  allRecords: DataRecord[];
  relationships: RecordRelationship[];
  currentDataType: DataType | null;
  onOpenRecord: (record: DataRecord) => void;
  onQuickCreateRecord: (prefilledFields?: Record<string, any>) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  records,
  dataTypes,
  customFields,
  templates,
  allRecords,
  relationships,
  currentDataType,
  onOpenRecord,
  onQuickCreateRecord,
}) => {
  // Fixed calendar base: August / September 2026
  const [currentMonth, setCurrentMonth] = useState<number>(7); // 7 = August (0-indexed)
  const [currentYear, setCurrentYear] = useState<number>(2026);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Generate days in month
  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
  const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();

  const daysArray: (number | null)[] = [];
  for (let i = 0; i < firstDayIndex; i++) {
    daysArray.push(null);
  }
  for (let i = 1; i <= totalDays; i++) {
    daysArray.push(i);
  }

  // Find records that have a date field matching a given day in this month
  const getRecordsForDay = (day: number) => {
    const monthStr = String(currentMonth + 1).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    const targetDatePattern = `${currentYear}-${monthStr}-${dayStr}`;

    return records.filter((r) => {
      // Check any field that has date or datetime
      return Object.values(r.fields).some((val) => {
        if (typeof val === 'string' && val.startsWith(targetDatePattern)) {
          return true;
        }
        return false;
      });
    });
  };

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden select-none">
      {/* Calendar Header */}
      <div className="px-6 py-3 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">
              {monthNames[currentMonth]} {currentYear}
            </h3>
            <p className="text-[11px] text-slate-500">
              Showing deadlines, scheduled events, and milestones
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handlePrevMonth}
            className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setCurrentMonth(7);
              setCurrentYear(2026);
            }}
            className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 font-medium transition"
          >
            Today (Aug 2026)
          </button>
          <button
            onClick={handleNextMonth}
            className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Days of Week Header */}
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-semibold text-slate-500 py-2">
        <span>Sun</span>
        <span>Mon</span>
        <span>Tue</span>
        <span>Wed</span>
        <span>Thu</span>
        <span>Fri</span>
        <span>Sat</span>
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 grid grid-cols-7 grid-rows-5 border-b border-slate-200 overflow-y-auto">
        {daysArray.map((day, idx) => {
          if (day === null) {
            return (
              <div
                key={`empty_${idx}`}
                className="bg-slate-50/50 border-r border-b border-slate-100 p-2 min-h-[90px]"
              />
            );
          }

          const dayRecords = getRecordsForDay(day);
          const isToday = currentYear === 2026 && currentMonth === 7 && day === 23;

          return (
            <div
              key={`day_${day}`}
              onClick={() => {
                const monthStr = String(currentMonth + 1).padStart(2, '0');
                const dayStr = String(day).padStart(2, '0');
                const dateStr = `${currentYear}-${monthStr}-${dayStr}`;
                onQuickCreateRecord({
                  task_due_date: dateStr,
                  event_date: `${dateStr}T10:00`,
                });
              }}
              className={`border-r border-b border-slate-200 p-1.5 min-h-[100px] flex flex-col justify-between hover:bg-indigo-50/20 transition cursor-pointer group ${
                isToday ? 'bg-indigo-50/40' : 'bg-white'
              }`}
            >
              {/* Day Number */}
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                    isToday
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-700 group-hover:text-indigo-600'
                  }`}
                >
                  {day}
                </span>

                <span className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-indigo-600 p-0.5">
                  <Plus className="w-3 h-3" />
                </span>
              </div>

              {/* Day Records Chips */}
              <div className="space-y-1 mt-1 overflow-hidden">
                {dayRecords.slice(0, 3).map((r) => {
                  const dt = dataTypes.find((t) => t.id === r.dataTypeId);
                  const colorInfo = COLOR_VARIANTS[dt?.color || 'indigo'];

                  return (
                    <div
                      key={r.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenRecord(r);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium truncate flex items-center gap-1 border shadow-2xs ${colorInfo.bg} ${colorInfo.text} ${colorInfo.border} hover:opacity-90 transition`}
                    >
                      <span className="shrink-0">{getDynamicIcon(dt?.icon || 'FileText', 'w-2.5 h-2.5')}</span>
                      <span className="truncate">{r.title}</span>
                    </div>
                  );
                })}

                {dayRecords.length > 3 && (
                  <span className="text-[10px] text-slate-500 font-mono pl-1">
                    +{dayRecords.length - 3} more...
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
