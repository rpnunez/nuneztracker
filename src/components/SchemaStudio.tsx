import React, { useState } from 'react';
import { DataType, CustomField, ObjectTemplate, FieldType } from '../types';
import { getDynamicIcon, AVAILABLE_ICONS, COLOR_VARIANTS } from '../lib/icons';
import {
  Plus,
  Trash2,
  Edit3,
  SlidersHorizontal,
  FolderPlus,
  Sparkles,
  Layers,
  FileText,
  Tag,
  Check,
  X,
  AlertCircle,
  Database,
  ArrowRight,
  Shield,
  Zap,
  MessageSquare,
  History,
} from 'lucide-react';

interface SchemaStudioProps {
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
  onCreateDataType: (data: Partial<DataType>) => Promise<DataType>;
  onUpdateDataType: (id: string, data: Partial<DataType>) => Promise<DataType>;
  onDeleteDataType: (id: string) => Promise<void>;
  onCreateField: (data: Partial<CustomField>) => Promise<CustomField>;
  onUpdateField: (id: string, data: Partial<CustomField>) => Promise<CustomField>;
  onDeleteField: (id: string) => Promise<void>;
  onCreateTemplate: (data: Partial<ObjectTemplate>) => Promise<ObjectTemplate>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onGenerateAiSchema: (description: string) => Promise<any>;
}

