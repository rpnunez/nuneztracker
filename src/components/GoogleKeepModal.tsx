import React, { useState, useEffect } from 'react';
import {
  X,
  RefreshCw,
  DownloadCloud,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Upload,
  Layers,
  Settings,
  HelpCircle,
  ExternalLink,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  ListTodo,
  Sparkles,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  initAuth,
  googleSignIn,
  googleSignOut,
  getCurrentUser,
  getAccessToken,
} from '../lib/googleAuth';
import {
  GoogleKeepNote,
  GoogleKeepSyncOptions,
  DEFAULT_KEEP_OPTIONS,
  loadKeepOptions,
  saveKeepOptions,
  fetchGoogleKeepNotesFromApi,
  parseGoogleKeepJson,
  convertKeepNoteToRecord,
  getSyncedKeepIds,
  recordSyncedKeepId,
} from '../lib/googleKeepService';
import { DataType, DataRecord } from '../types';

interface GoogleKeepModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataTypes: DataType[];
  onCreateRecord: (record: Partial<DataRecord>) => Promise<DataRecord>;
  onBatchCreateRecords?: (records: Partial<DataRecord>[]) => Promise<void>;
  onRefreshData?: () => Promise<void>;
  showToast: (msg: string) => void;
}

export const GoogleKeepModal: React.FC<GoogleKeepModalProps> = ({
  isOpen,
  onClose,
  dataTypes,
  onCreateRecord,
  onRefreshData,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'sync' | 'import_files' | 'guide'>('sync');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Sync / Import Options (disabled by default)
  const [options, setOptions] = useState<GoogleKeepSyncOptions>(loadKeepOptions());
  const [isProcessing, setIsProcessing] = useState(false);
  const [previewNotes, setPreviewNotes] = useState<GoogleKeepNote[]>([]);
  const [selectedNoteIds, setSelectedNoteIds] = useState<Set<string>>(new Set());
  const [importStatusMessage, setImportStatusMessage] = useState<string | null>(null);

  // Takeout JSON text / file input
  const [jsonInput, setJsonInput] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Confirmation modal state for bulk import
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingImportNotes, setPendingImportNotes] = useState<GoogleKeepNote[]>([]);

  // Initialize auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setCurrentUser(user);
        if (token) setAccessToken(token);
      },
      () => {
        setCurrentUser(null);
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Update stored options when state changes
  const handleUpdateOptions = (newOptions: Partial<GoogleKeepSyncOptions>) => {
    const updated = { ...options, ...newOptions };
    setOptions(updated);
    saveKeepOptions(updated);
    showToast('Google Keep settings updated');
  };

  if (!isOpen) return null;

  // Google Sign-In action
  const handleSignIn = async () => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setCurrentUser(result.user);
        setAccessToken(result.accessToken);
        showToast(`Connected Google Account: ${result.user.email}`);
      }
    } catch (err: any) {
      console.error('Google Keep login error:', err);
      setAuthError(err.message || 'Failed to sign in with Google');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Google Sign-Out action
  const handleSignOut = async () => {
    try {
      await googleSignOut();
      setCurrentUser(null);
      setAccessToken(null);
      setPreviewNotes([]);
      showToast('Signed out from Google Account');
    } catch (err: any) {
      console.error(err);
    }
  };

  // Fetch notes from Google Keep REST API
  const handleFetchKeepApi = async () => {
    let token = accessToken;
    if (!token) {
      try {
        const signResult = await googleSignIn();
        if (signResult) {
          token = signResult.accessToken;
          setCurrentUser(signResult.user);
          setAccessToken(signResult.accessToken);
        }
      } catch (err: any) {
        setAuthError('Authentication required to access Google Keep API.');
        return;
      }
    }

    if (!token) return;

    setIsProcessing(true);
    setImportStatusMessage('Connecting to Google Keep API...');
    setAuthError(null);

    try {
      const res = await fetchGoogleKeepNotesFromApi(token);
      if (res.error) {
        setAuthError(res.error);
        if (res.isEnterpriseNotice) {
          setActiveTab('guide');
        }
      } else {
        setPreviewNotes(res.notes);
        setSelectedNoteIds(new Set(res.notes.map((n) => n.id)));
        showToast(`Retrieved ${res.notes.length} note(s) from Google Keep`);
      }
    } catch (err: any) {
      setAuthError(err.message || 'Failed to fetch notes from Google Keep API');
    } finally {
      setIsProcessing(false);
      setImportStatusMessage(null);
    }
  };

  // Handle Takeout JSON parsing
  const handleParseJsonInput = () => {
    setJsonError(null);
    if (!jsonInput.trim()) {
      setJsonError('Please paste valid Google Keep JSON or export data.');
      return;
    }

    try {
      const parsed = parseGoogleKeepJson(jsonInput);
      setPreviewNotes(parsed);
      setSelectedNoteIds(new Set(parsed.map((n) => n.id)));
      showToast(`Parsed ${parsed.length} Google Keep note(s)`);
      setActiveTab('sync');
    } catch (err: any) {
      setJsonError(err.message || 'Failed to parse JSON file.');
    }
  };

  // Handle file drop / upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setJsonInput(content);
      try {
        const parsed = parseGoogleKeepJson(content);
        setPreviewNotes(parsed);
        setSelectedNoteIds(new Set(parsed.map((n) => n.id)));
        showToast(`Loaded ${parsed.length} note(s) from "${file.name}"`);
        setActiveTab('sync');
      } catch (err: any) {
        setJsonError(`Invalid Google Keep file format in ${file.name}`);
      }
    };
    reader.readAsText(file);
  };

  // Trigger Import with User Confirmation Check
  const handleInitiateImport = (notesToImport: GoogleKeepNote[]) => {
    if (notesToImport.length === 0) {
      alert('Please select at least one note to import.');
      return;
    }
    setPendingImportNotes(notesToImport);
    setShowConfirmModal(true);
  };

  // Execute Confirmed Import
  const handleExecuteImport = async () => {
    setShowConfirmModal(false);
    setIsProcessing(true);
    setImportStatusMessage(`Importing ${pendingImportNotes.length} Google Keep note(s)...`);

    try {
      let importedCount = 0;
      let tasksCreated = 0;

      for (const keepNote of pendingImportNotes) {
        // 1. Create Note record
        const notePayload = convertKeepNoteToRecord(keepNote, options.targetDataTypeId);
        const createdNote = await onCreateRecord(notePayload);
        recordSyncedKeepId(keepNote.id, createdNote.id);
        importedCount++;

        // 2. If option enabled, convert checklist items to discrete Tasks
        if (options.autoConvertChecklistsToTasks && keepNote.listItems && keepNote.listItems.length > 0) {
          for (const item of keepNote.listItems) {
            await onCreateRecord({
              dataTypeId: 'tasks',
              title: item.text,
              fields: {
                task_status: item.checked ? 'done' : 'todo',
                task_priority: 'medium',
                task_note_rel: createdNote.id,
              },
            });
            tasksCreated++;
          }
        }
      }

      // Update last sync time
      const nowIso = new Date().toISOString();
      handleUpdateOptions({ lastSyncTime: nowIso });

      if (onRefreshData) {
        await onRefreshData();
      }

      showToast(
        `Successfully imported ${importedCount} note(s)${
          tasksCreated > 0 ? ` and ${tasksCreated} linked checklist tasks` : ''
        }!`
      );
      setPreviewNotes([]);
      setPendingImportNotes([]);
    } catch (err: any) {
      console.error('Import failed:', err);
      alert(`Error importing notes: ${err.message || 'Unknown error'}`);
    } finally {
      setIsProcessing(false);
      setImportStatusMessage(null);
    }
  };

  const toggleSelectNote = (id: string) => {
    const next = new Set(selectedNoteIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedNoteIds(next);
  };

  const toggleSelectAll = () => {
    if (selectedNoteIds.size === previewNotes.length) {
      setSelectedNoteIds(new Set());
    } else {
      setSelectedNoteIds(new Set(previewNotes.map((n) => n.id)));
    }
  };

  const notesToImport = previewNotes.filter((n) => selectedNoteIds.has(n.id));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-amber-500/10 via-amber-400/5 to-transparent border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Google Keep Icon */}
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
                <path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-1.3l-.85-.6C7.8 13.16 7 11.18 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 2.18-.8 4.16-2.15 5.1z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                Google Keep Notes Hub
                <span className="text-[10px] bg-amber-100 text-amber-800 font-semibold px-2 py-0.5 rounded-full border border-amber-200">
                  Workspace Integration
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Import and sync notes, checklists, and labels from Google Keep into NunezTracker
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 px-6 bg-slate-50 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('sync')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition ${
              activeTab === 'sync'
                ? 'border-amber-500 text-amber-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Options & Sync Engine</span>
          </button>
          <button
            onClick={() => setActiveTab('import_files')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition ${
              activeTab === 'import_files'
                ? 'border-amber-500 text-amber-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Takeout JSON</span>
          </button>
          <button
            onClick={() => setActiveTab('guide')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition ${
              activeTab === 'guide'
                ? 'border-amber-500 text-amber-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>API & Takeout Guide</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: SYNC & LIVE OPTIONS */}
          {activeTab === 'sync' && (
            <div className="space-y-6">
              {/* Account Connection Status Bar */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center shadow-xs">
                    {currentUser?.photoURL ? (
                      <img
                        src={currentUser.photoURL}
                        alt="Profile"
                        className="w-8 h-8 rounded-full"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      {currentUser ? currentUser.displayName || currentUser.email : 'Google Account Not Connected'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {currentUser ? currentUser.email : 'Connect to enable Google Keep API access'}
                    </p>
                  </div>
                </div>

                <div>
                  {currentUser ? (
                    <button
                      onClick={handleSignOut}
                      className="px-3 py-1.5 bg-white border border-slate-200 hover:border-red-300 text-red-600 rounded-lg text-xs font-medium transition"
                    >
                      Disconnect Account
                    </button>
                  ) : (
                    /* Official Google Sign-in styled button */
                    <button
                      onClick={handleSignIn}
                      disabled={isAuthenticating}
                      className="flex items-center gap-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition disabled:opacity-50"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 48 48">
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                      </svg>
                      <span>{isAuthenticating ? 'Connecting...' : 'Sign in with Google'}</span>
                    </button>
                  )}
                </div>
              </div>

              {authError && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Notice: </span>
                    <span>{authError}</span>
                    <p className="mt-1 text-[11px] text-amber-700">
                      Tip: If Google Keep Enterprise domain policies restrict direct REST API access on consumer accounts, you can use the <strong>Import Takeout JSON</strong> tab below to import your Keep notes in one click.
                    </p>
                  </div>
                </div>
              )}

              {/* REQUIRED OPTIONS (Disabled by Default per User Instruction) */}
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-xs">
                {/* 1. Import notes from Google Keep option */}
                <div className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition">
                  <div className="max-w-md">
                    <div className="flex items-center gap-2">
                      <DownloadCloud className="w-4 h-4 text-amber-600" />
                      <h3 className="text-xs font-semibold text-slate-800">
                        Import notes from Google Keep
                      </h3>
                      {!options.enableImport && (
                        <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono">
                          Disabled by default
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Enables manual or bulk import actions to pull existing notes from Keep into the workspace.
                    </p>
                  </div>

                  <button
                    onClick={() => handleUpdateOptions({ enableImport: !options.enableImport })}
                    className="text-2xl transition focus:outline-none"
                    title={options.enableImport ? 'Disable option' : 'Enable option'}
                  >
                    {options.enableImport ? (
                      <ToggleRight className="w-7 h-7 text-amber-600" />
                    ) : (
                      <ToggleLeft className="w-7 h-7 text-slate-300 hover:text-slate-400" />
                    )}
                  </button>
                </div>

                {/* 2. Sync notes from Google Keep option */}
                <div className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition">
                  <div className="max-w-md">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-indigo-600" />
                      <h3 className="text-xs font-semibold text-slate-800">
                        Sync notes from Google Keep
                      </h3>
                      {!options.enableSync && (
                        <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono">
                          Disabled by default
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Automatically keeps NunezTracker notes up-to-date with your latest Google Keep changes.
                    </p>
                  </div>

                  <button
                    onClick={() => handleUpdateOptions({ enableSync: !options.enableSync })}
                    className="text-2xl transition focus:outline-none"
                    title={options.enableSync ? 'Disable option' : 'Enable option'}
                  >
                    {options.enableSync ? (
                      <ToggleRight className="w-7 h-7 text-indigo-600" />
                    ) : (
                      <ToggleLeft className="w-7 h-7 text-slate-300 hover:text-slate-400" />
                    )}
                  </button>
                </div>

                {/* Additional Preferences */}
                <div className="p-4 bg-slate-50/50 space-y-3">
                  <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">
                    Import & Sync Preferences
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {/* Convert checklists to tasks */}
                    <label className="flex items-center gap-2.5 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer hover:border-slate-300">
                      <input
                        type="checkbox"
                        checked={options.autoConvertChecklistsToTasks}
                        onChange={(e) =>
                          handleUpdateOptions({ autoConvertChecklistsToTasks: e.target.checked })
                        }
                        className="rounded text-amber-600 focus:ring-amber-500"
                      />
                      <div>
                        <span className="font-medium text-slate-800 block text-xs">
                          Extract Checklists into Tasks
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          Creates linked Task records for checklist items
                        </span>
                      </div>
                    </label>

                    {/* Include archived */}
                    <label className="flex items-center gap-2.5 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer hover:border-slate-300">
                      <input
                        type="checkbox"
                        checked={options.includeArchived}
                        onChange={(e) =>
                          handleUpdateOptions({ includeArchived: e.target.checked })
                        }
                        className="rounded text-amber-600 focus:ring-amber-500"
                      />
                      <div>
                        <span className="font-medium text-slate-800 block text-xs">
                          Include Archived Notes
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          Import archived Google Keep cards as well
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleFetchKeepApi}
                    disabled={isProcessing || (!options.enableImport && !options.enableSync)}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold shadow-xs flex items-center gap-2 transition disabled:opacity-40"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                    <span>Fetch Google Keep Notes</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('import_files')}
                    className="px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-medium transition flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-500" />
                    <span>Import from Takeout File</span>
                  </button>
                </div>

                {options.lastSyncTime && (
                  <span className="text-[11px] text-slate-400 font-mono">
                    Last synced: {new Date(options.lastSyncTime).toLocaleTimeString()}
                  </span>
                )}
              </div>

              {/* Note Preview & Selective Import List */}
              {previewNotes.length > 0 && (
                <div className="mt-4 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        Notes Available for Import ({previewNotes.length})
                      </span>
                      <span className="text-[11px] text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full font-medium">
                        {selectedNoteIds.size} selected
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={toggleSelectAll}
                        className="text-[11px] text-slate-600 hover:text-slate-900 font-medium px-2 py-1 bg-white border border-slate-200 rounded-md"
                      >
                        {selectedNoteIds.size === previewNotes.length ? 'Deselect All' : 'Select All'}
                      </button>
                      <button
                        onClick={() => handleInitiateImport(notesToImport)}
                        disabled={selectedNoteIds.size === 0 || isProcessing}
                        className="text-xs bg-amber-500 hover:bg-amber-600 text-white font-semibold px-3 py-1 rounded-md shadow-xs transition disabled:opacity-40"
                      >
                        Import {selectedNoteIds.size} Selected
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto p-1">
                    {previewNotes.map((note) => {
                      const isSelected = selectedNoteIds.has(note.id);
                      return (
                        <div
                          key={note.id}
                          onClick={() => toggleSelectNote(note.id)}
                          className={`p-3 rounded-lg flex items-start gap-3 cursor-pointer transition ${
                            isSelected ? 'bg-amber-50/50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="mt-0.5 rounded text-amber-600 focus:ring-amber-500"
                          />
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-semibold text-slate-800 truncate">
                              {note.title}
                            </h4>
                            <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                              {note.textContent || '(Empty note content)'}
                            </p>
                            {note.listItems && (
                              <span className="inline-block mt-1 text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-200">
                                {note.listItems.length} checklist items
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: IMPORT TAKEOUT JSON / ARCHIVES */}
          {activeTab === 'import_files' && (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-xl text-xs text-slate-700 space-y-1">
                <p className="font-semibold text-amber-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  Google Takeout Direct Archive Import
                </p>
                <p className="text-[11px] leading-relaxed text-slate-600">
                  You can export your notes anytime from <strong>takeout.google.com</strong> (Select "Keep" &gt; Export as JSON). Drop the file here or paste its contents below to instantly import them into NunezTracker without needing domain delegation setup.
                </p>
              </div>

              {/* Drag and Drop Zone */}
              <div className="border-2 border-dashed border-slate-300 hover:border-amber-400 bg-slate-50/50 rounded-2xl p-6 text-center transition group">
                <Upload className="w-8 h-8 text-slate-400 group-hover:text-amber-500 mx-auto mb-2 transition" />
                <p className="text-xs font-semibold text-slate-800">
                  Drop your Google Keep JSON file here, or{' '}
                  <label className="text-amber-600 hover:text-amber-700 cursor-pointer font-bold underline">
                    browse files
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </p>
                <p className="text-[10px] text-slate-400 mt-1">
                  Supports Google Keep single note JSON files or full Takeout archives
                </p>
              </div>

              {/* Paste JSON */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Or paste Google Keep JSON payload:
                </label>
                <textarea
                  rows={5}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  placeholder='[ { "title": "Trip Ideas", "textContent": "Visit Tokyo, Kyoto...", "listContent": [...] } ]'
                  className="w-full p-3 font-mono text-xs bg-slate-900 text-slate-200 rounded-xl border border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {jsonError && (
                <p className="text-xs text-red-600 font-medium">{jsonError}</p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={handleParseJsonInput}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-xl shadow-xs transition"
                >
                  Parse & Preview Notes
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: API & TAKEOUT GUIDE */}
          {activeTab === 'guide' && (
            <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="font-bold text-slate-800 text-sm">
                  Google Keep Integration Architecture
                </h3>
                <p>
                  NunezTracker supports two robust ways to import and synchronize your Google Keep data:
                </p>

                <div className="space-y-2 pt-2">
                  <div className="p-3 bg-white rounded-lg border border-slate-200">
                    <h4 className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      1. Live Google Keep REST API
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Uses OAuth 2.0 with the <code>https://www.googleapis.com/auth/keep</code> and <code>keep.readonly</code> scopes. Google provisions direct REST API access for Enterprise and Workspace domains.
                    </p>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-slate-200">
                    <h4 className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      2. Instant Google Takeout Archive Import
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      For personal consumer accounts (@gmail.com), export your notes in 5 seconds via <a href="https://takeout.google.com" target="_blank" rel="noreferrer" className="text-amber-600 underline font-medium">takeout.google.com</a> and drag the JSON files directly into NunezTracker.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-700">Active Mode:</span>
            <span>
              {options.enableImport ? 'Import Enabled' : 'Import Disabled'} •{' '}
              {options.enableSync ? 'Sync Enabled' : 'Sync Disabled'}
            </span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-medium transition"
          >
            Done
          </button>
        </div>
      </div>

      {/* Mandatory User Confirmation Modal for Bulk Workspace Changes */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
              <DownloadCloud className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-sm font-bold text-slate-900">
                Confirm Google Keep Import
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                You are about to import <strong>{pendingImportNotes.length}</strong> note(s) from Google Keep into your NunezTracker workspace.
              </p>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
              <div className="flex justify-between">
                <span>Target Data Type:</span>
                <span className="font-semibold text-slate-800 uppercase font-mono">
                  {options.targetDataTypeId}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Extract Checklists to Tasks:</span>
                <span className="font-semibold text-slate-800">
                  {options.autoConvertChecklistsToTasks ? 'Yes' : 'No'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteImport}
                className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-xs transition"
              >
                Confirm Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
