import { DataRecord, DataType, CustomField } from '../types';

export interface WorkspaceIntegrationsConfig {
  // Opt-in / Disabled by default per user requirement
  docs: {
    enabled: boolean; // default: false
    dailyReportTemplate: 'standard' | 'detailed' | 'executive';
    weeklyReportTemplate: 'standard' | 'executive' | 'sprint';
    autoIncludeCompletedTasks: boolean;
    autoIncludeActiveProjects: boolean;
    autoIncludeNotes: boolean;
    lastGeneratedDocId?: string;
    lastGeneratedDocUrl?: string;
    lastGeneratedDocTitle?: string;
  };
  calendar: {
    enabled: boolean; // default: false
    syncTasks: boolean; // default: true
    syncProjects: boolean; // default: true
    defaultReminderMinutes: number; // default: 30
    calendarId: string; // default: 'primary'
    autoSyncOnSave: boolean; // default: false
    lastSyncTime?: string;
  };
  gmail: {
    enabled: boolean; // default: false
    defaultRecipients: string; // e.g. "team@example.com"
    sendCopyOfReports: boolean; // default: true
    emailSignature: string;
    lastSentEmailTime?: string;
  };
  keep: {
    enabled: boolean; // default: false
    autoExtractTasks: boolean;
    includeArchived: boolean;
  };
}

export const DEFAULT_WORKSPACE_CONFIG: WorkspaceIntegrationsConfig = {
  docs: {
    enabled: false, // Disabled by default
    dailyReportTemplate: 'detailed',
    weeklyReportTemplate: 'executive',
    autoIncludeCompletedTasks: true,
    autoIncludeActiveProjects: true,
    autoIncludeNotes: true,
  },
  calendar: {
    enabled: false, // Disabled by default
    syncTasks: true,
    syncProjects: true,
    defaultReminderMinutes: 30,
    calendarId: 'primary',
    autoSyncOnSave: false,
  },
  gmail: {
    enabled: false, // Disabled by default
    defaultRecipients: '',
    sendCopyOfReports: true,
    emailSignature: 'Sent via NunezTracker Workspace Intelligence',
  },
  keep: {
    enabled: false, // Disabled by default
    autoExtractTasks: false,
    includeArchived: false,
  },
};

const WORKSPACE_CONFIG_STORAGE_KEY = 'nunez_workspace_integrations_v2';
const CALENDAR_SYNCED_MAP_KEY = 'nunez_calendar_synced_event_ids';
const GENERATED_DOCS_HISTORY_KEY = 'nunez_generated_docs_history';

export interface GeneratedDocRecord {
  id: string;
  docId: string;
  docUrl: string;
  title: string;
  type: 'daily' | 'weekly' | 'custom';
  createdAt: string;
  recordsCount: number;
}

export function loadWorkspaceConfig(): WorkspaceIntegrationsConfig {
  try {
    const raw = localStorage.getItem(WORKSPACE_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_WORKSPACE_CONFIG,
        ...parsed,
        docs: { ...DEFAULT_WORKSPACE_CONFIG.docs, ...(parsed.docs || {}) },
        calendar: { ...DEFAULT_WORKSPACE_CONFIG.calendar, ...(parsed.calendar || {}) },
        gmail: { ...DEFAULT_WORKSPACE_CONFIG.gmail, ...(parsed.gmail || {}) },
        keep: { ...DEFAULT_WORKSPACE_CONFIG.keep, ...(parsed.keep || {}) },
      };
    }
  } catch (e) {
    console.error('Failed to load workspace integrations config:', e);
  }
  return DEFAULT_WORKSPACE_CONFIG;
}