export const SchemaStudio: React.FC<SchemaStudioProps> = ({
  dataTypes,
  customFields,
  templates,
  onCreateDataType,
  onUpdateDataType,
  onDeleteDataType,
  onCreateField,
  onUpdateField,
  onDeleteField,
  onCreateTemplate,
  onDeleteTemplate,
  onGenerateAiSchema,
}) => {
  const [selectedTypeId, setSelectedTypeId] = useState<string>(dataTypes[0]?.id || 'projects');
  const [studioTab, setStudioTab] = useState<'fields' | 'templates' | 'ai_builder'>('fields');

  // New Data Type Modal State
  const [newTypeModalOpen, setNewTypeModalOpen] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeSingular, setNewTypeSingular] = useState('');
  const [newTypeDescription, setNewTypeDescription] = useState('');
  const [newTypeIcon, setNewTypeIcon] = useState('FolderKanban');
  const [newTypeColor, setNewTypeColor] = useState('indigo');
  const [newTypeEnableComments, setNewTypeEnableComments] = useState(true);
  const [newTypeEnableRecordHistory, setNewTypeEnableRecordHistory] = useState(true);
  const [newTypeEnableFieldHistory, setNewTypeEnableFieldHistory] = useState(true);

  // New Field Modal State
  const [newFieldModalOpen, setNewFieldModalOpen] = useState(false);
  const [fieldName, setFieldName] = useState('');
  const [fieldType, setFieldType] = useState<FieldType>('text');
  const [fieldDescription, setFieldDescription] = useState('');
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldVisible, setFieldVisible] = useState(true);
  const [fieldOptionsStr, setFieldOptionsStr] = useState('Option 1, Option 2, Option 3');
  const [fieldRelTargetTypeId, setFieldRelTargetTypeId] = useState('projects');

  // New Template Modal State
  const [newTemplateModalOpen, setNewTemplateModalOpen] = useState(false);
  const [tmplName, setTmplName] = useState('');
  const [tmplDesc, setTmplDesc] = useState('');
  const [tmplIcon, setTmplIcon] = useState('FileText');
  const [tmplDefaultValues, setTmplDefaultValues] = useState<Record<string, any>>({});

  // AI Schema Generation Prompt
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<any | null>(null);

  const selectedDataType = dataTypes.find((t) => t.id === selectedTypeId) || dataTypes[0];
  const typeFields = customFields
    .filter((f) => f.dataTypeId === selectedTypeId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const typeTemplates = templates.filter((t) => t.dataTypeId === selectedTypeId);

  const handleCreateType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTypeName.trim()) return;
    try {
      const created = await onCreateDataType({
        name: newTypeName.trim(),
        singularName: newTypeSingular.trim() || newTypeName.trim(),
        description: newTypeDescription.trim(),
        icon: newTypeIcon,
        color: newTypeColor,
        enableComments: newTypeEnableComments,
        enableRecordHistory: newTypeEnableRecordHistory,
        enableFieldHistory: newTypeEnableFieldHistory,
      });
      setNewTypeModalOpen(false);
      setNewTypeName('');
      setNewTypeSingular('');
      setNewTypeEnableComments(true);
      setNewTypeEnableRecordHistory(true);
      setNewTypeEnableFieldHistory(true);
      setSelectedTypeId(created.id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldName.trim()) return;

    let optionsArray: any[] = [];
    if (fieldType === 'select' || fieldType === 'multiselect') {
      optionsArray = fieldOptionsStr.split(',').map((s) => ({
        value: s.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_'),
        label: s.trim(),
      })).filter((o) => o.label);
    }

    try {
      await onCreateField({
        dataTypeId: selectedTypeId,
        name: fieldName.trim(),
        type: fieldType,
        description: fieldDescription.trim(),
        isRequired: fieldRequired,
        isListVisible: fieldVisible,
        options: optionsArray,
        relationshipConfig: fieldType === 'relationship' ? { targetTypeId: fieldRelTargetTypeId, relationType: 'many-to-one' } : undefined,
      });
      setNewFieldModalOpen(false);
      setFieldName('');
      setFieldDescription('');
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tmplName.trim()) return;
    try {
      await onCreateTemplate({
        dataTypeId: selectedTypeId,
        name: tmplName.trim(),
        description: tmplDesc.trim(),
        icon: tmplIcon,
        defaultValues: tmplDefaultValues,
      });
      setNewTemplateModalOpen(false);
      setTmplName('');
      setTmplDesc('');
      setTmplDefaultValues({});
    } catch (err) {
      console.error(err);
    }
  };

  const handleRunAiSchema = async () => {
    if (!aiPrompt.trim()) return;
    setAiGenerating(true);
    try {
      const generated = await onGenerateAiSchema(aiPrompt.trim());
      setAiResult(generated);
    } catch (err) {
      console.error(err);
    } finally {
      setAiGenerating(false);
    }
  };

  const handleApplyAiSchema = async () => {
    if (!aiResult) return;
    try {
      // 1. Create Data Type
      const createdType = await onCreateDataType(aiResult.dataType);
      // 2. Create Fields
      for (const field of aiResult.fields) {
        await onCreateField({
          ...field,
          dataTypeId: createdType.id,
        });
      }
      // 3. Create Templates
      for (const tmpl of aiResult.templates) {
        let defVals = {};
        try {
          defVals = typeof tmpl.defaultValues === 'string' ? JSON.parse(tmpl.defaultValues) : (tmpl.defaultValues || {});
        } catch (_) {}
        await onCreateTemplate({
          dataTypeId: createdType.id,
          name: tmpl.name,
          description: tmpl.description,
          icon: tmpl.icon || 'FileText',
          defaultValues: defVals,
        });
      }
      setSelectedTypeId(createdType.id);
      setStudioTab('fields');
      setAiResult(null);
      setAiPrompt('');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="h-full flex bg-slate-50 overflow-hidden select-none">
      {/* Studio Left Nav: Data Types list */}
      <div className="w-64 bg-white border-r border-slate-200 flex flex-col h-full">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-indigo-600" />
            <h3 className="font-semibold text-xs text-slate-900 uppercase tracking-wider">
              Schema Entities
            </h3>
          </div>
          <button
            onClick={() => setNewTypeModalOpen(true)}
            className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded transition"
            title="Create Custom Data Type"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {dataTypes.map((dt) => {
            const isSelected = selectedTypeId === dt.id;
            const colorInfo = COLOR_VARIANTS[dt.color] || COLOR_VARIANTS.indigo;
            return (
              <button
                key={dt.id}
                onClick={() => {
                  setSelectedTypeId(dt.id);
                  if (studioTab === 'ai_builder') setStudioTab('fields');
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition ${
                  isSelected
                    ? 'bg-indigo-50 text-indigo-900 border border-indigo-200 shadow-2xs font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`p-1 rounded ${colorInfo.bg} ${colorInfo.text}`}>
                    {getDynamicIcon(dt.icon, 'w-3.5 h-3.5')}
                  </span>
                  <div className="text-left truncate">
                    <span className="block truncate">{dt.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono block">
                      {dt.id}
                    </span>
                  </div>
                </div>

                {dt.isSystem && (
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                    CORE
                  </span>
                )}
              </button>
            );
          })}

          {/* AI Schema Architect button */}
          <button
            onClick={() => setStudioTab('ai_builder')}
            className={`w-full mt-4 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-purple-200 transition ${
              studioTab === 'ai_builder'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>AI Schema Generator</span>
          </button>
        </div>
      </div>

      {/* Studio Right Panel: Fields, Templates & AI Generator */}
      <div className="flex-1 flex flex-col h-full bg-white overflow-hidden">
        {studioTab === 'ai_builder' ? (
          /* AI SCHEMA GENERATOR VIEW */
          <div className="flex-1 overflow-y-auto p-8 max-w-3xl mx-auto w-full space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                <span>Gemini 3.5 Flash Schema Architect</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Generate Custom Data Types & Relational Fields
              </h2>
              <p className="text-xs text-slate-600">
                Describe the entity or domain you want to track (e.g. Invoices, Bug Tickets, Real Estate Properties, Gym Workouts, Contacts). Gemini will architect the table schema, custom fields, data types, and pre-filled templates.
              </p>
            </div>

            {/* Prompt Input */}
            <div className="space-y-2">
              <textarea
                rows={4}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g. Create a Bug Tracker type with Severity (Critical, High, Medium, Low), Reproduction Steps (markdown), Environment, Assigned Developer, and a link to associated Tasks..."
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-purple-500 focus:outline-none"
              />

              <div className="flex items-center justify-between">
                <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                  <span className="font-medium">Suggestions:</span>
                  <button
                    type="button"
                    onClick={() => setAiPrompt('Podcast Episode Planner with Guest, Audio URL, Recording Date, Sponsor, and Episode Notes')}
                    className="text-purple-600 hover:underline"
                  >
                    Podcast Planner
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => setAiPrompt('Client Invoices with Amount, Payment Status, Due Date, Tax Rate, and Project Relationship')}
                    className="text-purple-600 hover:underline"
                  >
                    Client Invoices
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => setAiPrompt('Bug Reports with Severity, Error Stack Trace, Browser, and Linked Tasks')}
                    className="text-purple-600 hover:underline"
                  >
                    Bug Reports
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRunAiSchema}
                  disabled={aiGenerating || !aiPrompt.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition shadow-sm"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{aiGenerating ? 'Architecting Schema...' : 'Generate Schema'}</span>
                </button>
              </div>
            </div>

            {/* AI Generated Schema Preview */}
            {aiResult && (
              <div className="p-5 bg-slate-50 border border-purple-200 rounded-xl space-y-4 shadow-sm animate-in fade-in duration-300">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-purple-100 text-purple-700">
                      {getDynamicIcon(aiResult.dataType.icon, 'w-4 h-4')}
                    </span>
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{aiResult.dataType.name}</h4>
                      <p className="text-xs text-slate-500">{aiResult.dataType.description}</p>
                    </div>
                  </div>
                  <button
                    onClick={handleApplyAiSchema}
                    className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                  >
                    <Check className="w-4 h-4" />
                    <span>Install Into Workspace</span>
                  </button>
                </div>

                <div className="border-t border-slate-200 pt-3 space-y-2">
                  <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                    Generated Custom Fields ({aiResult.fields.length})
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {aiResult.fields.map((f: any) => (
                      <div key={f.id} className="p-2 bg-white border border-slate-200 rounded-lg text-xs">
                        <div className="flex items-center justify-between font-medium text-slate-800">
                          <span>{f.name}</span>
                          <span className="text-[10px] font-mono text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">
                            {f.type}
                          </span>
                        </div>
                        {f.description && <p className="text-[11px] text-slate-400 mt-0.5">{f.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3 space-y-2">
                  <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                    Prebuilt Templates ({aiResult.templates.length})
                  </span>
                  <div className="space-y-1.5">
                    {aiResult.templates.map((t: any, idx: number) => (
                      <div key={idx} className="p-2 bg-white border border-slate-200 rounded-lg text-xs flex items-center justify-between">
                        <div>
                          <span className="font-medium text-slate-800">{t.name}</span>
                          <p className="text-[11px] text-slate-500">{t.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* STANDARD SCHEMA & TEMPLATES VIEW */
          <>
            {/* Top Data Type Overview & Sub-Tabs */}
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span
                  className={`p-2 rounded-xl ${
                    COLOR_VARIANTS[selectedDataType?.color || 'indigo'].bg
                  } ${COLOR_VARIANTS[selectedDataType?.color || 'indigo'].text} border ${
                    COLOR_VARIANTS[selectedDataType?.color || 'indigo'].border
                  }`}
                >
                  {getDynamicIcon(selectedDataType?.icon || 'Folder', 'w-5 h-5')}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-slate-900 text-base">{selectedDataType?.name}</h2>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                      singular: {selectedDataType?.singularName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{selectedDataType?.description}</p>
                </div>
              </div>

              {/* Sub-tabs & Comments Toggle & Delete button */}
              <div className="flex items-center gap-3">
                {/* Enable Comments Toggle for current entity */}
                <button
                  type="button"
                  onClick={async () => {
                    const currentVal = selectedDataType?.enableComments !== false;
                    await onUpdateDataType(selectedDataType.id, { enableComments: !currentVal });
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    selectedDataType?.enableComments !== false
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                  }`}
                  title="Toggle comments on this data type"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Comments: {selectedDataType?.enableComments !== false ? 'ON' : 'OFF'}</span>
                </button>

                {/* Enable Record History (Snapshots / Revisions) Toggle */}
                <button
                  type="button"
                  onClick={async () => {
                    const currentVal = selectedDataType?.enableRecordHistory !== false;
                    await onUpdateDataType(selectedDataType.id, { enableRecordHistory: !currentVal });
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    selectedDataType?.enableRecordHistory !== false
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                      : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                  }`}
                  title="Toggle full snapshot revisions on this data type"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Revisions: {selectedDataType?.enableRecordHistory !== false ? 'ON' : 'OFF'}</span>
                </button>

                {/* Enable Per-Field History Toggle */}
                <button
                  type="button"
                  onClick={async () => {
                    const currentVal = selectedDataType?.enableFieldHistory !== false;
                    await onUpdateDataType(selectedDataType.id, { enableFieldHistory: !currentVal });
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    selectedDataType?.enableFieldHistory !== false
                      ? 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                      : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                  }`}
                  title="Toggle per-field change tracking audit log"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Field History: {selectedDataType?.enableFieldHistory !== false ? 'ON' : 'OFF'}</span>
                </button>

                <div className="flex items-center p-0.5 bg-slate-200 rounded-lg text-xs">
                  <button
                    onClick={() => setStudioTab('fields')}
                    className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                      studioTab === 'fields' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Custom Fields ({typeFields.length})
                  </button>
                  <button
                    onClick={() => setStudioTab('templates')}
                    className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                      studioTab === 'templates' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Templates ({typeTemplates.length})
                  </button>
                </div>

                {!selectedDataType?.isSystem && (
                  <button
                    onClick={async () => {
                      if (window.confirm(`Delete data type "${selectedDataType?.name}" and all its records?`)) {
                        await onDeleteDataType(selectedDataType.id);
                        setSelectedTypeId(dataTypes[0]?.id || 'projects');
                      }
                    }}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                    title="Delete custom data type"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-slate-300">
              {studioTab === 'fields' ? (
                /* CUSTOM FIELDS TAB */
                <div className="space-y-4 max-w-4xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-xs text-slate-800 uppercase tracking-wider">
                        Dynamic Custom Fields Schema
                      </h3>
                      <p className="text-xs text-slate-500">
                        Extend this data type with polymorphic custom fields and cross-object relationships.
                      </p>
                    </div>
                    <button
                      onClick={() => setNewFieldModalOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Custom Field</span>
                    </button>
                  </div>

                  {/* Field Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {typeFields.map((field) => (
                      <div
                        key={field.id}
                        className="p-3.5 bg-white border border-slate-200 hover:border-slate-300 rounded-xl space-y-2 shadow-2xs group"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">{field.name}</span>
                            {field.isRequired && <span className="text-rose-500 text-xs font-bold">*</span>}
                          </div>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
                            {field.type}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-500 font-mono">
                          ID: <span className="text-slate-700">{field.id}</span>
                        </p>

                        {field.type === 'relationship' && (
                          <div className="text-[11px] text-indigo-700 bg-indigo-50/70 px-2 py-1 rounded border border-indigo-100">
                            Target Entity: <span className="font-semibold">{field.relationshipConfig?.targetTypeId}</span> ({field.relationshipConfig?.relationType})
                          </div>
                        )}

                        {field.options && field.options.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {field.options.map((opt) => (
                              <span key={opt.value} className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                {opt.label}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                          <span>Visible in list: {field.isListVisible ? 'Yes' : 'No'}</span>
                          <button
                            onClick={() => onDeleteField(field.id)}
                            className="text-slate-400 hover:text-rose-600 transition p-1"
                            title="Delete custom field"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                /* TEMPLATES TAB */
                <div className="space-y-4 max-w-4xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-xs text-slate-800 uppercase tracking-wider">
                        Object Creation Templates
                      </h3>
                      <p className="text-xs text-slate-500">
                        Predefined blueprints with prefilled custom fields (e.g. Quick Note vs Meeting Minute with Due Date & Recurring Reminder).
                      </p>
                    </div>
                    <button
                      onClick={() => setNewTemplateModalOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Template</span>
                    </button>
                  </div>

                  {/* Template cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {typeTemplates.map((tmpl) => (
                      <div
                        key={tmpl.id}
                        className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
                              {getDynamicIcon(tmpl.icon || 'FileText', 'w-4 h-4')}
                            </span>
                            <div>
                              <h4 className="font-bold text-xs text-slate-900">{tmpl.name}</h4>
                              {tmpl.isDefault && (
                                <span className="text-[10px] text-amber-600 font-semibold">★ Default Template</span>
                              )}
                            </div>
                          </div>

                          <button
                            onClick={() => onDeleteTemplate(tmpl.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 transition"
                            title="Delete template"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="text-xs text-slate-600">{tmpl.description}</p>

                        {/* Prefilled Values Breakdown */}
                        <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/80 space-y-1">
                          <span className="text-[10px] font-semibold text-slate-500 uppercase">
                            Prefilled Defaults:
                          </span>
                          <div className="space-y-0.5">
                            {Object.entries(tmpl.defaultValues).map(([key, val]) => (
                              <div key={key} className="text-[11px] text-slate-700 flex items-start gap-1.5 truncate">
                                <span className="font-mono text-slate-400">{key}:</span>
                                <span className="font-medium truncate">{String(val)}</span>
                              </div>
                            ))}
                            {Object.keys(tmpl.defaultValues).length === 0 && (
                              <span className="text-[11px] text-slate-400 italic">No prefilled values</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* MODAL: CREATE DATA TYPE */}
      {newTypeModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">Create New Data Type</h3>
              <button onClick={() => setNewTypeModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateType} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Plural Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Contacts, Invoices, Bookmarks"
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Singular Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Contact, Invoice, Bookmark"
                  value={newTypeSingular}
                  onChange={(e) => setNewTypeSingular(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Purpose of this entity..."
                  value={newTypeDescription}
                  onChange={(e) => setNewTypeDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Icon</label>
                  <select
                    value={newTypeIcon}
                    onChange={(e) => setNewTypeIcon(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {AVAILABLE_ICONS.map((ic) => (
                      <option key={ic} value={ic}>
                        {ic}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Color Theme</label>
                  <select
                    value={newTypeColor}
                    onChange={(e) => setNewTypeColor(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg capitalize"
                  >
                    {Object.keys(COLOR_VARIANTS).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Enable Comments Checkbox */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-semibold text-slate-800 block text-xs">Enable Comments & Discussions</span>
                  <span className="text-[11px] text-slate-500 block">Allow users to post notes and activity comments on records.</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newTypeEnableComments}
                    onChange={(e) => setNewTypeEnableComments(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              {/* Enable Record History Checkbox */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-semibold text-slate-800 block text-xs">Enable Record Snapshot Revisions</span>
                  <span className="text-[11px] text-slate-500 block">Automatically take full snapshots (like WordPress revisions) to compare & restore.</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newTypeEnableRecordHistory}
                    onChange={(e) => setNewTypeEnableRecordHistory(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              {/* Enable Field History Checkbox */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-semibold text-slate-800 block text-xs">Enable Per-Field Change Tracking</span>
                  <span className="text-[11px] text-slate-500 block">Record who changed what field with old vs new value diffs.</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newTypeEnableFieldHistory}
                    onChange={(e) => setNewTypeEnableFieldHistory(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewTypeModalOpen(false)}
                  className="px-3 py-2 text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold"
                >
                  Create Data Type
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE CUSTOM FIELD */}
      {newFieldModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">Add Custom Field to {selectedDataType?.name}</h3>
              <button onClick={() => setNewFieldModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateField} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Field Label *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Due Date, Priority, Client Lead, Effort"
                  value={fieldName}
                  onChange={(e) => setFieldName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Field Type *</label>
                <select
                  value={fieldType}
                  onChange={(e) => setFieldType(e.target.value as FieldType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="text">Text (Single-line)</option>
                  <option value="markdown">Markdown (Rich notes & docs)</option>
                  <option value="number">Number</option>
                  <option value="currency">Currency ($)</option>
                  <option value="date">Date</option>
                  <option value="datetime">Date & Time</option>
                  <option value="boolean">Boolean (Checkbox/Toggle)</option>
                  <option value="select">Select (Single choice)</option>
                  <option value="multiselect">Multi-Select (Tags)</option>
                  <option value="relationship">Relationship (Link to another Data Type)</option>
                  <option value="url">URL Link</option>
                  <option value="email">Email Address</option>
                </select>
              </div>

              {(fieldType === 'select' || fieldType === 'multiselect') && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Options (Comma separated)</label>
                  <input
                    type="text"
                    value={fieldOptionsStr}
                    onChange={(e) => setFieldOptionsStr(e.target.value)}
                    placeholder="Planning, In Progress, Review, Done"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              {fieldType === 'relationship' && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Target Linked Data Type</label>
                  <select
                    value={fieldRelTargetTypeId}
                    onChange={(e) => setFieldRelTargetTypeId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {dataTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.id})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fieldRequired}
                    onChange={(e) => setFieldRequired(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>Required field</span>
                </label>

                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fieldVisible}
                    onChange={(e) => setFieldVisible(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>Show in table view</span>
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewFieldModalOpen(false)}
                  className="px-3 py-2 text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold"
                >
                  Add Custom Field
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE TEMPLATE */}
      {newTemplateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">New Template for {selectedDataType?.name}</h3>
              <button onClick={() => setNewTemplateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTemplate} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Template Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Quick Meeting Note, Critical Sprint Bug"
                  value={tmplName}
                  onChange={(e) => setTmplName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="What is this template tailored for?"
                  value={tmplDesc}
                  onChange={(e) => setTmplDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <span className="font-semibold text-slate-700 block">Prefilled Custom Field Values:</span>
                {typeFields.map((f) => (
                  <div key={f.id} className="space-y-1">
                    <label className="text-[11px] text-slate-600 font-medium">{f.name}</label>
                    <input
                      type="text"
                      placeholder={`Default value for ${f.name}...`}
                      value={tmplDefaultValues[f.id] || ''}
                      onChange={(e) =>
                        setTmplDefaultValues((prev) => ({
                          ...prev,
                          [f.id]: e.target.value,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewTemplateModalOpen(false)}
                  className="px-3 py-2 text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold"
                >
                  Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
