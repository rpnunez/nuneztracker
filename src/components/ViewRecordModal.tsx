import React, { useState } from 'react';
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
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { ReviewRevisionsModal } from './ReviewRevisionsModal';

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

  const [activeTab, setActiveTab] = useState<'overview' | 'relationships' | 'history' | 'comments'>('overview');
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
                onClick={() => setActiveTab('relationships')}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'relationships'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span>Linked Graph ({totalRelationships})</span>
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

            {/* Relationships Tab */}
            {activeTab === 'relationships' && (
              <div className="space-y-6">
                <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-2xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <LinkIcon className="w-4 h-4 text-indigo-600" />
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                        Linked Records & Cross-Entity Graph
                      </h4>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">
                      {totalRelationships} Connected Objects
                    </span>
                  </div>

                  {totalRelationships === 0 ? (
                    <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
                      <LinkIcon className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs font-semibold text-slate-700">No linked records yet</p>
                      <p className="text-[11px] text-slate-500">
                        Link this record to tasks, notes, or events by editing this record or assigning it in related items.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Outgoing links */}
                      {outgoingRels.length > 0 && (
                        <div className="space-y-2">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            Direct Outgoing References
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {outgoingRels.map((rel) => {
                              const targetRec = allRecords.find((r) => r.id === rel.targetRecordId);
                              if (!targetRec) return null;
                              const targetType = dataTypes.find((dt) => dt.id === targetRec.dataTypeId);
                              return (
                                <button
                                  key={rel.id}
                                  type="button"
                                  onClick={() => onOpenLinkedRecord(targetRec.id)}
                                  className="p-3 bg-slate-50 hover:bg-indigo-50/50 border border-slate-200 hover:border-indigo-200 rounded-xl flex items-center justify-between text-left transition cursor-pointer group"
                                >
                                  <div>
                                    <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">
                                      {targetType?.singularName || 'Object'}
                                    </span>
                                    <h5 className="text-xs font-bold text-slate-800 group-hover:text-indigo-900 mt-0.5">
                                      {targetRec.title}
                                    </h5>
                                  </div>
                                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Incoming links */}
                      {incomingRels.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            Associated Child Records (Tasks, Notes, Events)
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {incomingRels.map((rel) => {
                              const sourceRec = allRecords.find((r) => r.id === rel.sourceRecordId);
                              if (!sourceRec) return null;
                              const sourceType = dataTypes.find((dt) => dt.id === sourceRec.dataTypeId);
                              return (
                                <button
                                  key={rel.id}
                                  type="button"
                                  onClick={() => onOpenLinkedRecord(sourceRec.id)}
                                  className="p-3 bg-slate-50 hover:bg-indigo-50/50 border border-slate-200 hover:border-indigo-200 rounded-xl flex items-center justify-between text-left transition cursor-pointer group"
                                >
                                  <div>
                                    <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">
                                      {sourceType?.singularName || 'Linked Item'}
                                    </span>
                                    <h5 className="text-xs font-bold text-slate-800 group-hover:text-indigo-900 mt-0.5">
                                      {sourceRec.title}
                                    </h5>
                                  </div>
                                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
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
