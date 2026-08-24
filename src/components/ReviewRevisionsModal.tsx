import React, { useState } from 'react';
import {
  DataRecord,
  DataType,
  CustomField,
  RecordRevision,
} from '../types';
import {
  History,
  GitCompare,
  ArrowLeft,
  RotateCcw,
  CheckCircle2,
  Calendar,
  User,
  Clock,
  FileText,
  AlertCircle,
  Columns,
  Eye,
} from 'lucide-react';

interface ReviewRevisionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: DataRecord;
  dataType?: DataType;
  customFields: CustomField[];
  onRestoreRevision: (revision: RecordRevision) => void;
}

export function ReviewRevisionsModal({
  isOpen,
  onClose,
  record,
  dataType,
  customFields,
  onRestoreRevision,
}: ReviewRevisionsModalProps) {
  if (!isOpen) return null;

  const revisions = record.revisions || [];
  const typeFields = customFields.filter((f) => f.dataTypeId === record.dataTypeId);

  // Default selection: Compare last revision vs previous (or revision vs current live record)
  const [selectedRevAId, setSelectedRevAId] = useState<string>(
    revisions.length > 1 ? revisions[revisions.length - 2].id : revisions[0]?.id || ''
  );
  const [selectedRevBId, setSelectedRevBId] = useState<string>(
    revisions.length > 0 ? revisions[revisions.length - 1].id : '__current'
  );
  const [compareMode, setCompareMode] = useState<'side_by_side' | 'three_way'>('side_by_side');
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoredSuccess, setRestoredSuccess] = useState<string | null>(null);

  // Resolve Revision objects
  const getRevisionById = (revId: string): { title: string; fields: Record<string, any>; author: string; createdAt: string; reason?: string; revNumber?: number } | null => {
    if (revId === '__current') {
      return {
        title: record.title,
        fields: record.fields || {},
        author: 'Current Live State',
        createdAt: record.updatedAt,
        reason: 'Live record values',
        revNumber: revisions.length + 1,
      };
    }
    const found = revisions.find((r) => r.id === revId);
    return found ? { ...found, revNumber: found.revisionNumber } : null;
  };

  const revA = getRevisionById(selectedRevAId) || (revisions[0] ? { ...revisions[0], revNumber: revisions[0].revisionNumber } : null);
  const revB = getRevisionById(selectedRevBId) || {
    title: record.title,
    fields: record.fields || {},
    author: 'Current Live State',
    createdAt: record.updatedAt,
    reason: 'Live record values',
    revNumber: revisions.length + 1,
  };
  const currentLive = {
    title: record.title,
    fields: record.fields || {},
    author: 'Current Live',
    createdAt: record.updatedAt,
    reason: 'Active Version',
    revNumber: revisions.length + 1,
  };

  const formatFieldValue = (field: CustomField | undefined, val: any) => {
    if (val === undefined || val === null || val === '') return <span className="text-slate-400 italic">Empty</span>;
    if (typeof val === 'boolean') return val ? 'True / Yes' : 'False / No';
    if (Array.isArray(val)) return val.length === 0 ? <span className="text-slate-400 italic">None</span> : val.join(', ');
    if (field?.type === 'currency') return `$${Number(val).toLocaleString()}`;
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  };

  const handleRestore = (rev: RecordRevision) => {
    setIsRestoring(true);
    try {
      onRestoreRevision(rev);
      setRestoredSuccess(`Restored record to Revision #${rev.revisionNumber}`);
      setTimeout(() => {
        setRestoredSuccess(null);
        onClose();
      }, 1200);
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-slate-900/60 backdrop-blur-xs">
      <div className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <GitCompare className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">Review & Compare Revisions</h3>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[11px] font-semibold border border-indigo-500/30">
                  {revisions.length} Snapshots Saved
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate max-w-xl">
                Comparing historical snapshot versions for <strong className="text-slate-200">{record.title}</strong>
              </p>
            </div>
          </div>

          {/* Mode Switcher & Close */}
          <div className="flex items-center gap-3">
            <div className="flex items-center p-1 bg-slate-800 rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setCompareMode('side_by_side')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                  compareMode === 'side_by_side' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Columns className="w-3.5 h-3.5" />
                <span>Side-by-Side (2-Way)</span>
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('three_way')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                  compareMode === 'three_way' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>3-Way Merge Inspector</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status Toast when restored */}
        {restoredSuccess && (
          <div className="bg-emerald-500 text-white px-6 py-2.5 flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{restoredSuccess}</span>
            </div>
          </div>
        )}

        {/* Revision Selector Bar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4 flex-wrap">
            {/* Version A Selector */}
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">Baseline (Version A):</span>
              <select
                value={selectedRevAId}
                onChange={(e) => setSelectedRevAId(e.target.value)}
                className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-2xs"
              >
                {revisions.map((rev) => (
                  <option key={rev.id} value={rev.id}>
                    Rev #{rev.revisionNumber} — {new Date(rev.createdAt).toLocaleDateString()} by {rev.author}
                  </option>
                ))}
              </select>
            </div>

            <span className="text-slate-400 font-bold">vs</span>

            {/* Version B Selector */}
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">Comparison (Version B):</span>
              <select
                value={selectedRevBId}
                onChange={(e) => setSelectedRevBId(e.target.value)}
                className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-2xs"
              >
                <option value="__current">Live Current Record (Active)</option>
                {revisions.map((rev) => (
                  <option key={rev.id} value={rev.id}>
                    Rev #{rev.revisionNumber} — {new Date(rev.createdAt).toLocaleDateString()} by {rev.author}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Restore Action for Baseline Version */}
          {selectedRevAId !== '__current' && (
            <div className="flex items-center gap-2">
              {(() => {
                const targetRev = revisions.find((r) => r.id === selectedRevAId);
                if (!targetRev) return null;
                return (
                  <button
                    type="button"
                    onClick={() => handleRestore(targetRev)}
                    disabled={isRestoring}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Rev #{targetRev.revisionNumber}</span>
                  </button>
                );
              })()}
            </div>
          )}
        </div>

        {/* Main Diff Comparison Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-100/70">
          {revisions.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 space-y-3">
              <History className="w-10 h-10 text-slate-300 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800">No revisions recorded yet</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Revisions are automatically captured each time a record's fields or title are updated. Make an edit to create the first historical snapshot.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Revision Metadata Cards */}
              <div className={`grid gap-4 ${compareMode === 'three_way' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {/* Version A Card */}
                <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold text-[10px] uppercase tracking-wider">
                      Version A (Rev #{revA?.revNumber || 1})
                    </span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {revA ? new Date(revA.createdAt).toLocaleString() : 'N/A'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>Author: <strong>{revA?.author || 'System'}</strong></span>
                  </div>
                  {revA?.reason && (
                    <p className="text-xs text-slate-500 italic bg-slate-50 p-2 rounded border border-slate-100">
                      "{revA.reason}"
                    </p>
                  )}
                </div>

                {/* Version B Card */}
                <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold text-[10px] uppercase tracking-wider">
                      {selectedRevBId === '__current' ? 'Version B (Live State)' : `Version B (Rev #${revB?.revNumber})`}
                    </span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {revB ? new Date(revB.createdAt).toLocaleString() : 'N/A'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>Author: <strong>{revB?.author || 'Active User'}</strong></span>
                  </div>
                  {revB?.reason && (
                    <p className="text-xs text-slate-500 italic bg-slate-50 p-2 rounded border border-slate-100">
                      "{revB.reason}"
                    </p>
                  )}
                </div>

                {/* 3rd Column: Current Live State (When 3-Way mode enabled) */}
                {compareMode === 'three_way' && (
                  <div className="p-4 bg-white border-2 border-emerald-200 rounded-xl space-y-2 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase tracking-wider">
                        Active Live State
                      </span>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(record.updatedAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-xs text-slate-700 flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Author: <strong>Current State</strong></span>
                    </div>
                    <p className="text-xs text-slate-500 italic bg-emerald-50/50 p-2 rounded border border-emerald-100">
                      "Present active database record"
                    </p>
                  </div>
                )}
              </div>

              {/* Field by Field Comparison Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Visual Field Comparison & Attributes Diff
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Highlighted rows indicate altered values between versions
                  </span>
                </div>

                <div className="divide-y divide-slate-200 text-xs">
                  {/* Title Row */}
                  {(() => {
                    const valA = revA?.title || '';
                    const valB = revB?.title || '';
                    const isDiff = valA !== valB;
                    return (
                      <div className={`p-4 transition ${isDiff ? 'bg-amber-50/70' : ''}`}>
                        <div className="font-bold text-slate-900 mb-2 flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-slate-400" />
                            Record Title
                          </span>
                          {isDiff && (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                              Modified
                            </span>
                          )}
                        </div>
                        <div className={`grid gap-4 ${compareMode === 'three_way' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                          <div className={`p-2.5 rounded-lg border font-medium ${isDiff ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                            {valA}
                          </div>
                          <div className={`p-2.5 rounded-lg border font-medium ${isDiff ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                            {valB}
                          </div>
                          {compareMode === 'three_way' && (
                            <div className="p-2.5 rounded-lg border bg-slate-50 border-slate-200 text-slate-800 font-medium">
                              {record.title}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Dynamic Custom Fields */}
                  {typeFields.map((field) => {
                    const rawValA = revA?.fields?.[field.id];
                    const rawValB = revB?.fields?.[field.id];
                    const rawLiveVal = record.fields?.[field.id];
                    const isDiff = JSON.stringify(rawValA) !== JSON.stringify(rawValB);

                    return (
                      <div key={field.id} className={`p-4 transition ${isDiff ? 'bg-amber-50/70' : ''}`}>
                        <div className="font-bold text-slate-900 mb-2 flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <span className="text-slate-400 font-normal text-[10px] uppercase tracking-wider">
                              [{field.type}]
                            </span>
                            {field.name}
                          </span>
                          {isDiff ? (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                              Changed Value
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">Identical</span>
                          )}
                        </div>

                        <div className={`grid gap-4 ${compareMode === 'three_way' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                          {/* Version A */}
                          <div
                            className={`p-3 rounded-lg border text-xs whitespace-pre-wrap ${
                              isDiff
                                ? 'bg-rose-50/80 border-rose-200 text-rose-900'
                                : 'bg-slate-50 border-slate-200 text-slate-800'
                            }`}
                          >
                            {formatFieldValue(field, rawValA)}
                          </div>

                          {/* Version B */}
                          <div
                            className={`p-3 rounded-lg border text-xs whitespace-pre-wrap ${
                              isDiff
                                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900 font-medium'
                                : 'bg-slate-50 border-slate-200 text-slate-800'
                            }`}
                          >
                            {formatFieldValue(field, rawValB)}
                          </div>

                          {/* Live 3rd Column */}
                          {compareMode === 'three_way' && (
                            <div className="p-3 rounded-lg border bg-slate-50 border-slate-200 text-slate-800 text-xs whitespace-pre-wrap">
                              {formatFieldValue(field, rawLiveVal)}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between flex-shrink-0">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-indigo-500" />
            <span>Restoring a revision safely updates record fields without losing comments.</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Done Reviewing
          </button>
        </div>
      </div>
    </div>
  );
}
