import React, { useState, useEffect } from 'react';
import {
  X,
  Sliders,
  Database,
  Server,
  Cloud,
  FileText,
  Calendar,
  Mail,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Shield,
  Download,
  FolderPlus,
  LogIn,
  LogOut,
  SlidersHorizontal,
  ChevronRight,
  Info,
} from 'lucide-react';
import {
  auth,
  initAuth,
  googleSignIn,
  googleSignOut,
  getCurrentUser,
  getAccessToken,
} from '../lib/googleAuth';
import { User } from 'firebase/auth';
import { DataType, CustomField, ObjectTemplate, DataRecord, RecordRelationship } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
  records: DataRecord[];
  relationships: RecordRelationship[];
  onResetDatabase: () => Promise<void>;
  onOpenWorkspaceModal: (initialTab?: 'docs' | 'calendar' | 'gmail') => void;
  onOpenKeepModal: () => void;
  onOpenSchemaStudio: () => void;
  onOpenPhpExport: () => void;
  showToast: (msg: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  dataTypes,
  customFields,
  templates,
  records,
  relationships,
  onResetDatabase,
  onOpenWorkspaceModal,
  onOpenKeepModal,
  onOpenSchemaStudio,
  onOpenPhpExport,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'integrations' | 'data' | 'architecture'>('integrations');
  const [user, setUser] = useState<User | null>(getCurrentUser());
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // Sync auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser) => setUser(authedUser),
      () => setUser(null)
    );
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    try {
      const res = await googleSignIn();
      if (res?.user) {
        setUser(res.user);
        showToast(`Connected as ${res.user.email}`);
      }
    } catch (err: any) {
      console.error('Google login error:', err);
      showToast(err.message || 'Failed to sign in with Google');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await googleSignOut();
      setUser(null);
      showToast('Disconnected from Google');
    } catch (err: any) {
      console.error('Google sign out error:', err);
    }
  };

  const handleExportJson = () => {
    const backupData = {
      exportedAt: new Date().toISOString(),
      workspaceVersion: '2.0',
      dataTypes,
      customFields,
      templates,
      records,
      relationships,
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nuneztracker_workspace_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Workspace backup exported successfully');
  };

  const handleConfirmReset = async () => {
    setIsResetting(true);
    try {
      await onResetDatabase();
      setResetConfirmOpen(false);
      showToast('Workspace reset to default seed data');
    } catch (err) {
      console.error(err);
      showToast('Failed to reset workspace');
    } finally {
      setIsResetting(false);
    }
  };

  // Count total comments across all records
  const totalComments = records.reduce((acc, r) => acc + (r.comments?.length || 0), 0);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden select-none flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-slate-900 text-white shadow-xs">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Workspace Settings & Integrations</h2>
              <p className="text-xs text-slate-500">
                Manage cloud accounts, Google Workspace services, data schemas, and hosting.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-100/70 px-6 gap-2">
          <button
            onClick={() => setActiveTab('integrations')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-semibold border-b-2 transition cursor-pointer ${
              activeTab === 'integrations'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-2xs rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Cloud className="w-4 h-4 text-indigo-600" />
            <span>Integrations (Google & Cloud)</span>
          </button>

          <button
            onClick={() => setActiveTab('data')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-semibold border-b-2 transition cursor-pointer ${
              activeTab === 'data'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-2xs rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Database className="w-4 h-4 text-emerald-600" />
            <span>Data & Storage</span>
          </button>

          <button
            onClick={() => setActiveTab('architecture')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-semibold border-b-2 transition cursor-pointer ${
              activeTab === 'architecture'
                ? 'border-indigo-600 text-indigo-700 bg-white shadow-2xs rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Server className="w-4 h-4 text-amber-600" />
            <span>Self-Hosting & VPS</span>
          </button>
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-slate-300">
          {/* ========================================================================= */}
          {/* TAB 1: INTEGRATIONS */}
          {/* ========================================================================= */}
          {activeTab === 'integrations' && (
            <div className="space-y-6">
              {/* Account Connection Status Banner */}
              <div className="p-4 bg-slate-900 text-white rounded-xl shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full border-2 border-indigo-400 object-cover shadow-sm"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-indigo-600/60 border border-indigo-400 flex items-center justify-center font-bold text-sm text-white">
                      {user?.displayName?.[0] || user?.email?.[0] || 'G'}
                    </div>
                  )}

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">
                        {user ? user.displayName || user.email : 'Google Account Not Connected'}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold ${
                          user
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}
                      >
                        {user ? 'CONNECTED' : 'DISCONNECTED'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      {user
                        ? user.email
                        : 'Sign in to sync your Google Docs, Google Calendar events, and Gmail dispatch.'}
                    </p>
                  </div>
                </div>

                <div>
                  {user ? (
                    <button
                      onClick={handleSignOut}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Disconnect</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleSignIn}
                      disabled={isSigningIn}
                      className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      {isSigningIn ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <LogIn className="w-4 h-4" />
                      )}
                      <span>Sign in with Google</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Google Services Grid */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Configured Google Workspace Connections
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Google Docs */}
                  <div className="p-4 bg-white border border-slate-200 hover:border-blue-300 rounded-xl space-y-3 transition shadow-2xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-xs">Google Docs Sync</h4>
                          <span className="text-[10px] text-slate-400">Reports & Summaries</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                        v1 API
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed">
                      Auto-generate polished executive reports, project roadmaps, and meeting agendas directly into your Google Drive as live Google Docs.
                    </p>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-medium">Docs Generator</span>
                      <button
                        onClick={() => {
                          onClose();
                          onOpenWorkspaceModal('docs');
                        }}
                        className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 transition cursor-pointer"
                      >
                        <span>Configure & Generate</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Google Calendar */}
                  <div className="p-4 bg-white border border-slate-200 hover:border-blue-300 rounded-xl space-y-3 transition shadow-2xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-xs">Google Calendar Sync</h4>
                          <span className="text-[10px] text-slate-400">Deadlines & Tasks</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                        Events API
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed">
                      Sync task due dates, milestone sprints, and scheduled team syncs directly to your primary Google Calendar.
                    </p>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-medium">Calendar Events</span>
                      <button
                        onClick={() => {
                          onClose();
                          onOpenWorkspaceModal('calendar');
                        }}
                        className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 transition cursor-pointer"
                      >
                        <span>Manage Sync</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Gmail Dispatch */}
                  <div className="p-4 bg-white border border-slate-200 hover:border-red-300 rounded-xl space-y-3 transition shadow-2xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-red-50 text-red-600 border border-red-200">
                          <Mail className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-xs">Gmail Dispatcher</h4>
                          <span className="text-[10px] text-slate-400">Milestone Emails</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-50 text-red-700 font-semibold">
                        Send API
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed">
                      Dispatch formatted project milestone emails, client deliverables, and task reminders directly using your authenticated Gmail.
                    </p>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-medium">Email Dispatcher</span>
                      <button
                        onClick={() => {
                          onClose();
                          onOpenWorkspaceModal('gmail');
                        }}
                        className="flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-800 transition cursor-pointer"
                      >
                        <span>Open Gmail Dispatch</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Google Keep Sync */}
                  <div className="p-4 bg-white border border-slate-200 hover:border-amber-300 rounded-xl space-y-3 transition shadow-2xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-amber-50 text-amber-600 border border-amber-200">
                          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                            <path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-1.3l-.85-.6C7.8 13.16 7 11.18 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 2.18-.8 4.16-2.15 5.1z" />
                          </svg>
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-xs">Google Keep Notes</h4>
                          <span className="text-[10px] text-slate-400">Takeout JSON & Sync</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold">
                        Keep Sync
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed">
                      Import Google Keep note archives, checkboxes, pinned notes, and labels directly into your Workspace Notes and Tasks.
                    </p>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-medium">Keep Archive</span>
                      <button
                        onClick={() => {
                          onClose();
                          onOpenKeepModal();
                        }}
                        className="flex items-center gap-1 text-xs font-semibold text-amber-600 hover:text-amber-800 transition cursor-pointer"
                      >
                        <span>Open Keep Import</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: DATA & STORAGE */}
          {/* ========================================================================= */}
          {activeTab === 'data' && (
            <div className="space-y-6">
              {/* Workspace Statistics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
                  <span className="text-xl font-bold text-slate-900 block">{dataTypes.length}</span>
                  <span className="text-[11px] text-slate-500">Data Types</span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
                  <span className="text-xl font-bold text-indigo-600 block">{records.length}</span>
                  <span className="text-[11px] text-slate-500">Total Records</span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
                  <span className="text-xl font-bold text-emerald-600 block">{customFields.length}</span>
                  <span className="text-[11px] text-slate-500">Custom Fields</span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
                  <span className="text-xl font-bold text-sky-600 block">{relationships.length}</span>
                  <span className="text-[11px] text-slate-500">Relationships</span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center col-span-2 sm:col-span-1">
                  <span className="text-xl font-bold text-purple-600 block">{totalComments}</span>
                  <span className="text-[11px] text-slate-500">Comments Posted</span>
                </div>
              </div>

              {/* Data Operations */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Backup & Database Management
                </h3>

                <div className="p-4 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                      <Download className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-xs">Export Full Workspace JSON</h4>
                      <p className="text-xs text-slate-500">
                        Download a complete JSON snapshot containing all types, fields, records, and relationships.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleExportJson}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-xs transition cursor-pointer"
                  >
                    Download Backup
                  </button>
                </div>

                <div className="p-4 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                      <SlidersHorizontal className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-xs">Schema & Templates Studio</h4>
                      <p className="text-xs text-slate-500">
                        Design polymorphic schema definitions, manage relationships, and enable/disable comments.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onClose();
                      onOpenSchemaStudio();
                    }}
                    className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold border border-amber-200 rounded-lg text-xs transition cursor-pointer"
                  >
                    Open Schema Studio
                  </button>
                </div>

                {/* Reset Workspace */}
                <div className="p-4 bg-rose-50/50 border border-rose-200 rounded-xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-rose-100 text-rose-600">
                      <Trash2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-rose-900 text-xs">Reset Workspace to Seed Data</h4>
                      <p className="text-xs text-rose-600">
                        Restore all standard data types, sample records, custom fields, and comments to default initial state.
                      </p>
                    </div>
                  </div>

                  {resetConfirmOpen ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setResetConfirmOpen(false)}
                        className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleConfirmReset}
                        disabled={isResetting}
                        className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                      >
                        {isResetting ? 'Resetting...' : 'Yes, Reset All Data'}
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setResetConfirmOpen(true)}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg text-xs transition shadow-xs cursor-pointer"
                    >
                      Reset Workspace
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: SELF-HOSTING & VPS */}
          {/* ========================================================================= */}
          {activeTab === 'architecture' && (
            <div className="space-y-6">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700">
                      <Server className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">LAMP VPS / PHP Backend Hub</h4>
                      <p className="text-xs text-slate-500">
                        Export ready-to-run PHP PDO REST API, MySQL DDL schema scripts, and .htaccess rules.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      onClose();
                      onOpenPhpExport();
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs shadow-xs transition cursor-pointer"
                  >
                    Open LAMP Export Hub
                  </button>
                </div>
              </div>

              {/* REST API Endpoints Reference */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Active REST Endpoints (Port 3000)
                </h4>

                <div className="bg-slate-900 rounded-xl p-4 font-mono text-xs text-slate-300 space-y-2 overflow-x-auto">
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-400 font-bold">GET</span>
                    <span>/api/v1/records</span>
                    <span className="text-slate-500 text-[11px]">— Query records by dataTypeId</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-blue-400 font-bold">POST</span>
                    <span>/api/v1/records</span>
                    <span className="text-slate-500 text-[11px]">— Create record with fields & comments</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-amber-400 font-bold">PUT</span>
                    <span>/api/v1/records/:id</span>
                    <span className="text-slate-500 text-[11px]">— Update record & sync relationships</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-rose-400 font-bold">DELETE</span>
                    <span>/api/v1/records/:id</span>
                    <span className="text-slate-500 text-[11px]">— Remove record & clean references</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-400 font-bold">GET</span>
                    <span>/api/v1/data-types</span>
                    <span className="text-slate-500 text-[11px]">— List all configured Data Types</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-400 font-bold">GET</span>
                    <span>/api/v1/fields</span>
                    <span className="text-slate-500 text-[11px]">— Query custom polymorphic field definitions</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>NunezTracker Engine v2.0 • Active on Port 3000</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-lg transition cursor-pointer"
          >
            Close Settings
          </button>
        </div>
      </div>
    </div>
  );
};
