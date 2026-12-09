import React, { useState, useMemo } from 'react';
import {
  DataRecord,
  DataType,
  CustomField,
  ObjectTemplate,
  RecordRelationship,
  RecordRevision,
} from '../types';
import {
  X,
  Edit3,
  Trash2,
  Calendar,
  Clock,
  User,
  Tag,
  Link as LinkIcon,
  MessageSquare,
  History,
  GitCompare,
  ExternalLink,
  Mail,
  CheckCircle2,
  FolderKanban,
  CheckSquare,
  FileText,
  DollarSign,
  Layers,
  Send,
  ArrowRight,
  Sparkles,
  Info,
  RotateCcw,
  Maximize2,
  Network,
  Search,
  Filter,
  MapPin,
  AlertCircle,
  Eye,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { ReviewRevisionsModal } from './ReviewRevisionsModal';
import { RecordGraphTab } from './RecordGraphTab';

interface ViewRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: DataRecord | null;
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
  allRecords: DataRecord[];
  relationships: RecordRelationship[];
  onEditRecord: (record: DataRecord) => void;
  onDeleteRecord: (recordId: string) => void;
  onAddComment: (recordId: string, comment: { authorName: string; content: string }) => void;
  onDeleteComment: (recordId: string, commentId: string) => void;
  onOpenLinkedRecord: (recordId: string) => void;
  onRestoreRevision: (recordId: string, revision: RecordRevision) => void;
  onDecomposeNoteIntoTasks?: (note: DataRecord) => void;
}