export function saveWorkspaceConfig(config: WorkspaceIntegrationsConfig): void {
  try {
    localStorage.setItem(WORKSPACE_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save workspace integrations config:', e);
  }
}

export function loadGeneratedDocsHistory(): GeneratedDocRecord[] {
  try {
    const raw = localStorage.getItem(GENERATED_DOCS_HISTORY_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error(e);
  }
  return [];
}

export function saveGeneratedDocToHistory(doc: GeneratedDocRecord): void {
  try {
    const current = loadGeneratedDocsHistory();
    const updated = [doc, ...current.filter((d) => d.docId !== doc.docId)].slice(0, 20);
    localStorage.setItem(GENERATED_DOCS_HISTORY_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error(e);
  }
}

export function getCalendarSyncedMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CALENDAR_SYNCED_MAP_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error(e);
  }
  return {};
}

export function saveCalendarSyncedEventId(recordId: string, eventId: string): void {
  try {
    const map = getCalendarSyncedMap();
    map[recordId] = eventId;
    localStorage.setItem(CALENDAR_SYNCED_MAP_KEY, JSON.stringify(map));
  } catch (e) {
    console.error(e);
  }
}

// ==========================================
// 1. GOOGLE DOCS API ENGINE
// ==========================================

export interface GoogleDocReportResult {
  docId: string;
  docUrl: string;
  title: string;
  summaryMarkdown: string;
}

/**
 * Format a Daily Report markdown and plain text for Google Docs
 */
export function buildDailyReportData(records: DataRecord[], targetDateStr?: string) {
  const dateObj = targetDateStr ? new Date(targetDateStr) : new Date();
  const formattedDate = dateObj.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const targetDatePrefix = dateObj.toISOString().split('T')[0];

  const tasks = records.filter((r) => r.dataTypeId === 'tasks');
  const projects = records.filter((r) => r.dataTypeId === 'projects');
  const notes = records.filter((r) => r.dataTypeId === 'notes');

  const doneTasks = tasks.filter(
    (t) => t.fields.task_status === 'done' || t.fields.task_status === 'completed'
  );
  const inProgressTasks = tasks.filter(
    (t) => t.fields.task_status === 'in_progress' || t.fields.task_status === 'doing'
  );
  const todoTasks = tasks.filter(
    (t) => !t.fields.task_status || t.fields.task_status === 'todo' || t.fields.task_status === 'backlog'
  );
  const highPriorityTasks = tasks.filter(
    (t) => t.fields.task_priority === 'high' || t.fields.task_priority === 'urgent'
  );

  const activeProjects = projects.filter(
    (p) => p.fields.proj_status !== 'completed' && p.fields.proj_status !== 'archived'
  );

  let markdown = `# NunezTracker Daily Operational Report\n`;
  markdown += `**Date:** ${formattedDate}\n`;
  markdown += `**Workspace Status:** ${tasks.length} total tasks | ${doneTasks.length} completed | ${activeProjects.length} active projects\n\n`;

  markdown += `## 1. Executive Summary & Accomplishments\n`;
  if (doneTasks.length > 0) {
    markdown += `### Completed Deliverables (${doneTasks.length})\n`;
    doneTasks.forEach((t) => {
      markdown += `- [x] **${t.title}** (Priority: ${t.fields.task_priority || 'medium'})\n`;
    });
  } else {
    markdown += `*No tasks marked completed for today yet.*\n`;
  }
  markdown += `\n`;

  markdown += `## 2. In-Progress & Active Focus Items\n`;
  if (inProgressTasks.length > 0) {
    inProgressTasks.forEach((t) => {
      markdown += `- [ ] **${t.title}** ${t.fields.task_due_date ? `(Due: ${t.fields.task_due_date})` : ''}\n`;
    });
  } else if (todoTasks.length > 0) {
    todoTasks.slice(0, 5).forEach((t) => {
      markdown += `- [ ] **${t.title}** (Queue)\n`;
    });
  } else {
    markdown += `*Queue is clear.*\n`;
  }
  markdown += `\n`;

  markdown += `## 3. High-Priority & Urgent Attention Needed\n`;
  if (highPriorityTasks.length > 0) {
    highPriorityTasks.forEach((t) => {
      markdown += `- **${t.title}** [Status: ${t.fields.task_status || 'todo'}]\n`;
    });
  } else {
    markdown += `*No urgent blocker flags currently raised.*\n`;
  }
  markdown += `\n`;

  markdown += `## 4. Active Project Alignment\n`;
  activeProjects.forEach((p) => {
    markdown += `### ${p.title}\n`;
    markdown += `- **Status:** ${p.fields.proj_status || 'Active'} | **Category:** ${p.fields.proj_category || 'General'}\n`;
    if (p.fields.proj_target_date) {
      markdown += `- **Target Completion:** ${p.fields.proj_target_date}\n`;
    }
    if (p.fields.proj_description) {
      markdown += `- **Overview:** ${p.fields.proj_description}\n`;
    }
  });
  markdown += `\n`;

  if (notes.length > 0) {
    markdown += `## 5. Daily Notes & Logged Insights\n`;
    notes.slice(0, 5).forEach((n) => {
      markdown += `### ${n.title}\n`;
      if (n.fields.note_content) {
        markdown += `${n.fields.note_content}\n\n`;
      }
    });
  }

  markdown += `---\n*Generated automatically by NunezTracker Workspace Integration on ${new Date().toISOString()}*\n`;

  return {
    title: `NunezTracker Daily Report - ${formattedDate}`,
    formattedDate,
    markdown,
    doneCount: doneTasks.length,
    inProgressCount: inProgressTasks.length,
    activeProjectsCount: activeProjects.length,
  };
}

/**
 * Format a Weekly Report markdown and plain text for Google Docs
 */
export function buildWeeklyReportData(records: DataRecord[]) {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - 6);

  const startFormatted = startOfWeek.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const endFormatted = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const tasks = records.filter((r) => r.dataTypeId === 'tasks');
  const projects = records.filter((r) => r.dataTypeId === 'projects');
  const notes = records.filter((r) => r.dataTypeId === 'notes');

  const doneTasks = tasks.filter(
    (t) => t.fields.task_status === 'done' || t.fields.task_status === 'completed'
  );
  const inProgressTasks = tasks.filter(
    (t) => t.fields.task_status === 'in_progress' || t.fields.task_status === 'doing'
  );
  const overdueTasks = tasks.filter((t) => {
    if (!t.fields.task_due_date || t.fields.task_status === 'done') return false;
    return new Date(t.fields.task_due_date) < now;
  });

  const completionRate = tasks.length > 0 ? Math.round((doneTasks.length / tasks.length) * 100) : 0;

  let markdown = `# NunezTracker Weekly Executive Progress Report\n`;
  markdown += `**Period:** ${startFormatted} – ${endFormatted}\n`;
  markdown += `**Sprint Velocity & Completion Rate:** ${completionRate}% (${doneTasks.length} of ${tasks.length} tasks completed)\n\n`;

  markdown += `## 1. Weekly Sprint Metrics Dashboard\n`;
  markdown += `| Metric | Value | Status |\n`;
  markdown += `| :--- | :--- | :--- |\n`;
  markdown += `| Total Tracked Tasks | ${tasks.length} | Baseline |\n`;
  markdown += `| Completed Deliverables | ${doneTasks.length} | Velocity: ${completionRate}% |\n`;
  markdown += `| Active Workstreams | ${inProgressTasks.length} | In Progress |\n`;
  markdown += `| Overdue / High Attention | ${overdueTasks.length} | ${overdueTasks.length > 0 ? 'Requires Action' : 'Optimal'} |\n`;
  markdown += `| Active Key Projects | ${projects.length} | On Schedule |\n\n`;

  markdown += `## 2. Key Accomplishments & Major Milestones Reached\n`;
  if (doneTasks.length > 0) {
    doneTasks.forEach((t) => {
      markdown += `- **[COMPLETED]** ${t.title} ${t.fields.task_priority ? `(Priority: ${t.fields.task_priority})` : ''}\n`;
    });
  } else {
    markdown += `*No deliverables marked completed during this sprint cycle.*\n`;
  }
  markdown += `\n`;

  markdown += `## 3. Project Health & Workstream Status\n`;
  projects.forEach((p) => {
    markdown += `### Project: ${p.title}\n`;
    markdown += `- **Status:** ${p.fields.proj_status || 'In Progress'} | **Target:** ${p.fields.proj_target_date || 'TBD'}\n`;
    if (p.fields.proj_description) {
      markdown += `- **Details:** ${p.fields.proj_description}\n`;
    }
  });
  markdown += `\n`;

  markdown += `## 4. Planned Initiatives for Next Week\n`;
  const upcomingQueue = tasks.filter((t) => t.fields.task_status !== 'done').slice(0, 8);
  if (upcomingQueue.length > 0) {
    upcomingQueue.forEach((t) => {
      markdown += `- [ ] ${t.title} ${t.fields.task_due_date ? `(Target: ${t.fields.task_due_date})` : ''}\n`;
    });
  } else {
    markdown += `*Sprint backlog ready for grooming.*\n`;
  }
  markdown += `\n`;

  if (notes.length > 0) {
    markdown += `## 5. Strategic Notes & Brainstorms\n`;
    notes.slice(0, 3).forEach((n) => {
      markdown += `- **${n.title}:** ${n.fields.note_content ? n.fields.note_content.slice(0, 150) + '...' : ''}\n`;
    });
  }

  markdown += `\n---\n*Authored via NunezTracker Google Docs Integration System*\n`;

  return {
    title: `NunezTracker Weekly Progress Report (${startFormatted} - ${endFormatted})`,
    period: `${startFormatted} - ${endFormatted}`,
    markdown,
    completionRate,
    doneCount: doneTasks.length,
    totalCount: tasks.length,
  };
}

