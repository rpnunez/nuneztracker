import React, { useState, useEffect, useMemo } from 'react';
import {
  DataType,
  CustomField,
  ObjectTemplate,
  DataRecord,
  RecordRelationship,
  RecordRevision,
  ViewMode,
} from './types';
import { api } from './lib/api';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { TableView } from './components/views/TableView';
import { BoardView } from './components/views/BoardView';
import { ListView } from './components/views/ListView';
import { CalendarView } from './components/views/CalendarView';
import { GraphView } from './components/views/GraphView';
import { RecordDrawer } from './components/RecordDrawer';
import { ViewRecordModal } from './components/ViewRecordModal';
import { SchemaStudio } from './components/SchemaStudio';
import { PhpBackendModal } from './components/PhpBackendModal';
import { DeepPlannerModal } from './components/DeepPlannerModal';
import { FastAiModal } from './components/FastAiModal';
import { GoogleKeepModal } from './components/GoogleKeepModal';
import { GoogleWorkspaceModal } from './components/GoogleWorkspaceModal';
import { SettingsModal } from './components/SettingsModal';
import { workspaceSearchIndex } from './lib/searchIndexer';
import { Sparkles, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';

export default function App() {
  // Core Engine Data State
  const [dataTypes, setDataTypes] = useState<DataType[]>([]);
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [templates, setTemplates] = useState<ObjectTemplate[]>([]);
  const [records, setRecords] = useState<DataRecord[]>([]);
  const [relationships, setRelationships] = useState<RecordRelationship[]>([]);

  // Navigation & View State
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [currentViewTab, setCurrentViewTab] = useState<string>('records');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals & Drawers
  const [recordDrawerOpen, setRecordDrawerOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DataRecord | null>(null);
  const [drawerInitialTypeId, setDrawerInitialTypeId] = useState<string>('tasks');
  const [drawerInitialTemplateId, setDrawerInitialTemplateId] = useState<string | null>(null);

  // View Record Modal State (Read-only expanded inspector with history & comments)
  const [viewRecordModalOpen, setViewRecordModalOpen] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<DataRecord | null>(null);

  const [phpModalOpen, setPhpModalOpen] = useState(false);
  const [deepPlanModalOpen, setDeepPlanModalOpen] = useState(false);
  const [fastAiModalOpen, setFastAiModalOpen] = useState(false);
  const [keepModalOpen, setKeepModalOpen] = useState(false);
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Status & Notifications
  const [isLoading, setIsLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Load initial workspace data
  const loadWorkspaceData = async () => {
    try {
      setIsLoading(true);
      const [typesRes, fieldsRes, tmplsRes, recsRes, relsRes] = await Promise.all([
        api.getDataTypes(),
        api.getCustomFields(),
        api.getTemplates(),
        api.getRecords(),
        api.getRelationships(),
      ]);

      setDataTypes(typesRes);
      setCustomFields(fieldsRes);
      setTemplates(tmplsRes);
      setRecords(recsRes);
      setRelationships(relsRes);
    } catch (err) {
      console.error('Error loading workspace data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, []);

  // Update dedicated search index service whenever workspace data changes
  useEffect(() => {
    workspaceSearchIndex.updateIndex(records, dataTypes, customFields, templates);
  }, [records, dataTypes, customFields, templates]);

  // Compute record counts per data type
  const recordCountsByType = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach((r) => {
      counts[r.dataTypeId] = (counts[r.dataTypeId] || 0) + 1;
    });
    return counts;
  }, [records]);

  // Current active Data Type entity (or null if "All Workspace Objects")
  const currentDataType = useMemo(() => {
    return dataTypes.find((t) => t.id === selectedTypeId) || null;
  }, [dataTypes, selectedTypeId]);

  // Filtered records using dedicated high-speed fuzzy search index service
  const filteredRecords = useMemo(() => {
    return workspaceSearchIndex.searchRecordsFuzzy(records, searchQuery, selectedTypeId);
  }, [records, selectedTypeId, searchQuery]);

  // Handler: Open Drawer for New Record
  const handleOpenNewRecord = (dataTypeId: string, templateId?: string) => {
    setEditingRecord(null);
    setDrawerInitialTypeId(dataTypeId);
    setDrawerInitialTemplateId(templateId || null);
    setRecordDrawerOpen(true);
  };

  // Handler: Open View Modal for Record (Clean read-only overview, relationships, history, and comments)
  const handleOpenViewRecord = (record: DataRecord) => {
    // Find latest version from records in memory
    const fresh = records.find((r) => r.id === record.id) || record;
    setViewingRecord(fresh);
    setViewRecordModalOpen(true);
  };

  // Handler: Open Drawer for Editing Existing Record
  const handleOpenEditRecord = (record: DataRecord) => {
    setEditingRecord(record);
    setDrawerInitialTypeId(record.dataTypeId);
    setDrawerInitialTemplateId(record.templateId || null);
    setRecordDrawerOpen(true);
  };

  // Handler: Add comment to record
  const handleAddComment = async (recordId: string, comment: { authorName: string; content: string }) => {
    try {
      const target = records.find((r) => r.id === recordId);
      if (!target) return;
      const newComment = {
        id: `cmt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        recordId,
        authorName: comment.authorName || 'Workspace Member',
        content: comment.content,
        createdAt: new Date().toISOString(),
      };
      const updatedComments = [...(target.comments || []), newComment];
      const updated = await api.updateRecord(recordId, { comments: updatedComments } as any);
      setRecords((prev) => prev.map((r) => (r.id === recordId ? updated : r)));
      if (viewingRecord && viewingRecord.id === recordId) {
        setViewingRecord(updated);
      }
      showToast('Comment posted');
    } catch (err) {
      console.error('Failed to post comment:', err);
    }
  };

  // Handler: Delete comment from record
  const handleDeleteComment = async (recordId: string, commentId: string) => {
    try {
      const target = records.find((r) => r.id === recordId);
      if (!target) return;
      const updatedComments = (target.comments || []).filter((c) => c.id !== commentId);
      const updated = await api.updateRecord(recordId, { comments: updatedComments } as any);
      setRecords((prev) => prev.map((r) => (r.id === recordId ? updated : r)));
      if (viewingRecord && viewingRecord.id === recordId) {
        setViewingRecord(updated);
      }
      showToast('Comment deleted');
    } catch (err) {
      console.error('Failed to delete comment:', err);
    }
  };

  // Handler: Restore a snapshot revision
  const handleRestoreRevision = async (recordId: string, revision: RecordRevision) => {
    try {
      const target = records.find((r) => r.id === recordId);
      if (!target) return;
      const updated = await api.updateRecord(recordId, {
        title: revision.title,
        fields: revision.fields,
        _author: 'Admin User',
        _reason: `Restored snapshot to Revision #${revision.revisionNumber}`,
      } as any);
      setRecords((prev) => prev.map((r) => (r.id === recordId ? updated : r)));
      if (viewingRecord && viewingRecord.id === recordId) {
        setViewingRecord(updated);
      }
      showToast(`Restored record to Revision #${revision.revisionNumber}`);
    } catch (err) {
      console.error('Failed to restore revision:', err);
    }
  };

  // Handler: Open related record from inside View modal
  const handleOpenLinkedRecord = (linkedRecordId: string) => {
    const target = records.find((r) => r.id === linkedRecordId);
    if (target) {
      setViewingRecord(target);
      setViewRecordModalOpen(true);
    }
  };

  // Handler: Save (Create/Update) Record
  const handleSaveRecord = async (recordData: Partial<DataRecord>): Promise<DataRecord> => {
    try {
      let result: DataRecord;
      if (recordData.id) {
        // Update
        result = await api.updateRecord(recordData.id, recordData);
        setRecords((prev) => prev.map((r) => (r.id === result.id ? result : r)));
        showToast(`Saved "${result.title}"`);
      } else {
        // Create
        result = await api.createRecord(recordData);
        setRecords((prev) => [result, ...prev]);
        showToast(`Created new ${result.title}`);
      }

      // Reload relationships to catch any updated foreign key relations
      const updatedRels = await api.getRelationships();
      setRelationships(updatedRels);
      return result;
    } catch (err) {
      console.error('Failed to save record:', err);
      throw err;
    }
  };

  // Handler: Delete Record
  const handleDeleteRecord = async (recordId: string) => {
    try {
      await api.deleteRecord(recordId);
      setRecords((prev) => prev.filter((r) => r.id !== recordId));
      setRelationships((prev) =>
        prev.filter((r) => r.sourceRecordId !== recordId && r.targetRecordId !== recordId)
      );
      showToast('Record deleted');
    } catch (err) {
      console.error('Failed to delete record:', err);
    }
  };

  // Handler: Quick Update a specific field (e.g. status in Board or Table view)
  const handleUpdateRecordField = async (recordId: string, fieldId: string, value: any) => {
    const existing = records.find((r) => r.id === recordId);
    if (!existing) return;

    const nextFields = { ...existing.fields, [fieldId]: value };
    try {
      const updated = await api.updateRecord(recordId, { fields: nextFields });
      setRecords((prev) => prev.map((r) => (r.id === recordId ? updated : r)));
    } catch (err) {
      console.error(err);
    }
  };

  // Handler: Gemini AI Decompose Note into Actionable Tasks
  const handleDecomposeNote = async (note: DataRecord) => {
    try {
      showToast('Decomposing note with Gemini 3.5 Flash...');
      const res = await api.decomposeNote(note.id, note.fields.note_content || note.title);

      if (res.tasks && res.tasks.length > 0) {
        // Instantiate the extracted tasks
        const linkedProject = note.fields.note_project_rel || undefined;
        for (const t of res.tasks) {
          const createdTask = await api.createRecord({
            dataTypeId: 'tasks',
            title: t.title,
            fields: {
              task_priority: t.priority || 'medium',
              task_status: 'todo',
              task_due_date: t.dueDate || '',
              task_project_rel: linkedProject,
            },
          });
          setRecords((prev) => [createdTask, ...prev]);
        }
        showToast(`Extracted ${res.tasks.length} actionable tasks linked to project!`);
        // Refresh relations
        const relsRes = await api.getRelationships();
        setRelationships(relsRes);
      }
    } catch (err) {
      console.error('Failed to decompose note:', err);
      alert('Failed to decompose note with Gemini.');
    }
  };

  // Handler: Gemini 3.1 Pro Deep Plan instantiation
  const handleApplyDeepPlan = async (plan: any) => {
    try {
      // 1. Create the Project
      const projectRecord = await api.createRecord({
        dataTypeId: 'projects',
        title: plan.project.title,
        fields: {
          proj_status: 'planning',
          proj_priority: 'high',
          proj_category: 'engineering',
          proj_description: plan.project.description || '',
          proj_target_date: '2026-09-30',
        },
      });

      // 2. Create the Tasks
      for (const t of plan.tasks || []) {
        await api.createRecord({
          dataTypeId: 'tasks',
          title: t.title,
          fields: {
            task_status: 'todo',
            task_priority: t.priority || 'medium',
            task_due_date: t.dueDate || '2026-09-15',
            task_project_rel: projectRecord.id,
          },
        });
      }

      // 3. Create the Notes & Architecture docs
      for (const n of plan.notes || []) {
        await api.createRecord({
          dataTypeId: 'notes',
          title: n.title,
          fields: {
            note_content: n.content,
            note_category: 'architecture',
            note_project_rel: projectRecord.id,
          },
        });
      }

      // 4. Create Calendar events if any
      for (const ev of plan.events || []) {
        await api.createRecord({
          dataTypeId: 'events',
          title: ev.title,
          fields: {
            event_date: ev.date || '2026-09-20T10:00',
            event_location: 'Virtual Sync Room',
            event_project_rel: projectRecord.id,
          },
        });
      }

      await loadWorkspaceData();
      showToast(`Instantiated "${projectRecord.title}" with linked tasks and notes!`);
      setSelectedTypeId('projects');
      setCurrentViewTab('records');
    } catch (err) {
      console.error('Failed to instantiate plan:', err);
    }
  };

  // Handler: AI Schema Generation
  const handleGenerateAiSchema = async (description: string) => {
    return await api.generateSchema(description);
  };

  // Custom Field CRUD handlers
  const handleCreateDataType = async (data: Partial<DataType>) => {
    const created = await api.createDataType(data);
    setDataTypes((prev) => [...prev, created]);
    showToast(`Created data type: ${created.name}`);
    return created;
  };

  const handleUpdateDataType = async (id: string, data: Partial<DataType>) => {
    const updated = await api.updateDataType(id, data);
    setDataTypes((prev) => prev.map((t) => (t.id === id ? updated : t)));
    return updated;
  };

  const handleDeleteDataType = async (id: string) => {
    await api.deleteDataType(id);
    setDataTypes((prev) => prev.filter((t) => t.id !== id));
    setRecords((prev) => prev.filter((r) => r.dataTypeId !== id));
    showToast('Data type deleted');
  };

  const handleCreateField = async (data: Partial<CustomField>) => {
    const created = await api.createCustomField(data);
    setCustomFields((prev) => [...prev, created]);
    showToast(`Added field: ${created.name}`);
    return created;
  };

  const handleUpdateField = async (id: string, data: Partial<CustomField>) => {
    const updated = await api.updateCustomField(id, data);
    setCustomFields((prev) => prev.map((f) => (f.id === id ? updated : f)));
    return updated;
  };

  const handleDeleteField = async (id: string) => {
    await api.deleteCustomField(id);
    setCustomFields((prev) => prev.filter((f) => f.id !== id));
    showToast('Custom field removed');
  };

  const handleCreateTemplate = async (data: Partial<ObjectTemplate>) => {
    const created = await api.createTemplate(data);
    setTemplates((prev) => [...prev, created]);
    showToast(`Created template: ${created.name}`);
    return created;
  };

  const handleDeleteTemplate = async (id: string) => {
    await api.deleteTemplate(id);
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    showToast('Template removed');
  };

  const handleResetDatabase = async () => {
    if (window.confirm('Reset workspace database to initial seed state?')) {
      await api.resetDatabase();
      await loadWorkspaceData();
      showToast('Workspace reset to defaults.');
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100 font-sans antialiased text-slate-900">
      {/* 1. Left Sidebar Navigation */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        dataTypes={dataTypes}
        selectedTypeId={selectedTypeId}
        currentViewTab={currentViewTab}
        recordCountsByType={recordCountsByType}
        templates={templates}
        onSelectType={(typeId) => {
          setSelectedTypeId(typeId);
          setCurrentViewTab('records');
        }}
        onSelectTab={(tab) => {
          setCurrentViewTab(tab);
          if (tab === 'graph') {
            setViewMode('graph');
          }
        }}
        onOpenNewRecord={(dataTypeId, templateId) => handleOpenNewRecord(dataTypeId, templateId)}
        onOpenSchemaStudio={() => setCurrentViewTab('schema')}
        onOpenDeepPlan={() => setDeepPlanModalOpen(true)}
        onOpenPhpExport={() => setPhpModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
      />

      {/* 2. Main Center Workspace */}
      <main className="flex-1 flex flex-col h-full min-w-0 overflow-hidden bg-white">
        {/* Top Header */}
        <Header
          currentDataType={currentDataType}
          dataTypes={dataTypes}
          templates={templates}
          records={records}
          customFields={customFields}
          viewMode={viewMode}
          searchQuery={searchQuery}
          onSetSearchQuery={setSearchQuery}
          onSetViewMode={setViewMode}
          onOpenNewRecord={(dataTypeId, templateId) => handleOpenNewRecord(dataTypeId, templateId)}
          onOpenRecord={handleOpenViewRecord}
          onSelectType={(typeId) => {
            setSelectedTypeId(typeId);
            setCurrentViewTab('records');
          }}
          onOpenSchemaStudio={() => setCurrentViewTab('schema')}
          onOpenFastAi={() => setFastAiModalOpen(true)}
          onOpenDeepPlan={() => setDeepPlanModalOpen(true)}
          onResetDatabase={handleResetDatabase}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onOpenSettings={() => setSettingsModalOpen(true)}
        />

        {/* View Content Area */}
        <div className="flex-1 overflow-hidden relative">
          {isLoading ? (
            <div className="h-full flex items-center justify-center space-y-2 flex-col text-slate-400">
              <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
              <p className="text-xs font-medium">Loading workspace schema & records...</p>
            </div>
          ) : currentViewTab === 'schema' ? (
            <SchemaStudio
              dataTypes={dataTypes}
              customFields={customFields}
              templates={templates}
              onCreateDataType={handleCreateDataType}
              onUpdateDataType={handleUpdateDataType}
              onDeleteDataType={handleDeleteDataType}
              onCreateField={handleCreateField}
              onUpdateField={handleUpdateField}
              onDeleteField={handleDeleteField}
              onCreateTemplate={handleCreateTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              onGenerateAiSchema={handleGenerateAiSchema}
            />
          ) : viewMode === 'graph' || currentViewTab === 'graph' ? (
            <GraphView
              records={records}
              dataTypes={dataTypes}
              relationships={relationships}
              onOpenRecord={handleOpenViewRecord}
            />
          ) : viewMode === 'board' ? (
            <BoardView
              records={filteredRecords}
              dataTypes={dataTypes}
              customFields={customFields}
              templates={templates}
              allRecords={records}
              relationships={relationships}
              currentDataType={currentDataType}
              onOpenRecord={handleOpenViewRecord}
              onQuickCreateRecord={(prefilled) => {
                const targetType = selectedTypeId || 'tasks';
                handleOpenNewRecord(targetType);
              }}
              onUpdateRecordField={handleUpdateRecordField}
            />
          ) : viewMode === 'list' ? (
            <ListView
              records={filteredRecords}
              dataTypes={dataTypes}
              customFields={customFields}
              templates={templates}
              allRecords={records}
              relationships={relationships}
              currentDataType={currentDataType}
              onOpenRecord={handleOpenViewRecord}
              onQuickCreateRecord={() => {
                const targetType = selectedTypeId || 'tasks';
                handleOpenNewRecord(targetType);
              }}
              onUpdateRecordField={handleUpdateRecordField}
            />
          ) : viewMode === 'calendar' ? (
            <CalendarView
              records={filteredRecords}
              dataTypes={dataTypes}
              customFields={customFields}
              templates={templates}
              allRecords={records}
              relationships={relationships}
              currentDataType={currentDataType}
              onOpenRecord={handleOpenViewRecord}
              onQuickCreateRecord={(prefilled) => {
                const targetType = selectedTypeId || 'tasks';
                handleOpenNewRecord(targetType);
              }}
            />
          ) : (
            /* Default: Table View */
            <TableView
              records={filteredRecords}
              dataTypes={dataTypes}
              customFields={customFields}
              templates={templates}
              allRecords={records}
              relationships={relationships}
              currentDataType={currentDataType}
              onOpenRecord={handleOpenViewRecord}
              onQuickCreateRecord={() => {
                const targetType = selectedTypeId || 'tasks';
                handleOpenNewRecord(targetType);
              }}
              onUpdateRecordField={handleUpdateRecordField}
            />
          )}
        </div>
      </main>

      {/* 3. View Record Modal (Full Read-Only Inspector with Revisions & Comments) */}
      <ViewRecordModal
        isOpen={viewRecordModalOpen}
        onClose={() => setViewRecordModalOpen(false)}
        record={viewingRecord}
        dataTypes={dataTypes}
        customFields={customFields}
        templates={templates}
        allRecords={records}
        relationships={relationships}
        onEditRecord={(record) => {
          setViewRecordModalOpen(false);
          handleOpenEditRecord(record);
        }}
        onDeleteRecord={async (recordId) => {
          setViewRecordModalOpen(false);
          await handleDeleteRecord(recordId);
        }}
        onAddComment={handleAddComment}
        onDeleteComment={handleDeleteComment}
        onRestoreRevision={handleRestoreRevision}
        onOpenLinkedRecord={handleOpenLinkedRecord}
        onDecomposeNoteIntoTasks={handleDecomposeNote}
      />

      {/* 4. Record Drawer (Inspector & Dynamic Form Builder) */}
      <RecordDrawer
        isOpen={recordDrawerOpen}
        onClose={() => setRecordDrawerOpen(false)}
        record={editingRecord}
        initialDataTypeId={drawerInitialTypeId}
        initialTemplateId={drawerInitialTemplateId}
        dataTypes={dataTypes}
        customFields={customFields}
        templates={templates}
        allRecords={records}
        relationships={relationships}
        onSave={handleSaveRecord}
        onDelete={handleDeleteRecord}
        onNavigateToRecord={(recId) => {
          const target = records.find((r) => r.id === recId);
          if (target) {
            handleOpenEditRecord(target);
          }
        }}
        onDecomposeNoteIntoTasks={handleDecomposeNote}
      />

      {/* 4. PHP Self-Hosting & VPS Modal */}
      <PhpBackendModal
        isOpen={phpModalOpen}
        onClose={() => setPhpModalOpen(false)}
      />

      {/* 5. Gemini 3.1 Pro Deep Planner Modal */}
      <DeepPlannerModal
        isOpen={deepPlanModalOpen}
        onClose={() => setDeepPlanModalOpen(false)}
        dataTypes={dataTypes}
        onApplyPlan={handleApplyDeepPlan}
      />

      {/* 6. Gemini Flash Lite Fast AI Modal */}
      <FastAiModal
        isOpen={fastAiModalOpen}
        onClose={() => setFastAiModalOpen(false)}
        dataTypes={dataTypes}
        onCreateRecord={handleSaveRecord}
      />

      {/* 7. Google Keep Notes Sync & Import Modal */}
      <GoogleKeepModal
        isOpen={keepModalOpen}
        onClose={() => setKeepModalOpen(false)}
        dataTypes={dataTypes}
        onCreateRecord={handleSaveRecord}
        onRefreshData={loadWorkspaceData}
        showToast={showToast}
      />

      {/* 8. Google Workspace Hub Modal (Docs, Calendar, Gmail) */}
      <GoogleWorkspaceModal
        isOpen={workspaceModalOpen}
        onClose={() => setWorkspaceModalOpen(false)}
        records={records}
        dataTypes={dataTypes}
        customFields={customFields}
        showToast={showToast}
      />

      {/* 9. Workspace Settings & Integrations Modal */}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        dataTypes={dataTypes}
        customFields={customFields}
        templates={templates}
        records={records}
        relationships={relationships}
        onResetDatabase={handleResetDatabase}
        onOpenWorkspaceModal={(tab) => {
          setWorkspaceModalOpen(true);
        }}
        onOpenKeepModal={() => {
          setKeepModalOpen(true);
        }}
        onOpenSchemaStudio={() => {
          setCurrentViewTab('schema');
        }}
        onOpenPhpExport={() => {
          setPhpModalOpen(true);
        }}
        showToast={showToast}
      />

      {/* 10. Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-medium border border-slate-700 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