export function ViewRecordModal({
  isOpen,
  onClose,
  record,
  dataTypes,
  customFields,
  templates,
  allRecords,
  relationships,
  onEditRecord,
  onDeleteRecord,
  onAddComment,
  onDeleteComment,
  onOpenLinkedRecord,
  onRestoreRevision,
  onDecomposeNoteIntoTasks,
}: ViewRecordModalProps) {
  if (!isOpen || !record) return null;

  const [activeTab, setActiveTab] = useState<'overview' | 'content' | 'graph' | 'history' | 'comments'>('overview');
  const [contentSearchQuery, setContentSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [newCommentText, setNewCommentText] = useState('');
  const [newCommentAuthor, setNewCommentAuthor] = useState('Admin User');
  const [reviewRevisionsOpen, setReviewRevisionsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const currentDataType = dataTypes.find((dt) => dt.id === record.dataTypeId);
  const typeFields = customFields.filter((cf) => cf.dataTypeId === record.dataTypeId);
  const currentTemplate = templates.find((t) => t.id === record.templateId);

  const revisions = record.revisions || [];
  const fieldHistory = record.fieldHistory || [];
  const comments = record.comments || [];

  // Connected relationships
  const outgoingRels = relationships.filter((rel) => rel.sourceRecordId === record.id);
  const incomingRels = relationships.filter((rel) => rel.targetRecordId === record.id);
  const totalRelationships = outgoingRels.length + incomingRels.length;

  // Memoized grouped linked records by DataType
  interface LinkedRecordItem {
    record: DataRecord;
    dataType: DataType | undefined;
    direction: 'outgoing' | 'incoming' | 'both';
    relationship: RecordRelationship;
    roleLabel: string;
  }

  const groupedLinkedData = useMemo(() => {
    const seenMap = new Map<string, LinkedRecordItem>();

    outgoingRels.forEach((rel) => {
      const targetRec = allRecords.find((r) => r.id === rel.targetRecordId);
      if (targetRec) {
        const item: LinkedRecordItem = {
          record: targetRec,
          dataType: dataTypes.find((dt) => dt.id === targetRec.dataTypeId),
          direction: 'outgoing',
          relationship: rel,
          roleLabel: rel.fieldId.replace(/_rel|_id/g, '').replace(/_/g, ' '),
        };
        seenMap.set(targetRec.id, item);
      }
    });

    incomingRels.forEach((rel) => {
      const sourceRec = allRecords.find((r) => r.id === rel.sourceRecordId);
      if (sourceRec) {
        if (seenMap.has(sourceRec.id)) {
          const existing = seenMap.get(sourceRec.id)!;
          existing.direction = 'both';
          existing.roleLabel = `${existing.roleLabel} • ${rel.fieldId.replace(/_rel|_id/g, '').replace(/_/g, ' ')}`;
        } else {
          const item: LinkedRecordItem = {
            record: sourceRec,
            dataType: dataTypes.find((dt) => dt.id === sourceRec.dataTypeId),
            direction: 'incoming',
            relationship: rel,
            roleLabel: rel.fieldId.replace(/_rel|_id/g, '').replace(/_/g, ' '),
          };
          seenMap.set(sourceRec.id, item);
        }
      }
    });

    const allLinked = Array.from(seenMap.values());

    // Type counts
    const countsByType: Record<string, number> = {};
    allLinked.forEach((i) => {
      countsByType[i.record.dataTypeId] = (countsByType[i.record.dataTypeId] || 0) + 1;
    });

    // Filter by query and type
    const filtered = allLinked.filter((item) => {
      if (selectedTypeFilter !== 'all' && item.record.dataTypeId !== selectedTypeFilter) {
        return false;
      }
      if (contentSearchQuery.trim()) {
        const q = contentSearchQuery.toLowerCase();
        const matchTitle = item.record.title.toLowerCase().includes(q);
        const matchType = (item.dataType?.name || '').toLowerCase().includes(q);
        const matchFields = Object.values(item.record.fields || {}).some(
          (v) => typeof v === 'string' && v.toLowerCase().includes(q)
        );
        return matchTitle || matchType || matchFields;
      }
      return true;
    });

    // Group by DataType
    const groups: {
      dataType: DataType | undefined;
      dataTypeId: string;
      items: LinkedRecordItem[];
    }[] = [];

    dataTypes.forEach((dt) => {
      const matched = filtered.filter((i) => i.record.dataTypeId === dt.id);
      if (matched.length > 0) {
        groups.push({
          dataType: dt,
          dataTypeId: dt.id,
          items: matched,
        });
      }
    });

    // Catch any remaining types
    const handledIds = new Set(dataTypes.map((dt) => dt.id));
    filtered.forEach((i) => {
      if (!handledIds.has(i.record.dataTypeId)) {
        handledIds.add(i.record.dataTypeId);
        groups.push({
          dataType: undefined,
          dataTypeId: i.record.dataTypeId,
          items: filtered.filter((x) => x.record.dataTypeId === i.record.dataTypeId),
        });
      }
    });

    return { allLinked, filtered, groups, countsByType };
  }, [outgoingRels, incomingRels, allRecords, dataTypes, selectedTypeFilter, contentSearchQuery]);

  // Extract rich details from linked records
  const getLinkedItemDetails = (rec: DataRecord) => {
    const f = rec.fields || {};
    let status: { label: string; color: string } | null = null;
    let priority: { label: string; color: string } | null = null;
    let category: string | null = null;
    let dateStr: string | null = null;
    let location: string | null = null;
    let estHours: number | null = null;
    let budget: number | null = null;
    let snippet: string | null = null;
    let tags: string[] = [];

    // Status
    if (f.task_status) {
      const opt = customFields.find((cf) => cf.id === 'task_status')?.options?.find((o) => o.value === f.task_status);
      status = { label: opt?.label || f.task_status, color: opt?.color || 'blue' };
    } else if (f.proj_status) {
      const opt = customFields.find((cf) => cf.id === 'proj_status')?.options?.find((o) => o.value === f.proj_status);
      status = { label: opt?.label || f.proj_status, color: opt?.color || 'emerald' };
    } else if (f.status) {
      status = { label: String(f.status), color: 'slate' };
    }

    // Priority
    if (f.task_priority) {
      const p = String(f.task_priority).toLowerCase();
      priority = {
        label: p.toUpperCase(),
        color: p === 'urgent' ? 'rose' : p === 'high' ? 'amber' : p === 'medium' ? 'sky' : 'slate',
      };
    } else if (f.priority) {
      priority = { label: String(f.priority).toUpperCase(), color: 'slate' };
    }

    // Category
    if (f.note_category) {
      const opt = customFields.find((cf) => cf.id === 'note_category')?.options?.find((o) => o.value === f.note_category);
      category = opt?.label || f.note_category;
    }

    // Dates
    if (f.task_due_date) {
      dateStr = `Due ${f.task_due_date}`;
    } else if (f.event_date) {
      try {
        dateStr = new Date(f.event_date).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });
      } catch {
        dateStr = f.event_date;
      }
    } else if (f.proj_target_date) {
      dateStr = `Target ${f.proj_target_date}`;
    }

    // Location
    if (f.event_location) {
      location = String(f.event_location);
    }

    // Hours & Budget
    if (f.task_estimated_hours) {
      estHours = Number(f.task_estimated_hours);
    }
    if (f.proj_budget) {
      budget = Number(f.proj_budget);
    }

    // Tags
    if (Array.isArray(f.task_tags)) {
      tags = f.task_tags;
    } else if (Array.isArray(f.tags)) {
      tags = f.tags;
    }

    // Content preview snippet
    const rawContent = f.note_content || f.task_notes || f.proj_summary || f.description;
    if (typeof rawContent === 'string' && rawContent.trim()) {
      const cleaned = rawContent
        .replace(/#+\s/g, '')
        .replace(/\*\*|__/g, '')
        .replace(/\*|_/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/`{1,3}[^`]*`{1,3}/g, '')
        .replace(/\n+/g, ' ')
        .trim();
      if (cleaned.length > 115) {
        snippet = cleaned.substring(0, 112) + '…';
      } else {
        snippet = cleaned;
      }
    }

    return { status, priority, category, dateStr, location, estHours, budget, snippet, tags };
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    onAddComment(record.id, {
      authorName: newCommentAuthor.trim() || 'Admin User',
      content: newCommentText.trim(),
    });
    setNewCommentText('');
  };

  const getDynamicIcon = (iconName?: string, className = 'w-4 h-4') => {
    switch (iconName) {
      case 'FolderKanban':
        return <FolderKanban className={className} />;
      case 'CheckSquare':
        return <CheckSquare className={className} />;
      case 'FileText':
        return <FileText className={className} />;
      case 'Calendar':
        return <Calendar className={className} />;
      default:
        return <Layers className={className} />;
    }
  };

  const getTypeColor = (color?: string) => {
    switch (color) {
      case 'indigo':
        return { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', pill: 'bg-indigo-600' };
      case 'emerald':
        return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', pill: 'bg-emerald-600' };
      case 'amber':
        return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', pill: 'bg-amber-600' };
      case 'rose':
        return { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', pill: 'bg-rose-600' };
      default:
        return { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200', pill: 'bg-slate-700' };
    }
  };

  const colorStyles = getTypeColor(currentDataType?.color);

  // Render field value cleanly for View mode
  const renderViewFieldValue = (field: CustomField) => {
    const val = record.fields?.[field.id];

    if (val === undefined || val === null || val === '') {
      return <span className="text-slate-400 italic text-xs">Not specified</span>;
    }

    switch (field.type) {
      case 'select': {
        const opt = field.options?.find((o) => o.value === val);
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200">
            {opt?.label || val}
          </span>
        );
      }

      case 'multiselect': {
        const arr = Array.isArray(val) ? val : [val];
        if (arr.length === 0) return <span className="text-slate-400 italic text-xs">None</span>;
        return (
          <div className="flex flex-wrap gap-1.5">
            {arr.map((itemVal) => {
              const opt = field.options?.find((o) => o.value === itemVal);
              return (
                <span
                  key={itemVal}
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"
                >
                  <Tag className="w-3 h-3 mr-1 text-slate-400" />
                  {opt?.label || itemVal}
                </span>
              );
            })}
          </div>
        );
      }

      case 'currency': {
        return (
          <span className="text-base font-bold text-slate-900 font-mono flex items-center gap-1">
            <DollarSign className="w-4 h-4 text-emerald-600" />
            {Number(val).toLocaleString()}
          </span>
        );
      }

      case 'date':
      case 'datetime': {
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            {new Date(val).toLocaleDateString(undefined, {
              weekday: 'short',
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </span>
        );
      }

      case 'url': {
        return (
          <a
            href={val}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 hover:underline font-medium break-all"
          >
            <span>{val}</span>
            <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
          </a>
        );
      }

      case 'email': {
        return (
          <a
            href={`mailto:${val}`}
            className="inline-flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 hover:underline font-medium"
          >
            <Mail className="w-3.5 h-3.5 text-slate-400" />
            <span>{val}</span>
          </a>
        );
      }

      case 'boolean': {
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              val ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {val ? 'Yes / Enabled' : 'No / Disabled'}
          </span>
        );
      }

      case 'relationship': {
        const targetIds = Array.isArray(val) ? val : [val];
        return (
          <div className="flex flex-wrap gap-2">
            {targetIds.map((tId: string) => {
              const targetRecord = allRecords.find((r) => r.id === tId);
              if (!targetRecord) return null;
              const targetType = dataTypes.find((dt) => dt.id === targetRecord.dataTypeId);
              return (
                <button
                  key={tId}
                  type="button"
                  onClick={() => onOpenLinkedRecord(tId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-medium transition cursor-pointer group shadow-2xs"
                >
                  <LinkIcon className="w-3 h-3 text-indigo-400 group-hover:text-indigo-600" />
                  <span>{targetRecord.title}</span>
                  {targetType && (
                    <span className="text-[10px] text-indigo-500 font-normal">({targetType.singularName})</span>
                  )}
                </button>
              );
            })}
          </div>
        );
      }

      case 'markdown': {
        return (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-xs leading-relaxed space-y-2 max-w-none">
            <div className="prose prose-sm max-w-none prose-slate">
              <ReactMarkdown>{String(val)}</ReactMarkdown>
            </div>
          </div>
        );
      }

      default: {
        return <p className="text-xs text-slate-800 whitespace-pre-wrap font-medium">{String(val)}</p>;
      }
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-slate-900/60 backdrop-blur-xs">
        <div className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
          {/* Top Header Bar */}
          <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between flex-shrink-0">
            {/* Left Type & Meta Info */}
            <div className="flex items-center gap-3 min-w-0">
              <div className={`p-2.5 rounded-xl ${colorStyles.bg} ${colorStyles.text} border ${colorStyles.border}`}>
                {getDynamicIcon(currentDataType?.icon, 'w-5 h-5')}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${colorStyles.bg} ${colorStyles.text}`}>
                    {currentDataType?.singularName || 'Record'}
                  </span>
                  {currentTemplate && (
                    <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
                      <span>•</span>
                      <span>{currentTemplate.name}</span>
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
                    ID: {record.id}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 truncate mt-0.5">
                  {record.title}
                </h2>
              </div>
            </div>

            {/* Right Header Action Buttons */}
            <div className="flex items-center gap-2 flex-shrink-0">
              {/* AI Decompose for Notes */}
              {record.dataTypeId === 'notes' && onDecomposeNoteIntoTasks && (
                <button
                  type="button"
                  onClick={() => {
                    onDecomposeNoteIntoTasks(record);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-xl text-xs font-semibold transition cursor-pointer shadow-2xs"
                  title="Extract actionable tasks using Gemini AI"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  <span className="hidden sm:inline">Decompose with Gemini</span>
                </button>
              )}

              {/* Review Revisions button (if revisions exist or history is enabled) */}
              {currentDataType?.enableRecordHistory !== false && (
                <button
                  type="button"
                  onClick={() => setReviewRevisionsOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition cursor-pointer shadow-2xs"
                  title="Compare historical revisions and 3-way merge"
                >
                  <History className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="hidden sm:inline">Revisions</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                    {revisions.length}
                  </span>
                </button>
              )}

              {/* Primary Edit Button */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditRecord(record);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer shadow-xs"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Record</span>
              </button>

              {/* Delete button */}
              {confirmDelete ? (
                <div className="flex items-center gap-1 bg-rose-50 p-1 rounded-xl border border-rose-200">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteRecord(record.id);
                      onClose();
                    }}
                    className="px-2 py-1 bg-rose-600 text-white rounded-lg text-[11px] font-bold hover:bg-rose-700 transition cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 text-slate-600 hover:text-slate-900 text-[11px] font-medium transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition cursor-pointer"
                  title="Delete record"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              {/* Close Button */}
              <button
                type="button"
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation Tab Bar */}
          <div className="px-6 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'overview'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Overview & Attributes</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('content')}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'content'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Linked Content ({groupedLinkedData.allLinked.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('graph')}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'graph'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Network className="w-3.5 h-3.5" />
                <span>Cross-Entity Graph ({groupedLinkedData.allLinked.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'history'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Revisions & History ({revisions.length + fieldHistory.length})</span>
              </button>

              {currentDataType?.enableComments !== false && (
                <button
                  type="button"
                  onClick={() => setActiveTab('comments')}
                  className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'comments'
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Discussion ({comments.length})</span>
                </button>
              )}
            </div>

            {/* Quick timestamp info */}
            <div className="hidden md:flex items-center gap-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Updated {new Date(record.updatedAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Modal Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50">
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Highlights Card */}
                <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      Core Attributes & Values
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      {typeFields.length} Defined Schema Fields
                    </span>
                  </div>

                  {/* Fields Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {typeFields
                      .filter((f) => f.type !== 'markdown')
                      .map((field) => (
                        <div
                          key={field.id}
                          className="p-3.5 bg-slate-50/70 border border-slate-200/80 rounded-xl space-y-1.5 hover:border-slate-300 transition"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                              {field.name}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {field.type}
                            </span>
                          </div>
                          <div>{renderViewFieldValue(field)}</div>
                        </div>
                      ))}
                  </div>

                  {/* Markdown fields shown full-width */}
                  {typeFields
                    .filter((f) => f.type === 'markdown')
                    .map((field) => (
                      <div key={field.id} className="pt-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-indigo-600" />
                            {field.name}
                          </span>
                          <span className="text-[11px] text-slate-400">Rendered Markdown</span>
                        </div>
                        {renderViewFieldValue(field)}
                      </div>
                    ))}
                </div>

                {/* Fast comments preview if comments enabled */}
                {currentDataType?.enableComments !== false && (
                  <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-indigo-600" />
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          Discussion & Notes ({comments.length})
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('comments')}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition cursor-pointer flex items-center gap-1"
                      >
                        <span>View all</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {comments.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No comments yet. Start a discussion below.</p>
                    ) : (
                      <div className="space-y-2">
                        {comments.slice(-2).map((cmt) => (
                          <div key={cmt.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold text-slate-800">{cmt.authorName}</span>
                              <span className="text-[10px] text-slate-400">{new Date(cmt.createdAt).toLocaleDateString()}</span>
                            </div>
                            <p className="text-slate-600">{cmt.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Linked Content Tab (Grouped by Type with Rich Metadata) */}
            {activeTab === 'content' && (
              <div className="space-y-6">
                <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-5">
                  {/* Tab Section Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                          <span>Linked Content</span>
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-semibold border border-indigo-100 font-mono">
                            {groupedLinkedData.allLinked.length} Connected Records
                          </span>
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Cross-entity objects organized by data type with status, attributes, and content previews.
                        </p>
                      </div>
                    </div>

                    {/* Quick Search & Filter Controls */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={contentSearchQuery}
                          onChange={(e) => setContentSearchQuery(e.target.value)}
                          placeholder="Search linked content..."
                          className="pl-8 pr-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-44"
                        />
                        {contentSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setContentSearchQuery('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Type Filter Quick Jump Pills */}
                  {groupedLinkedData.allLinked.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pb-1">
                      <button
                        type="button"
                        onClick={() => setSelectedTypeFilter('all')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${
                          selectedTypeFilter === 'all'
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        <span>All</span>
                        <span className="text-[10px] opacity-75 font-mono">({groupedLinkedData.allLinked.length})</span>
                      </button>

                      {dataTypes
                        .filter((dt) => (groupedLinkedData.countsByType[dt.id] || 0) > 0)
                        .map((dt) => {
                          const count = groupedLinkedData.countsByType[dt.id] || 0;
                          const isSelected = selectedTypeFilter === dt.id;
                          return (
                            <button
                              key={dt.id}
                              type="button"
                              onClick={() => setSelectedTypeFilter(isSelected ? 'all' : dt.id)}
                              className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${
                                isSelected
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                              }`}
                            >
                              <span>{dt.name}</span>
                              <span className="text-[10px] opacity-75 font-mono">({count})</span>
                            </button>
                          );
                        })}
                    </div>
                  )}

                  {/* Body: No Linked Records at all */}
                  {groupedLinkedData.allLinked.length === 0 ? (
                    <div className="p-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                        <LinkIcon className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800">No linked records yet</p>
                        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                          Link this record to tasks, notes, or events by editing this record or referencing it in related items.
                        </p>
                      </div>
                    </div>
                  ) : groupedLinkedData.filtered.length === 0 ? (
                    /* Search had no results */
                    <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-slate-500 text-xs">
                      No linked records found matching "{contentSearchQuery}".{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setContentSearchQuery('');
                          setSelectedTypeFilter('all');
                        }}
                        className="text-indigo-600 font-semibold underline ml-1 cursor-pointer"
                      >
                        Clear filters
                      </button>
                    </div>
                  ) : (
                    /* Render records grouped by DataType */
                    <div className="space-y-6">
                      {groupedLinkedData.groups.map((group) => {
                        const dt = group.dataType;
                        const typeTheme = getTypeColor(dt?.color);
                        return (
                          <div key={group.dataTypeId} className="space-y-3">
                            {/* Group Header */}
                            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                              <div className="flex items-center gap-2">
                                <div className={`p-1.5 rounded-lg ${typeTheme.bg} ${typeTheme.text}`}>
                                  {getDynamicIcon(dt?.icon, 'w-4 h-4')}
                                </div>
                                <h5 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                                  {dt?.name || group.dataTypeId}
                                </h5>
                                <span className="text-[11px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full font-mono font-medium">
                                  {group.items.length} {group.items.length === 1 ? (dt?.singularName || 'Item') : (dt?.name || 'Items')}
                                </span>
                              </div>
                            </div>

                            {/* Group Cards Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                              {group.items.map((item) => {
                                const details = getLinkedItemDetails(item.record);
                                return (
                                  <button
                                    key={item.record.id}
                                    type="button"
                                    onClick={() => onOpenLinkedRecord(item.record.id)}
                                    className="p-4 bg-slate-50/80 hover:bg-white border border-slate-200 hover:border-indigo-300 rounded-xl flex flex-col text-left transition duration-150 cursor-pointer group shadow-2xs hover:shadow-md space-y-2.5 relative"
                                  >
                                    {/* Top Row: Type Pill, ID & Role */}
                                    <div className="flex items-center justify-between w-full">
                                      <div className="flex items-center gap-1.5">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${typeTheme.bg} ${typeTheme.text} border ${typeTheme.border}`}>
                                          {dt?.singularName || 'Object'}
                                        </span>
                                        <span className="text-[10px] text-slate-400 font-mono">
                                          #{item.record.id.replace('rec_', '')}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-1 text-[10px] text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                                        <span>{item.direction === 'outgoing' ? 'Outgoing' : 'Child Record'}</span>
                                        <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-indigo-600 transition" />
                                      </div>
                                    </div>

                                    {/* Record Title */}
                                    <h6 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition line-clamp-2">
                                      {item.record.title}
                                    </h6>

                                    {/* Attribute Badges Row: Status, Priority, Category, Date, Hours, Location */}
                                    <div className="flex items-center gap-2 flex-wrap pt-0.5">
                                      {/* Status */}
                                      {details.status && (
                                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                          details.status.color === 'emerald'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : details.status.color === 'rose'
                                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                                            : details.status.color === 'purple'
                                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                                            : 'bg-blue-50 text-blue-700 border-blue-200'
                                        }`}>
                                          <span
                                            className={`w-1.5 h-1.5 rounded-full ${
                                              details.status.color === 'emerald'
                                                ? 'bg-emerald-500'
                                                : details.status.color === 'rose'
                                                ? 'bg-rose-500'
                                                : details.status.color === 'purple'
                                                ? 'bg-purple-500'
                                                : 'bg-blue-500'
                                            }`}
                                          />
                                          {details.status.label}
                                        </span>
                                      )}

                                      {/* Priority */}
                                      {details.priority && (
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase border ${
                                          details.priority.color === 'rose'
                                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                                            : details.priority.color === 'amber'
                                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                                            : 'bg-sky-50 text-sky-700 border-sky-200'
                                        }`}>
                                          {details.priority.label}
                                        </span>
                                      )}

                                      {/* Category */}
                                      {details.category && (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                          {details.category}
                                        </span>
                                      )}

                                      {/* Schedule / Due Date */}
                                      {details.dateStr && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                                          <Calendar className="w-3 h-3 text-slate-400" />
                                          {details.dateStr}
                                        </span>
                                      )}

                                      {/* Hours */}
                                      {details.estHours && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                                          <Clock className="w-3 h-3 text-slate-400" />
                                          {details.estHours}h
                                        </span>
                                      )}

                                      {/* Budget */}
                                      {details.budget && (
                                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 font-mono">
                                          <DollarSign className="w-3 h-3 text-emerald-600" />
                                          {details.budget.toLocaleString()}
                                        </span>
                                      )}

                                      {/* Location */}
                                      {details.location && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200 truncate max-w-[150px]">
                                          <MapPin className="w-3 h-3 text-slate-400 flex-shrink-0" />
                                          <span className="truncate">{details.location}</span>
                                        </span>
                                      )}
                                    </div>

                                    {/* Excerpt / Note Content Preview */}
                                    {details.snippet && (
                                      <div className="p-2.5 bg-white rounded-lg border border-slate-200 text-slate-600 text-xs italic line-clamp-2 leading-relaxed">
                                        "{details.snippet}"
                                      </div>
                                    )}

                                    {/* Tags */}
                                    {details.tags.length > 0 && (
                                      <div className="flex items-center gap-1 flex-wrap pt-0.5">
                                        {details.tags.map((tg) => (
                                          <span
                                            key={tg}
                                            className="inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded bg-slate-200/70 text-slate-700"
                                          >
                                            #{tg}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    {/* Footer Link Context */}
                                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 w-full">
                                      <span className="truncate">
                                        Field: <strong className="text-slate-600 font-medium">{item.roleLabel}</strong>
                                      </span>
                                      <span className="text-indigo-600 font-semibold group-hover:underline flex items-center gap-0.5">
                                        <span>Inspect</span>
                                        <ArrowRight className="w-3 h-3" />
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Cross-Entity Knowledge Graph Tab */}
            {activeTab === 'graph' && (
              <div className="space-y-4">
                <RecordGraphTab
                  currentRecord={record}
                  dataTypes={dataTypes}
                  customFields={customFields}
                  allRecords={allRecords}
                  relationships={relationships}
                  onOpenLinkedRecord={onOpenLinkedRecord}
                />
              </div>
            )}

            {/* History & Revisions Tab */}
            {activeTab === 'history' && (
              <div className="space-y-6">
                {/* Full Snapshot Revisions Section */}
                <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <GitCompare className="w-4 h-4 text-indigo-600" />
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          Full Record Snapshot Revisions ({revisions.length})
                        </h4>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Historical point-in-time states saved like WordPress post revisions.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReviewRevisionsOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer shadow-2xs"
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      <span>Compare Revisions (3-Way Merge)</span>
                    </button>
                  </div>

                  {revisions.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
                      No full snapshot revisions recorded yet. Revisions are created automatically whenever you edit and save the record.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {revisions.map((rev) => (
                        <div
                          key={rev.id}
                          className="p-4 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-xl transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold uppercase tracking-wider">
                                Revision #{rev.revisionNumber}
                              </span>
                              <span className="text-xs font-bold text-slate-800">{rev.title}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-3">
                              <span className="flex items-center gap-1">
                                <User className="w-3 h-3 text-slate-400" />
                                {rev.author}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                {new Date(rev.createdAt).toLocaleString()}
                              </span>
                            </div>
                            {rev.reason && (
                              <p className="text-xs text-slate-600 italic">"{rev.reason}"</p>
                            )}
                            {rev.changes && rev.changes.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-1">
                                {rev.changes.map((ch, idx) => (
                                  <span
                                    key={idx}
                                    className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-medium"
                                  >
                                    {ch.fieldName}: changed
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onRestoreRevision(record.id, rev);
                              }}
                              className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold transition cursor-pointer shadow-2xs"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Restore this Snapshot</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Granular Per-Field Change Timeline */}
                <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <History className="w-4 h-4 text-emerald-600" />
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          Granular Per-Field Audit Trail ({fieldHistory.length})
                        </h4>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Track exactly what field was changed, previous value, new value, and who modified it.
                      </p>
                    </div>
                  </div>

                  {fieldHistory.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
                      No field modification history logged yet.
                    </div>
                  ) : (
                    <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                      {fieldHistory.map((item) => (
                        <div key={item.id} className="relative space-y-1">
                          <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-white" />
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-800">
                                {item.fieldName} modified
                              </span>
                              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {new Date(item.timestamp).toLocaleString()}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 flex items-center gap-1">
                              <span>By</span>
                              <strong className="text-slate-800">{item.author}</strong>
                            </div>
                            <div className="p-2 bg-white rounded border border-slate-200 font-mono text-[11px] space-y-0.5">
                              <div className="text-rose-700 line-through">
                                - {typeof item.oldValue === 'object' ? JSON.stringify(item.oldValue) : String(item.oldValue ?? 'Empty')}
                              </div>
                              <div className="text-emerald-700 font-bold">
                                + {typeof item.newValue === 'object' ? JSON.stringify(item.newValue) : String(item.newValue ?? 'Empty')}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Comments Tab */}
            {activeTab === 'comments' && (
              <div className="space-y-6">
                <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-indigo-600" />
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                        Discussion & Activity Feed ({comments.length})
                      </h4>
                    </div>
                    <span className="text-xs text-slate-400">
                      Collaborate and log milestones
                    </span>
                  </div>

                  {/* Comments list */}
                  <div className="space-y-3">
                    {comments.map((comment) => (
                      <div
                        key={comment.id}
                        className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                              {comment.authorName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <span className="text-xs font-bold text-slate-800 block">
                                {comment.authorName}
                              </span>
                              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {new Date(comment.createdAt).toLocaleString()}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteComment(record.id, comment.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 transition cursor-pointer rounded"
                            title="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs text-slate-700 whitespace-pre-wrap pl-9 leading-relaxed">
                          {comment.content}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* New comment form */}
                  <form onSubmit={handlePostComment} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Author Name..."
                        value={newCommentAuthor}
                        onChange={(e) => setNewCommentAuthor(e.target.value)}
                        className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-48 font-medium"
                      />
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Write a comment, meeting summary, or status update..."
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-2xs"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                          handlePostComment(e);
                        }
                      }}
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">
                        Tip: Press <kbd className="font-mono bg-slate-200 px-1 rounded">Cmd+Enter</kbd> to submit
                      </span>
                      <button
                        type="submit"
                        disabled={!newCommentText.trim()}
                        className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-semibold transition cursor-pointer shadow-2xs"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Post Comment</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span>Created {new Date(record.createdAt).toLocaleDateString()}</span>
              <span>•</span>
              <span>Last updated {new Date(record.updatedAt).toLocaleTimeString()}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditRecord(record);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer shadow-2xs"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Record</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold transition cursor-pointer shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Review Revisions 3-Way Merge & Visual Inspector Sub-Modal */}
      {reviewRevisionsOpen && (
        <ReviewRevisionsModal
          isOpen={reviewRevisionsOpen}
          onClose={() => setReviewRevisionsOpen(false)}
          record={record}
          dataType={currentDataType}
          customFields={customFields}
          onRestoreRevision={(rev) => {
            onRestoreRevision(record.id, rev);
          }}
        />
      )}
    </>
  );
}
