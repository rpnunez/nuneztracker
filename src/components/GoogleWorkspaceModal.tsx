import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  Calendar,
  Mail,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Send,
  DownloadCloud,
  Layers,
  Settings2,
  Clock,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  ShieldCheck,
  CalendarCheck,
  FileCheck,
  ChevronRight,
  ArrowUpRight,
  ListTodo,
  Info,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  initAuth,
  googleSignIn,
  googleSignOut,
  ALL_WORKSPACE_SCOPES,
} from '../lib/googleAuth';
import {
  WorkspaceIntegrationsConfig,
  loadWorkspaceConfig,
  saveWorkspaceConfig,
  createGoogleDocReport,
  syncRecordToGoogleCalendar,
  batchSyncRecordsToGoogleCalendar,
  sendGoogleDocReportEmail,
  sendEmailViaGmail,
  buildDailyReportData,
  buildWeeklyReportData,
  loadGeneratedDocsHistory,
  GeneratedDocRecord,
  getCalendarSyncedMap,
} from '../lib/googleWorkspaceService';
import { DataRecord, DataType, CustomField } from '../types';

interface GoogleWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  records: DataRecord[];
  dataTypes: DataType[];
  customFields: CustomField[];
  showToast: (msg: string) => void;
}

export const GoogleWorkspaceModal: React.FC<GoogleWorkspaceModalProps> = ({
  isOpen,
  onClose,
  records,
  dataTypes,
  customFields,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'docs' | 'calendar' | 'gmail' | 'settings'>('docs');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Integrations Configuration (All opt-in and disabled by default)
  const [config, setConfig] = useState<WorkspaceIntegrationsConfig>(loadWorkspaceConfig());

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Docs State
  const [docHistory, setDocHistory] = useState<GeneratedDocRecord[]>(loadGeneratedDocsHistory());
  const [reportPreviewType, setReportPreviewType] = useState<'daily' | 'weekly'>('daily');
  const [dailyPreview, setDailyPreview] = useState(buildDailyReportData(records));
  const [weeklyPreview, setWeeklyPreview] = useState(buildWeeklyReportData(records));

  // Calendar State
  const [calendarSyncedMap, setCalendarSyncedMap] = useState<Record<string, string>>(
    getCalendarSyncedMap()
  );
  const [calendarSyncResults, setCalendarSyncResults] = useState<any[]>([]);

  // Gmail State
  const [emailTo, setEmailTo] = useState(config.gmail.defaultRecipients || '');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [selectedDocToSend, setSelectedDocToSend] = useState<GeneratedDocRecord | null>(null);

  // Confirmation modal for batch operations
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Refresh preview data when modal opens or records change
  useEffect(() => {
    if (isOpen) {
      setDailyPreview(buildDailyReportData(records));
      setWeeklyPreview(buildWeeklyReportData(records));
      setDocHistory(loadGeneratedDocsHistory());
      setCalendarSyncedMap(getCalendarSyncedMap());
    }
  }, [isOpen, records]);

  // Auth listener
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

  const updateConfig = (newConfig: Partial<WorkspaceIntegrationsConfig>) => {
    const updated = { ...config, ...newConfig };
    setConfig(updated);
    saveWorkspaceConfig(updated);
    showToast('Integration settings updated');
  };

  if (!isOpen) return null;

  // Google Sign In handler
  const handleSignIn = async () => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const result = await googleSignIn(ALL_WORKSPACE_SCOPES);
      if (result) {
        setCurrentUser(result.user);
        setAccessToken(result.accessToken);
        showToast(`Connected Google Account: ${result.user.email}`);
        if (!emailTo && result.user.email) {
          setEmailTo(result.user.email);
        }
      }
    } catch (err: any) {
      console.error('Google Workspace Auth error:', err);
      setAuthError(err.message || 'Failed to authenticate with Google');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Google Sign Out handler
  const handleSignOut = async () => {
    await googleSignOut();
    setCurrentUser(null);
    setAccessToken(null);
    showToast('Signed out of Google Workspace');
  };

  const ensureAccessToken = async (): Promise<string | null> => {
    let token = accessToken;
    if (!token) {
      const result = await googleSignIn(ALL_WORKSPACE_SCOPES);
      if (result) {
        token = result.accessToken;
        setAccessToken(token);
        setCurrentUser(result.user);
      }
    }
    return token;
  };

  // =====================================
  // ACTIONS: GOOGLE DOCS REPORT GENERATION
  // =====================================
  const handleGenerateDoc = async (type: 'daily' | 'weekly') => {
    if (!config.docs.enabled) {
      alert('Google Docs integration is currently disabled. Please enable it first.');
      return;
    }

    try {
      setIsProcessing(true);
      setStatusMessage(`Creating ${type === 'daily' ? 'Daily Report' : 'Weekly Progress'} Google Doc...`);
      setAuthError(null);

      const token = await ensureAccessToken();
      if (!token) {
        setIsProcessing(false);
        setStatusMessage(null);
        return;
      }

      const result = await createGoogleDocReport(token, type, records);
      setDocHistory(loadGeneratedDocsHistory());

      showToast(`Created Google Doc: "${result.title}"!`);

      // If Gmail copy option is enabled and recipient is configured, offer to email
      if (config.gmail.enabled && (config.gmail.defaultRecipients || currentUser?.email)) {
        const recipient = config.gmail.defaultRecipients || currentUser?.email || '';
        const shouldSend = window.confirm(
          `Google Doc created successfully!\n\nWould you like to automatically send this report via Gmail to ${recipient}?`
        );
        if (shouldSend) {
          await sendGoogleDocReportEmail(token, {
            to: recipient,
            docTitle: result.title,
            docUrl: result.docUrl,
            summaryMarkdown: result.summaryMarkdown,
          });
          showToast(`Report emailed to ${recipient}!`);
        }
      }
    } catch (err: any) {
      console.error('Google Docs generation error:', err);
      setAuthError(err.message || 'Failed to create Google Doc');
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // =====================================
  // ACTIONS: GOOGLE CALENDAR SYNC
  // =====================================
  const handleSyncCalendar = async () => {
    if (!config.calendar.enabled) {
      alert('Google Calendar integration is currently disabled. Please enable it first.');
      return;
    }

    const eligible = records.filter(
      (r) =>
        (r.dataTypeId === 'tasks' && !!r.fields.task_due_date) ||
        (r.dataTypeId === 'projects' && !!r.fields.proj_target_date) ||
        !!r.fields.event_date
    );

    if (eligible.length === 0) {
      alert('No tasks or projects have due dates or target dates set to sync.');
      return;
    }

    setConfirmModal({
      open: true,
      title: 'Sync Deadlines to Google Calendar',
      description: `You are about to sync ${eligible.length} task(s) and project deadline(s) from NunezTracker to your Google Calendar.`,
      onConfirm: async () => {
        setConfirmModal(null);
        setIsProcessing(true);
        setStatusMessage(`Syncing ${eligible.length} item(s) to Google Calendar...`);
        try {
          const token = await ensureAccessToken();
          if (!token) return;

          const results = await batchSyncRecordsToGoogleCalendar(
            token,
            records,
            config.calendar.calendarId
          );
          setCalendarSyncResults(results);
          setCalendarSyncedMap(getCalendarSyncedMap());

          const created = results.filter((r) => r.status === 'created').length;
          const updated = results.filter((r) => r.status === 'updated').length;
          const failed = results.filter((r) => r.status === 'failed').length;

          showToast(
            `Calendar Sync: ${created} created, ${updated} updated${
              failed > 0 ? `, ${failed} errors` : ''
            }`
          );
        } catch (err: any) {
          console.error(err);
          setAuthError(err.message || 'Failed to sync with Google Calendar');
        } finally {
          setIsProcessing(false);
          setStatusMessage(null);
        }
      },
    });
  };

  const handleSyncSingleRecordToCalendar = async (record: DataRecord) => {
    if (!config.calendar.enabled) {
      alert('Google Calendar integration is disabled.');
      return;
    }

    try {
      setIsProcessing(true);
      setStatusMessage(`Syncing "${record.title}" to Google Calendar...`);
      const token = await ensureAccessToken();
      if (!token) return;

      const res = await syncRecordToGoogleCalendar(token, record, config.calendar.calendarId);
      setCalendarSyncedMap(getCalendarSyncedMap());
      if (res.status === 'failed') {
        alert(`Error syncing event: ${res.error}`);
      } else {
        showToast(`Synced "${record.title}" to Google Calendar!`);
      }
    } catch (err: any) {
      alert(`Calendar sync failed: ${err.message}`);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  // =====================================
  // ACTIONS: GMAIL DISPATCH
  // =====================================
  const handleSendEmail = async () => {
    if (!config.gmail.enabled) {
      alert('Gmail integration is currently disabled. Please enable it first.');
      return;
    }

    if (!emailTo.trim()) {
      alert('Please specify at least one recipient email address.');
      return;
    }

    if (!emailSubject.trim() || !emailBody.trim()) {
      alert('Please fill out both subject line and email body.');
      return;
    }

    try {
      setIsProcessing(true);
      setStatusMessage(`Sending email via Gmail to ${emailTo}...`);
      const token = await ensureAccessToken();
      if (!token) return;

      await sendEmailViaGmail(token, {
        to: emailTo,
        subject: emailSubject,
        bodyText: `${emailBody}\n\n---\n${config.gmail.emailSignature}`,
      });

      showToast(`Email successfully sent to ${emailTo}!`);
      setEmailSubject('');
      setEmailBody('');
      setSelectedDocToSend(null);
    } catch (err: any) {
      console.error(err);
      setAuthError(err.message || 'Failed to send email via Gmail');
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  const prepareEmailWithDoc = (doc: GeneratedDocRecord) => {
    setSelectedDocToSend(doc);
    setEmailSubject(`[NunezTracker] ${doc.title}`);
    setEmailBody(
      `Hello,\n\nPlease find the latest operational report authored in Google Docs:\n\nDocument Title: ${doc.title}\nGoogle Doc URL: ${doc.docUrl}\nDate Created: ${new Date(
        doc.createdAt
      ).toLocaleString()}\n\nLet me know if you have any questions or feedback.`
    );
    if (!emailTo && currentUser?.email) {
      setEmailTo(currentUser.email);
    }
    setActiveTab('gmail');
  };

  // Eligible records with due dates for calendar
  const eligibleCalendarRecords = records.filter(
    (r) =>
      (r.dataTypeId === 'tasks' && !!r.fields.task_due_date) ||
      (r.dataTypeId === 'projects' && !!r.fields.proj_target_date)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-amber-500 flex items-center justify-center shadow-md">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">Google Workspace Integration Hub</h2>
                <span className="text-[10px] bg-indigo-900/80 text-indigo-200 border border-indigo-700/50 px-2 py-0.5 rounded-full font-semibold">
                  OAuth 2.0
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Google Docs (Reports), Google Calendar (Sync Deadlines), and Gmail (Email Briefings)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Integration Status Bar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center">
              {currentUser?.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt="Profile"
                  className="w-7 h-7 rounded-full"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <ShieldCheck className="w-4 h-4 text-slate-400" />
              )}
            </div>
            <div>
              <span className="font-semibold text-slate-800">
                {currentUser ? currentUser.displayName || currentUser.email : 'Google Account Not Connected'}
              </span>
              <span className="text-slate-400 block text-[11px]">
                {currentUser ? 'Ready for Docs, Calendar & Gmail APIs' : 'Connect below to authenticate with Google'}
              </span>
            </div>
          </div>

          <div>
            {currentUser ? (
              <button
                onClick={handleSignOut}
                className="px-3 py-1 bg-white border border-slate-200 hover:border-red-300 text-red-600 rounded-lg text-xs font-medium transition"
              >
                Disconnect
              </button>
            ) : (
              <button
                onClick={handleSignIn}
                disabled={isAuthenticating}
                className="flex items-center gap-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition"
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
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6.002C30.01 37.64 27.24 38.5 24 38.5c-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>{isAuthenticating ? 'Connecting...' : 'Connect Google Workspace'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 px-6 bg-slate-50 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('docs')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition ${
              activeTab === 'docs'
                ? 'border-blue-600 text-blue-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-4 h-4 text-blue-600" />
            <span>Google Docs (Reports)</span>
            <span
              className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                config.docs.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {config.docs.enabled ? 'Active' : 'Disabled'}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('calendar')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition ${
              activeTab === 'calendar'
                ? 'border-blue-600 text-blue-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4 text-blue-600" />
            <span>Google Calendar (Sync)</span>
            <span
              className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                config.calendar.enabled
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {config.calendar.enabled ? 'Active' : 'Disabled'}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('gmail')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition ${
              activeTab === 'gmail'
                ? 'border-red-500 text-red-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Mail className="w-4 h-4 text-red-500" />
            <span>Gmail (Email Briefings)</span>
            <span
              className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                config.gmail.enabled
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {config.gmail.enabled ? 'Active' : 'Disabled'}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 transition ${
              activeTab === 'settings'
                ? 'border-slate-800 text-slate-900 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Settings2 className="w-4 h-4" />
            <span>Integrations Config</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Notice: </span>
                <span>{authError}</span>
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-800 flex items-center gap-3 animate-pulse">
              <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
              <span className="font-semibold">{statusMessage || 'Processing Workspace API request...'}</span>
            </div>
          )}

          {/* ======================================================= */}
          {/* TAB 1: GOOGLE DOCS */}
          {/* ======================================================= */}
          {activeTab === 'docs' && (
            <div className="space-y-6">
              {/* Feature Toggle Card */}
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    <h3 className="text-xs font-bold text-slate-900">
                      Google Docs Integration (Daily & Weekly Reports)
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Generates polished operational reports and executive summaries directly inside Google Docs.
                  </p>
                </div>

                <button
                  onClick={() =>
                    updateConfig({
                      docs: { ...config.docs, enabled: !config.docs.enabled },
                    })
                  }
                  className="text-2xl transition focus:outline-none"
                  title={config.docs.enabled ? 'Disable Google Docs' : 'Enable Google Docs'}
                >
                  {config.docs.enabled ? (
                    <ToggleRight className="w-8 h-8 text-blue-600" />
                  ) : (
                    <ToggleLeft className="w-8 h-8 text-slate-300 hover:text-slate-400" />
                  )}
                </button>
              </div>

              {!config.docs.enabled ? (
                <div className="p-6 bg-slate-50 border border-dashed border-slate-300 rounded-2xl text-center space-y-2">
                  <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                  <h4 className="text-xs font-bold text-slate-700">Google Docs is Disabled by Default</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Toggle the switch above to opt-in and enable one-click Daily and Weekly report generation to Google Docs.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Daily Report Generator Card */}
                    <div className="p-5 bg-gradient-to-br from-blue-50/60 to-indigo-50/30 border border-blue-200 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                            <Clock className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900">Daily Operational Report</h4>
                            <span className="text-[10px] text-slate-500">
                              {dailyPreview.doneCount} completed • {dailyPreview.inProgressCount} in progress
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Summarizes today's completed tasks, active queue, high-priority items, and daily notes into a clean Google Doc.
                      </p>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleGenerateDoc('daily')}
                          disabled={isProcessing}
                          className="flex-1 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Write Daily Doc</span>
                        </button>
                        <button
                          onClick={() => setReportPreviewType('daily')}
                          className={`px-3 py-2 border rounded-xl text-xs font-medium transition ${
                            reportPreviewType === 'daily'
                              ? 'bg-blue-100 border-blue-300 text-blue-800'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          Preview
                        </button>
                      </div>
                    </div>

                    {/* Weekly Report Generator Card */}
                    <div className="p-5 bg-gradient-to-br from-indigo-50/60 to-purple-50/30 border border-indigo-200 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                            <CalendarCheck className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900">Weekly Executive Progress</h4>
                            <span className="text-[10px] text-indigo-700 font-medium">
                              Sprint Velocity: {weeklyPreview.completionRate}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Compiles weekly metrics, milestones, deliverables, project status tables, and next week's initiatives into Google Docs.
                      </p>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleGenerateDoc('weekly')}
                          disabled={isProcessing}
                          className="flex-1 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Write Weekly Doc</span>
                        </button>
                        <button
                          onClick={() => setReportPreviewType('weekly')}
                          className={`px-3 py-2 border rounded-xl text-xs font-medium transition ${
                            reportPreviewType === 'weekly'
                              ? 'bg-indigo-100 border-indigo-300 text-indigo-800'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          Preview
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Markdown Preview of Current Report */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        {reportPreviewType === 'daily' ? 'Daily Report Preview' : 'Weekly Report Preview'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Markdown Template Format
                      </span>
                    </div>
                    <pre className="p-4 text-xs font-mono bg-slate-900 text-slate-200 max-h-52 overflow-y-auto leading-relaxed whitespace-pre-wrap">
                      {reportPreviewType === 'daily' ? dailyPreview.markdown : weeklyPreview.markdown}
                    </pre>
                  </div>

                  {/* Generated Docs History */}
                  {docHistory.length > 0 && (
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                        <h4 className="text-xs font-semibold text-slate-800">
                          Recently Authored Google Docs ({docHistory.length})
                        </h4>
                      </div>
                      <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                        {docHistory.map((doc) => (
                          <div
                            key={doc.id}
                            className="p-3 flex items-center justify-between hover:bg-slate-50 transition"
                          >
                            <div className="min-w-0 flex-1 pr-3">
                              <p className="text-xs font-semibold text-slate-800 truncate">
                                {doc.title}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {doc.type.toUpperCase()} • Created {new Date(doc.createdAt).toLocaleString()}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              {config.gmail.enabled && (
                                <button
                                  onClick={() => prepareEmailWithDoc(doc)}
                                  className="px-2.5 py-1 bg-white border border-slate-200 hover:border-red-300 text-slate-700 hover:text-red-600 rounded-lg text-xs font-medium transition flex items-center gap-1"
                                  title="Send via Gmail"
                                >
                                  <Mail className="w-3 h-3 text-red-500" />
                                  <span>Email</span>
                                </button>
                              )}

                              <a
                                href={doc.docUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold transition flex items-center gap-1"
                              >
                                <span>Open Doc</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ======================================================= */}
          {/* TAB 2: GOOGLE CALENDAR */}
          {/* ======================================================= */}
          {activeTab === 'calendar' && (
            <div className="space-y-6">
              {/* Feature Toggle Card */}
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <h3 className="text-xs font-bold text-slate-900">
                      Google Calendar Integration (Deadline & Event Sync)
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Syncs tasks, projects, and target dates from NunezTracker directly into your Google Calendar.
                  </p>
                </div>

                <button
                  onClick={() =>
                    updateConfig({
                      calendar: { ...config.calendar, enabled: !config.calendar.enabled },
                    })
                  }
                  className="text-2xl transition focus:outline-none"
                  title={config.calendar.enabled ? 'Disable Calendar' : 'Enable Calendar'}
                >
                  {config.calendar.enabled ? (
                    <ToggleRight className="w-8 h-8 text-blue-600" />
                  ) : (
                    <ToggleLeft className="w-8 h-8 text-slate-300 hover:text-slate-400" />
                  )}
                </button>
              </div>

              {!config.calendar.enabled ? (
                <div className="p-6 bg-slate-50 border border-dashed border-slate-300 rounded-2xl text-center space-y-2">
                  <Calendar className="w-8 h-8 text-slate-400 mx-auto" />
                  <h4 className="text-xs font-bold text-slate-700">Google Calendar is Disabled by Default</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Toggle the switch above to opt-in and synchronize your NunezTracker task deadlines and milestone dates into Google Calendar.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Actions Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-blue-50/50 border border-blue-200 rounded-2xl">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">
                        {eligibleCalendarRecords.length} Deadlines / Events Eligible for Sync
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Tasks and projects with due dates defined in the workspace
                      </p>
                    </div>

                    <button
                      onClick={handleSyncCalendar}
                      disabled={isProcessing || eligibleCalendarRecords.length === 0}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition flex items-center gap-2 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                      <span>Sync All to Google Calendar</span>
                    </button>
                  </div>

                  {/* List of Eligible Records for Sync */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        Eligible Workspace Records
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Target Calendar: <strong>{config.calendar.calendarId}</strong>
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                      {eligibleCalendarRecords.map((r) => {
                        const dateVal =
                          r.fields.task_due_date || r.fields.proj_target_date || r.fields.event_date;
                        const isSynced = !!calendarSyncedMap[r.id];

                        return (
                          <div
                            key={r.id}
                            className="p-3 flex items-center justify-between hover:bg-slate-50 transition"
                          >
                            <div className="min-w-0 flex-1 pr-3">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-slate-800 truncate">
                                  {r.title}
                                </span>
                                <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded uppercase font-mono">
                                  {r.dataTypeId}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Due/Target: <strong className="text-slate-700">{String(dateVal)}</strong>
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              {isSynced && (
                                <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Synced</span>
                                </span>
                              )}
                              <button
                                onClick={() => handleSyncSingleRecordToCalendar(r)}
                                disabled={isProcessing}
                                className="px-2.5 py-1 bg-white border border-slate-200 hover:border-blue-300 text-xs font-medium text-slate-700 hover:text-blue-700 rounded-lg transition"
                              >
                                {isSynced ? 'Update' : 'Sync'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================= */}
          {/* TAB 3: GMAIL (EMAIL BRIEFINGS) */}
          {/* ======================================================= */}
          {activeTab === 'gmail' && (
            <div className="space-y-6">
              {/* Feature Toggle Card */}
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-red-500" />
                    <h3 className="text-xs font-bold text-slate-900">
                      Gmail Integration (Send Reports & Alerts)
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Dispatches formatted executive reports and Google Doc links to stakeholders via your Gmail account.
                  </p>
                </div>

                <button
                  onClick={() =>
                    updateConfig({
                      gmail: { ...config.gmail, enabled: !config.gmail.enabled },
                    })
                  }
                  className="text-2xl transition focus:outline-none"
                  title={config.gmail.enabled ? 'Disable Gmail' : 'Enable Gmail'}
                >
                  {config.gmail.enabled ? (
                    <ToggleRight className="w-8 h-8 text-red-500" />
                  ) : (
                    <ToggleLeft className="w-8 h-8 text-slate-300 hover:text-slate-400" />
                  )}
                </button>
              </div>

              {!config.gmail.enabled ? (
                <div className="p-6 bg-slate-50 border border-dashed border-slate-300 rounded-2xl text-center space-y-2">
                  <Mail className="w-8 h-8 text-slate-400 mx-auto" />
                  <h4 className="text-xs font-bold text-slate-700">Gmail is Disabled by Default</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Toggle the switch above to opt-in and send daily summaries, weekly reviews, and Google Docs directly via Gmail.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Quick Preset Buttons */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setEmailSubject(`[NunezTracker] Daily Report - ${dailyPreview.formattedDate}`);
                        setEmailBody(
                          `Team,\n\nHere is the automated daily operational status briefing:\n\n${dailyPreview.markdown}`
                        );
                        if (!emailTo && currentUser?.email) setEmailTo(currentUser.email);
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition"
                    >
                      Fill Daily Report Template
                    </button>

                    <button
                      onClick={() => {
                        setEmailSubject(`[NunezTracker] Weekly Progress - ${weeklyPreview.period}`);
                        setEmailBody(
                          `Leadership Team,\n\nPlease review our weekly sprint progress:\n\n${weeklyPreview.markdown}`
                        );
                        if (!emailTo && currentUser?.email) setEmailTo(currentUser.email);
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition"
                    >
                      Fill Weekly Summary Template
                    </button>
                  </div>

                  {/* Email Composer Form */}
                  <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        To (Recipient Email Address):
                      </label>
                      <input
                        type="email"
                        value={emailTo}
                        onChange={(e) => setEmailTo(e.target.value)}
                        placeholder="recipient@example.com, manager@company.com"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Subject:
                      </label>
                      <input
                        type="text"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        placeholder="[NunezTracker] Daily Operational Report"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Message Body:
                      </label>
                      <textarea
                        rows={7}
                        value={emailBody}
                        onChange={(e) => setEmailBody(e.target.value)}
                        placeholder="Type message or click a template above..."
                        className="w-full p-3 font-mono text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-[11px] text-slate-400">
                        Signature: {config.gmail.emailSignature}
                      </span>

                      <button
                        onClick={handleSendEmail}
                        disabled={isProcessing}
                        className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow-xs transition flex items-center gap-2 disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Email via Gmail</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================= */}
          {/* TAB 4: SETTINGS & CONFIG */}
          {/* ======================================================= */}
          {activeTab === 'settings' && (
            <div className="space-y-6 text-xs text-slate-700">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                <h3 className="font-bold text-sm text-slate-900">
                  Workspace Integration Settings & Scopes
                </h3>
                <p className="text-xs text-slate-500">
                  Configure preferences, opt-in toggles, and default behaviors for each Google Workspace API.
                </p>

                <div className="space-y-4 pt-2">
                  {/* Gmail default recipient */}
                  <div>
                    <label className="font-semibold block mb-1">Default Report Email Recipient:</label>
                    <input
                      type="email"
                      value={config.gmail.defaultRecipients}
                      onChange={(e) =>
                        updateConfig({
                          gmail: { ...config.gmail, defaultRecipients: e.target.value },
                        })
                      }
                      placeholder="e.g. raypn93@gmail.com"
                      className="w-full max-w-md px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                    />
                  </div>

                  {/* Email signature */}
                  <div>
                    <label className="font-semibold block mb-1">Email Signature:</label>
                    <input
                      type="text"
                      value={config.gmail.emailSignature}
                      onChange={(e) =>
                        updateConfig({
                          gmail: { ...config.gmail, emailSignature: e.target.value },
                        })
                      }
                      className="w-full max-w-md px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                    />
                  </div>

                  {/* Calendar reminder */}
                  <div>
                    <label className="font-semibold block mb-1">
                      Calendar Event Popup Reminder (minutes):
                    </label>
                    <input
                      type="number"
                      value={config.calendar.defaultReminderMinutes}
                      onChange={(e) =>
                        updateConfig({
                          calendar: {
                            ...config.calendar,
                            defaultReminderMinutes: parseInt(e.target.value) || 30,
                          },
                        })
                      }
                      className="w-28 px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>Integrations:</span>
            <span className={config.docs.enabled ? 'text-blue-600 font-semibold' : 'text-slate-400'}>
              Docs ({config.docs.enabled ? 'ON' : 'OFF'})
            </span>
            <span>•</span>
            <span className={config.calendar.enabled ? 'text-blue-600 font-semibold' : 'text-slate-400'}>
              Calendar ({config.calendar.enabled ? 'ON' : 'OFF'})
            </span>
            <span>•</span>
            <span className={config.gmail.enabled ? 'text-red-600 font-semibold' : 'text-slate-400'}>
              Gmail ({config.gmail.enabled ? 'ON' : 'OFF'})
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

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-200">
              <Calendar className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-sm font-bold text-slate-900">{confirmModal.title}</h3>
              <p className="text-xs text-slate-500 mt-1">{confirmModal.description}</p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setConfirmModal(null)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