/**
 * Creates a real Google Doc via Google Docs REST API and inserts the report content
 */
export async function createGoogleDocReport(
  accessToken: string,
  reportType: 'daily' | 'weekly',
  records: DataRecord[]
): Promise<GoogleDocReportResult> {
  const reportData =
    reportType === 'daily' ? buildDailyReportData(records) : buildWeeklyReportData(records);

  // 1. Create blank document with the title
  const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: reportData.title,
    }),
  });

  if (!createRes.ok) {
    const errBody = await createRes.json().catch(() => ({}));
    throw new Error(
      errBody.error?.message ||
        `Google Docs API error (${createRes.status}): ${createRes.statusText}`
    );
  }

  const doc = await createRes.json();
  const docId = doc.documentId;
  const docUrl = `https://docs.google.com/document/d/${docId}/edit`;

  // 2. Insert formatted report text via batchUpdate
  const updateRes = await fetch(`https://docs.googleapis.com/v1/documents/${docId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          insertText: {
            location: {
              index: 1,
            },
            text: reportData.markdown,
          },
        },
      ],
    }),
  });

  if (!updateRes.ok) {
    console.warn('Google Docs text formatting warning:', await updateRes.text().catch(() => ''));
  }

  // Save to history
  saveGeneratedDocToHistory({
    id: `doc_${Date.now()}`,
    docId,
    docUrl,
    title: reportData.title,
    type: reportType,
    createdAt: new Date().toISOString(),
    recordsCount: records.length,
  });

  return {
    docId,
    docUrl,
    title: reportData.title,
    summaryMarkdown: reportData.markdown,
  };
}

// ==========================================
// 2. GOOGLE CALENDAR API ENGINE
// ==========================================

export interface CalendarSyncItemResult {
  recordId: string;
  title: string;
  eventId: string;
  htmlLink?: string;
  status: 'created' | 'updated' | 'skipped' | 'failed';
  error?: string;
}

/**
 * Syncs a single NunezTracker record (Task or Project) into Google Calendar
 */
export async function syncRecordToGoogleCalendar(
  accessToken: string,
  record: DataRecord,
  calendarId: string = 'primary'
): Promise<CalendarSyncItemResult> {
  const isTask = record.dataTypeId === 'tasks';
  const isProject = record.dataTypeId === 'projects';

  let dateStr = isTask
    ? (record.fields.task_due_date as string)
    : isProject
    ? (record.fields.proj_target_date as string)
    : (record.fields.event_date as string);

  if (!dateStr) {
    return {
      recordId: record.id,
      title: record.title,
      eventId: '',
      status: 'skipped',
      error: 'No due date or target date defined on record',
    };
  }

  // Ensure date has full ISO string format (all-day event or specific time)
  let startObj: any = {};
  let endObj: any = {};

  if (dateStr.includes('T')) {
    const startDate = new Date(dateStr);
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000); // 1 hour duration
    startObj = { dateTime: startDate.toISOString() };
    endObj = { dateTime: endDate.toISOString() };
  } else {
    // All-day event (YYYY-MM-DD)
    startObj = { date: dateStr };
    endObj = { date: dateStr };
  }

  const description = [
    `NunezTracker ${isTask ? 'Task' : isProject ? 'Project' : 'Record'}`,
    `ID: ${record.id}`,
    isTask && record.fields.task_priority ? `Priority: ${record.fields.task_priority}` : '',
    isTask && record.fields.task_status ? `Status: ${record.fields.task_status}` : '',
    record.fields.note_content || record.fields.proj_description || record.fields.task_description || '',
    `Synced from NunezTracker: ${new Date().toISOString()}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const eventPayload = {
    summary: `[NunezTracker] ${record.title}`,
    description,
    start: startObj,
    end: endObj,
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 30 },
        { method: 'email', minutes: 60 },
      ],
    },
  };

  const syncedMap = getCalendarSyncedMap();
  const existingEventId = syncedMap[record.id];

  try {
    let res: Response;
    if (existingEventId) {
      // Update existing calendar event
      res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          calendarId
        )}/events/${encodeURIComponent(existingEventId)}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(eventPayload),
        }
      );
    } else {
      // Insert new calendar event
      res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          calendarId
        )}/events`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(eventPayload),
        }
      );
    }

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return {
        recordId: record.id,
        title: record.title,
        eventId: '',
        status: 'failed',
        error: errBody.error?.message || `HTTP ${res.status}: ${res.statusText}`,
      };
    }

    const event = await res.json();
    saveCalendarSyncedEventId(record.id, event.id);

    return {
      recordId: record.id,
      title: record.title,
      eventId: event.id,
      htmlLink: event.htmlLink,
      status: existingEventId ? 'updated' : 'created',
    };
  } catch (err: any) {
    return {
      recordId: record.id,
      title: record.title,
      eventId: '',
      status: 'failed',
      error: err.message || 'Network error syncing to Google Calendar',
    };
  }
}

/**
 * Batch syncs all eligible tasks and projects with due dates to Google Calendar
 */
export async function batchSyncRecordsToGoogleCalendar(
  accessToken: string,
  records: DataRecord[],
  calendarId: string = 'primary'
): Promise<CalendarSyncItemResult[]> {
  const eligibleRecords = records.filter(
    (r) =>
      (r.dataTypeId === 'tasks' && !!r.fields.task_due_date) ||
      (r.dataTypeId === 'projects' && !!r.fields.proj_target_date) ||
      !!r.fields.event_date
  );

  const results: CalendarSyncItemResult[] = [];
  for (const record of eligibleRecords) {
    const res = await syncRecordToGoogleCalendar(accessToken, record, calendarId);
    results.push(res);
  }

  return results;
}

// ==========================================
// 3. GMAIL API ENGINE
// ==========================================

export interface SendEmailParams {
  to: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
}

/**
 * Encodes an email message in RFC 2822 base64url format for Gmail API
 */
function makeBase64UrlEmail(params: SendEmailParams): string {
  const { to, subject, bodyText, bodyHtml } = params;
  const boundary = `__NunezTracker_Boundary_${Date.now()}__`;

  let emailContent = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    bodyText,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    bodyHtml || `<div style="font-family: sans-serif; line-height: 1.6;">${bodyText.replace(/\n/g, '<br/>')}</div>`,
    '',
    `--${boundary}--`,
  ].join('\r\n');

  // Convert to base64url format
  const base64 = btoa(unescape(encodeURIComponent(emailContent)));
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Sends an email directly via the official Gmail REST API
 */
export async function sendEmailViaGmail(
  accessToken: string,
  params: SendEmailParams
): Promise<{ id: string; threadId: string }> {
  const raw = makeBase64UrlEmail(params);

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      errBody.error?.message || `Gmail API error (${res.status}): ${res.statusText}`
    );
  }

  return await res.json();
}

/**
 * Sends a Google Doc Report (Daily or Weekly) via Gmail to specified recipient(s)
 */
export async function sendGoogleDocReportEmail(
  accessToken: string,
  {
    to,
    docTitle,
    docUrl,
    summaryMarkdown,
  }: {
    to: string;
    docTitle: string;
    docUrl: string;
    summaryMarkdown: string;
  }
) {
  const htmlFormatted = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 680px; margin: 0 auto; color: #1e293b; line-height: 1.6; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; padding: 24px;">
      <div style="background-color: #f8fafc; padding: 16px; border-radius: 8px; margin-bottom: 20px; border-left: 4px solid #4f46e5;">
        <h2 style="margin: 0 0 6px 0; color: #0f172a; font-size: 18px;">${docTitle}</h2>
        <p style="margin: 0; color: #64748b; font-size: 13px;">Automated Workspace Operational Briefing</p>
      </div>

      <div style="margin-bottom: 24px;">
        <a href="${docUrl}" style="display: inline-block; background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 8px; font-weight: 600; font-size: 13px;">
          📄 Open Live Google Doc
        </a>
      </div>

      <div style="background-color: #ffffff; border: 1px solid #f1f5f9; padding: 16px; border-radius: 8px; font-size: 13px; color: #334155; white-space: pre-wrap; font-family: monospace;">${summaryMarkdown}</div>

      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #f1f5f9; font-size: 11px; color: #94a3b8; text-align: center;">
        Dispatched automatically from NunezTracker Workspace Intelligence Hub • Integrated with Google Docs & Gmail
      </div>
    </div>
  `;

  return await sendEmailViaGmail(accessToken, {
    to,
    subject: `[NunezTracker] ${docTitle}`,
    bodyText: `${docTitle}\n\nLive Google Doc Link: ${docUrl}\n\n---\nReport Content:\n\n${summaryMarkdown}`,
    bodyHtml: htmlFormatted,
  });
}
