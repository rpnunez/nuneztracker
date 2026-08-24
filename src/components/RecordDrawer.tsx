import React, { useState, useEffect } from 'react';
import { DataType, CustomField, ObjectTemplate, DataRecord, RecordRelationship, RecordComment } from '../types';
import { getDynamicIcon, COLOR_VARIANTS } from '../lib/icons';
import {
  X,
  Trash2,
  Sparkles,
  Zap,
  Link2,
  ExternalLink,
  Plus,
  Layers,
  FileText,
  Calendar,
  CheckCircle2,
  Clock,
  Tag,
  ArrowRight,
  Eye,
  Edit3,
  MessageSquare,
  Send,
  User,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface RecordDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  record: DataRecord | null;
  initialDataTypeId: string;
  initialTemplateId?: string | null;
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
  allRecords: DataRecord[];
  relationships: RecordRelationship[];
  onSave: (recordData: Partial<DataRecord>) => Promise<any>;
  onDelete?: (recordId: string) => Promise<void>;
  onNavigateToRecord: (recordId: string) => void;
  onDecomposeNoteIntoTasks?: (note: DataRecord) => void;
}

export const RecordDrawer: React.FC<RecordDrawerProps> = ({
  isOpen,
  onClose,
  record,
  initialDataTypeId,
  initialTemplateId,
  dataTypes,
  customFields,
  templates,
  allRecords,
  relationships,
  onSave,
  onDelete,
  onNavigateToRecord,
  onDecomposeNoteIntoTasks,
}) => {
  const isEditing = !!record;
  const dataTypeId = record ? record.dataTypeId : initialDataTypeId;
  const currentDataType = dataTypes.find((dt) => dt.id === dataTypeId) || dataTypes[0];

  const [title, setTitle] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, any>>({});
  const [comments, setComments] = useState<RecordComment[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [newCommentAuthor, setNewCommentAuthor] = useState('Admin User');
  const [activeTab, setActiveTab] = useState<'fields' | 'links'>('fields');
  const [isSaving, setIsSaving] = useState(false);
  const [previewMarkdownFields, setPreviewMarkdownFields] = useState<Record<string, boolean>>({});

  // Relevant fields and templates for this data type
  const typeFields = customFields
    .filter((f) => f.dataTypeId === dataTypeId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const typeTemplates = templates.filter((t) => t.dataTypeId === dataTypeId);

  // Initialize or populate state when record or drawer opens
  useEffect(() => {
    if (record) {
      setTitle(record.title);
      setSelectedTemplateId(record.templateId || null);
      setFields(record.fields || {});
      setComments(record.comments || []);
    } else {
      // New record
      setTitle('');
      setComments([]);
      setNewCommentText('');
      const defaultTmpl = initialTemplateId
        ? typeTemplates.find((t) => t.id === initialTemplateId)
        : typeTemplates.find((t) => t.isDefault) || typeTemplates[0];

      setSelectedTemplateId(defaultTmpl?.id || null);

      const initialFieldValues: Record<string, any> = {};
      typeFields.forEach((f) => {
        if (defaultTmpl && defaultTmpl.defaultValues[f.id] !== undefined) {
          initialFieldValues[f.id] = defaultTmpl.defaultValues[f.id];
        } else if (f.defaultValue !== undefined) {
          initialFieldValues[f.id] = f.defaultValue;
        } else {
          initialFieldValues[f.id] = f.type === 'multiselect' ? [] : (f.type === 'boolean' ? false : '');
        }
      });
      setFields(initialFieldValues);
    }
  }, [record, initialDataTypeId, initialTemplateId, isOpen]);

  // Handle changing template and pre-filling default values
  const handleApplyTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tmpl = typeTemplates.find((t) => t.id === templateId);
    if (tmpl) {
      setFields((prev) => ({
        ...prev,
        ...tmpl.defaultValues,
      }));
    }
  };

  const handleFieldChange = (fieldId: string, val: any) => {
    setFields((prev) => ({ ...prev, [fieldId]: val }));
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;

    const newComment: RecordComment = {
      id: `comment_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recordId: record?.id || '',
      authorName: newCommentAuthor.trim() || 'Anonymous',
      content: newCommentText.trim(),
      createdAt: new Date().toISOString(),
    };

    setComments((prev) => [...prev, newComment]);
    setNewCommentText('');
  };

  const handleDeleteComment = (commentId: string) => {
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsSaving(true);
    try {
      await onSave({
        id: record?.id,
        dataTypeId,
        templateId: selectedTemplateId,
        title: title.trim(),
        fields,
        comments,
      });
      onClose();
    } catch (err) {
      console.error('Failed to save record:', err);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  // Find linked items (both outgoing and incoming relationships)
  const recordId = record?.id || '';
  const outgoingRels = relationships.filter((r) => r.sourceRecordId === recordId);
  const incomingRels = relationships.filter((r) => r.targetRecordId === recordId);

  const colorInfo = COLOR_VARIANTS[currentDataType?.color || 'indigo'];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden select-none">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-2xl bg-white shadow-2xl flex flex-col h-full border-l border-slate-200">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className={`p-1.5 rounded-lg ${colorInfo.bg} ${colorInfo.text} border ${colorInfo.border}`}>
                {getDynamicIcon(currentDataType?.icon || 'FileText', 'w-4 h-4')}
              </span>
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  {isEditing ? `Edit ${currentDataType?.singularName}` : `New ${currentDataType?.singularName}`}
                </span>
                <span className="text-xs text-slate-400 block font-mono">
                  Type ID: {currentDataType?.id}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isEditing && currentDataType?.id === 'notes' && onDecomposeNoteIntoTasks && (
                <button
                  type="button"
                  onClick={() => onDecomposeNoteIntoTasks(record!)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 rounded-lg text-xs font-medium transition"
                  title="Extract Tasks & Action items using Gemini AI"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  <span>Decompose to Tasks</span>
                </button>
              )}

              {isEditing && onDelete && (
                <button
                  type="button"
                  onClick={async () => {
                    if (window.confirm('Delete this record?')) {
                      await onDelete(record.id);
                      onClose();
                    }
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                  title="Delete record"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Subheader: Template & Tabs */}
          <div className="px-6 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between text-xs">
            {/* Template Selector */}
            <div className="flex items-center gap-2">
              <span className="text-slate-400 font-medium">Template:</span>
              <select
                value={selectedTemplateId || ''}
                onChange={(e) => handleApplyTemplate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-xs text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              >
                <option value="">(None / Custom)</option>
                {typeTemplates.map((tmpl) => (
                  <option key={tmpl.id} value={tmpl.id}>
                    {tmpl.name} {tmpl.isDefault ? '★' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Tabs for Fields vs Links */}
            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('fields')}
                className={`px-3 py-1 rounded-md font-medium transition ${
                  activeTab === 'fields' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Fields ({typeFields.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('links')}
                className={`flex items-center gap-1 px-3 py-1 rounded-md font-medium transition ${
                  activeTab === 'links' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Link2 className="w-3 h-3" />
                <span>Relationships ({outgoingRels.length + incomingRels.length})</span>
              </button>
            </div>
          </div>

          {/* Drawer Body Form */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {activeTab === 'fields' ? (
              <>
                {/* Title input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    {currentDataType?.singularName} Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={`e.g. ${currentDataType?.singularName} summary...`}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 font-medium focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition"
                  />
                </div>

                {/* Custom Fields dynamic renderer */}
                <div className="space-y-4 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Custom Attributes & Schema
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Dynamic EAV Layer
                    </span>
                  </div>

                  {typeFields.map((field) => {
                    const val = fields[field.id];

                    // Render based on field type
                    return (
                      <div key={field.id} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                            <span>{field.name}</span>
                            {field.isRequired && <span className="text-rose-500">*</span>}
                            <span className="text-[10px] text-slate-400 font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                              {field.type}
                            </span>
                          </label>
                          {field.description && (
                            <span className="text-[11px] text-slate-400">{field.description}</span>
                          )}
                        </div>

                        {/* 1. SELECT */}
                        {field.type === 'select' && (
                          <select
                            value={val || ''}
                            onChange={(e) => handleFieldChange(field.id, e.target.value)}
                            className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                          >
                            <option value="">Select an option...</option>
                            {field.options?.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}

                        {/* 2. MULTISELECT */}
                        {field.type === 'multiselect' && (
                          <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                            <div className="flex flex-wrap gap-1.5">
                              {field.options?.map((opt) => {
                                const currentArr: string[] = Array.isArray(val) ? val : [];
                                const isChecked = currentArr.includes(opt.value);
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => {
                                      const next = isChecked
                                        ? currentArr.filter((x) => x !== opt.value)
                                        : [...currentArr, opt.value];
                                      handleFieldChange(field.id, next);
                                    }}
                                    className={`px-2 py-1 rounded-md text-xs font-medium transition flex items-center gap-1 ${
                                      isChecked
                                        ? 'bg-indigo-600 text-white shadow-xs'
                                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    <Tag className="w-3 h-3" />
                                    <span>{opt.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* 3. RELATIONSHIP */}
                        {field.type === 'relationship' && (
                          <div className="space-y-1.5">
                            {(() => {
                              const targetTypeId = field.relationshipConfig?.targetTypeId || 'projects';
                              const targetType = dataTypes.find((t) => t.id === targetTypeId);
                              const targetRecords = allRecords.filter((r) => r.dataTypeId === targetTypeId);

                              return (
                                <div className="space-y-1">
                                  <select
                                    value={val || ''}
                                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                    className="w-full px-3 py-1.5 bg-slate-50 border border-indigo-200 rounded-lg text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                  >
                                    <option value="">
                                      Link to {targetType?.singularName || targetTypeId} (None)
                                    </option>
                                    {targetRecords.map((tr) => (
                                      <option key={tr.id} value={tr.id}>
                                        🔗 {tr.title}
                                      </option>
                                    ))}
                                  </select>

                                  {val && (
                                    <div className="flex items-center justify-between px-2.5 py-1.5 bg-indigo-50/70 border border-indigo-100 rounded-md text-xs text-indigo-900">
                                      <div className="flex items-center gap-1.5 truncate">
                                        <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                                        <span className="font-medium truncate">
                                          {targetRecords.find((r) => r.id === val)?.title || val}
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => onNavigateToRecord(val)}
                                        className="text-[11px] text-indigo-600 hover:underline flex items-center gap-0.5"
                                      >
                                        <span>View</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        )}

                        {/* 4. MARKDOWN */}
                        {field.type === 'markdown' && (
                          <div className="border border-slate-200 rounded-lg overflow-hidden">
                            <div className="bg-slate-100 px-3 py-1 flex items-center justify-between border-b border-slate-200 text-xs">
                              <span className="text-slate-500 font-mono">Markdown supported</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewMarkdownFields((prev) => ({
                                    ...prev,
                                    [field.id]: !prev[field.id],
                                  }))
                                }
                                className="flex items-center gap-1 text-slate-600 hover:text-indigo-600 font-medium"
                              >
                                {previewMarkdownFields[field.id] ? (
                                  <>
                                    <Edit3 className="w-3 h-3" />
                                    <span>Edit</span>
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-3 h-3" />
                                    <span>Preview</span>
                                  </>
                                )}
                              </button>
                            </div>

                            {previewMarkdownFields[field.id] ? (
                              <div className="p-3 min-h-[120px] max-h-72 overflow-y-auto prose prose-sm text-xs text-slate-800 bg-white">
                                {val ? (
                                  <ReactMarkdown>{val}</ReactMarkdown>
                                ) : (
                                  <p className="text-slate-400 italic">Nothing to preview yet.</p>
                                )}
                              </div>
                            ) : (
                              <textarea
                                rows={6}
                                placeholder="Enter detailed notes, markdown bullet lists, architecture specs..."
                                value={val || ''}
                                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                className="w-full px-3 py-2 bg-white text-xs text-slate-800 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            )}
                          </div>
                        )}

                        {/* 5. BOOLEAN */}
                        {field.type === 'boolean' && (
                          <div className="flex items-center gap-2 py-1">
                            <input
                              type="checkbox"
                              id={`field_${field.id}`}
                              checked={!!val}
                              onChange={(e) => handleFieldChange(field.id, e.target.checked)}
                              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                            />
                            <label htmlFor={`field_${field.id}`} className="text-xs text-slate-700">
                              {field.name}
                            </label>
                          </div>
                        )}

                        {/* 6. DATE / DATETIME */}
                        {(field.type === 'date' || field.type === 'datetime') && (
                          <input
                            type={field.type === 'datetime' ? 'datetime-local' : 'date'}
                            value={val || ''}
                            onChange={(e) => handleFieldChange(field.id, e.target.value)}
                            className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                          />
                        )}

                        {/* 7. NUMBER / CURRENCY */}
                        {(field.type === 'number' || field.type === 'currency') && (
                          <div className="relative">
                            {field.type === 'currency' && (
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                            )}
                            <input
                              type="number"
                              value={val !== undefined ? val : ''}
                              onChange={(e) => handleFieldChange(field.id, e.target.value ? Number(e.target.value) : '')}
                              className={`w-full ${
                                field.type === 'currency' ? 'pl-7 pr-3' : 'px-3'
                              } py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none`}
                            />
                          </div>
                        )}

                        {/* 8. STANDARD TEXT / URL / EMAIL */}
                        {['text', 'url', 'email'].includes(field.type) && (
                          <input
                            type={field.type === 'email' ? 'email' : (field.type === 'url' ? 'url' : 'text')}
                            value={val || ''}
                            onChange={(e) => handleFieldChange(field.id, e.target.value)}
                            placeholder={`Enter ${field.name.toLowerCase()}...`}
                            className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Comments Section (Enabled per Data Type) */}
                {currentDataType?.enableComments !== false && (
                  <div className="mt-8 pt-6 border-t border-slate-200 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="p-1 rounded bg-indigo-50 text-indigo-700">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          Comments & Activity ({comments.length})
                        </h4>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {comments.length === 0 ? 'No comments yet' : `${comments.length} posted`}
                      </span>
                    </div>

                    {/* Comments List */}
                    <div className="space-y-2.5">
                      {comments.map((comment) => (
                        <div
                          key={comment.id}
                          className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 transition hover:border-slate-300"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[10px]">
                                {comment.authorName.charAt(0).toUpperCase()}
                              </div>
                              <span className="text-xs font-semibold text-slate-800">
                                {comment.authorName}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {new Date(comment.createdAt).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(comment.id)}
                                className="text-slate-400 hover:text-rose-600 p-0.5 rounded transition cursor-pointer"
                                title="Delete comment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="text-xs text-slate-700 whitespace-pre-wrap pl-8">
                            {comment.content}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* New Comment Composer */}
                    <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2 shadow-2xs">
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Your Name / Handle..."
                          value={newCommentAuthor}
                          onChange={(e) => setNewCommentAuthor(e.target.value)}
                          className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 w-44"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Write a comment or note about this record..."
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                            handleAddComment(e);
                          }
                        }}
                      />
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-slate-400">
                          Tip: Press Cmd+Enter to quickly submit comment
                        </span>
                        <button
                          type="button"
                          onClick={handleAddComment}
                          disabled={!newCommentText.trim()}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition cursor-pointer shadow-2xs"
                        >
                          <Send className="w-3 h-3" />
                          <span>Post Comment</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* Relationships Tab */
              <div className="space-y-4">
                <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-lg text-xs text-indigo-900">
                  <div className="font-semibold flex items-center gap-1.5 mb-1">
                    <Link2 className="w-4 h-4 text-indigo-600" />
                    <span>Relational Graph Connections</span>
                  </div>
                  <p className="text-slate-600">
                    This object is interconnected with {outgoingRels.length + incomingRels.length} other items in the workspace database.
                  </p>
                </div>

                {/* Outgoing links */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Linked Targets ({outgoingRels.length})
                  </h4>
                  {outgoingRels.map((rel) => {
                    const targetRecord = allRecords.find((r) => r.id === rel.targetRecordId);
                    const targetType = dataTypes.find((t) => t.id === rel.targetTypeId);
                    return (
                      <div
                        key={rel.id}
                        onClick={() => onNavigateToRecord(rel.targetRecordId)}
                        className="p-2.5 bg-white border border-slate-200 hover:border-indigo-300 rounded-lg flex items-center justify-between cursor-pointer transition group"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="p-1 rounded bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700">
                            {getDynamicIcon(targetType?.icon || 'Folder', 'w-3.5 h-3.5')}
                          </span>
                          <div className="truncate">
                            <p className="text-xs font-medium text-slate-900 group-hover:text-indigo-600 truncate">
                              {targetRecord?.title || rel.targetRecordId}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              Type: {targetType?.name}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600" />
                      </div>
                    );
                  })}
                  {outgoingRels.length === 0 && (
                    <p className="text-xs text-slate-400 italic">No outgoing relationships linked.</p>
                  )}
                </div>

                {/* Incoming links */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Linked Referencing Objects ({incomingRels.length})
                  </h4>
                  {incomingRels.map((rel) => {
                    const sourceRecord = allRecords.find((r) => r.id === rel.sourceRecordId);
                    const sourceType = dataTypes.find((t) => t.id === rel.sourceTypeId);
                    return (
                      <div
                        key={rel.id}
                        onClick={() => onNavigateToRecord(rel.sourceRecordId)}
                        className="p-2.5 bg-white border border-slate-200 hover:border-indigo-300 rounded-lg flex items-center justify-between cursor-pointer transition group"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="p-1 rounded bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700">
                            {getDynamicIcon(sourceType?.icon || 'FileText', 'w-3.5 h-3.5')}
                          </span>
                          <div className="truncate">
                            <p className="text-xs font-medium text-slate-900 group-hover:text-indigo-600 truncate">
                              {sourceRecord?.title || rel.sourceRecordId}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              {sourceType?.name}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600" />
                      </div>
                    );
                  })}
                  {incomingRels.length === 0 && (
                    <p className="text-xs text-slate-400 italic">No incoming referencing objects.</p>
                  )}
                </div>
              </div>
            )}
          </form>

          {/* Footer Action Buttons */}
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 transition"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSaving || !title.trim()}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-medium transition shadow-sm"
            >
              {isSaving ? 'Saving...' : isEditing ? 'Save Changes' : `Create ${currentDataType?.singularName}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
