import { DataRecord } from '../types';

export interface KeepListItem {
  text: string;
  checked: boolean;
}

export interface GoogleKeepNote {
  id: string;
  title: string;
  textContent: string;
  listItems?: KeepListItem[];
  labels?: string[];
  isArchived?: boolean;
  isTrashed?: boolean;
  createdAt?: string;
  updatedAt?: string;
  color?: string;
}

export interface GoogleKeepSyncOptions {
  enableImport: boolean; // Disabled by default
  enableSync: boolean; // Disabled by default
  syncIntervalMinutes: number; // e.g. 15
  autoConvertChecklistsToTasks: boolean; // e.g. false
  includeArchived: boolean; // e.g. false
  targetDataTypeId: string; // 'notes'
  lastSyncTime: string | null;
}

export const DEFAULT_KEEP_OPTIONS: GoogleKeepSyncOptions = {
  enableImport: false, // Disabled by default per user specification
  enableSync: false, // Disabled by default per user specification
  syncIntervalMinutes: 15,
  autoConvertChecklistsToTasks: false,
  includeArchived: false,
  targetDataTypeId: 'notes',
  lastSyncTime: null,
};

const KEEP_OPTIONS_KEY = 'nunez_google_keep_settings';
const KEEP_SYNCED_IDS_KEY = 'nunez_google_keep_synced_ids';

export function loadKeepOptions(): GoogleKeepSyncOptions {
  try {
    const saved = localStorage.getItem(KEEP_OPTIONS_KEY);
    if (saved) {
      return { ...DEFAULT_KEEP_OPTIONS, ...JSON.parse(saved) };
    }
  } catch (err) {
    console.error('Failed to load Google Keep options from storage:', err);
  }
  return DEFAULT_KEEP_OPTIONS;
}

export function saveKeepOptions(options: GoogleKeepSyncOptions): void {
  try {
    localStorage.setItem(KEEP_OPTIONS_KEY, JSON.stringify(options));
  } catch (err) {
    console.error('Failed to save Google Keep options:', err);
  }
}

export function getSyncedKeepIds(): Record<string, string> {
  try {
    const saved = localStorage.getItem(KEEP_SYNCED_IDS_KEY);
    if (saved) return JSON.parse(saved);
  } catch (err) {
    console.error(err);
  }
  return {};
}

export function recordSyncedKeepId(keepId: string, nunezRecordId: string): void {
  try {
    const current = getSyncedKeepIds();
    current[keepId] = nunezRecordId;
    localStorage.setItem(KEEP_SYNCED_IDS_KEY, JSON.stringify(current));
  } catch (err) {
    console.error(err);
  }
}

/**
 * Fetch notes from Google Keep REST API
 */
export async function fetchGoogleKeepNotesFromApi(accessToken: string): Promise<{
  notes: GoogleKeepNote[];
  error?: string;
  isEnterpriseNotice?: boolean;
}> {
  try {
    const response = await fetch('https://keep.googleapis.com/v1/notes', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      const errorMsg = errorBody.error?.message || `HTTP ${response.status}: ${response.statusText}`;

      // Check if it's the standard Google Keep Enterprise / Cloud domain limitation
      const isEnterpriseNotice =
        response.status === 403 ||
        errorMsg.toLowerCase().includes('enterprise') ||
        errorMsg.toLowerCase().includes('permission') ||
        errorMsg.toLowerCase().includes('delegation');

      return {
        notes: [],
        error: errorMsg,
        isEnterpriseNotice,
      };
    }

    const data = await response.json();
    const rawNotes = data.notes || [];

    const notes: GoogleKeepNote[] = rawNotes.map((n: any) => {
      const id = n.name ? n.name.replace('notes/', '') : n.id || Math.random().toString(36).substring(7);
      const title = n.title || 'Untitled Keep Note';

      let textContent = '';
      const listItems: KeepListItem[] = [];

      if (n.body?.text?.text) {
        textContent = n.body.text.text;
      } else if (n.body?.list?.listItems) {
        n.body.list.listItems.forEach((item: any) => {
          const itemText = item.text?.text || '';
          const checked = !!item.checked;
          listItems.push({ text: itemText, checked });
        });
        textContent = listItems.map((li) => `${li.checked ? '[x]' : '[ ]'} ${li.text}`).join('\n');
      }

      return {
        id,
        title,
        textContent,
        listItems: listItems.length > 0 ? listItems : undefined,
        isTrashed: !!n.trashTime,
        createdAt: n.createTime || new Date().toISOString(),
        updatedAt: n.updateTime || new Date().toISOString(),
      };
    });

    return { notes };
  } catch (err: any) {
    return {
      notes: [],
      error: err.message || 'Network error connecting to Google Keep API',
    };
  }
}

/**
 * Parse Google Keep Takeout / JSON format files
 */
export function parseGoogleKeepJson(jsonString: string): GoogleKeepNote[] {
  try {
    const parsed = JSON.parse(jsonString);
    const rawList = Array.isArray(parsed) ? parsed : [parsed];

    return rawList.map((item: any, index: number) => {
      const id = item.id || `takeout_${Date.now()}_${index}`;
      const title = item.title || 'Untitled Keep Note';
      let textContent = item.textContent || '';
      const listItems: KeepListItem[] = [];

      if (Array.isArray(item.listContent)) {
        item.listContent.forEach((li: any) => {
          const text = li.text || '';
          const checked = !!li.isChecked;
          listItems.push({ text, checked });
        });
        if (!textContent) {
          textContent = listItems.map((li) => `${li.checked ? '[x]' : '[ ]'} ${li.text}`).join('\n');
        }
      }

      const labels = Array.isArray(item.labels)
        ? item.labels.map((l: any) => (typeof l === 'string' ? l : l.name)).filter(Boolean)
        : [];

      return {
        id,
        title,
        textContent,
        listItems: listItems.length > 0 ? listItems : undefined,
        labels: labels.length > 0 ? labels : undefined,
        isArchived: !!item.isArchived,
        isTrashed: !!item.isTrashed,
        createdAt: item.userEditedTimestampUsec
          ? new Date(Math.floor(item.userEditedTimestampUsec / 1000)).toISOString()
          : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        color: item.color,
      };
    });
  } catch (err) {
    console.error('Error parsing Google Keep JSON:', err);
    throw new Error('Invalid Google Keep JSON format.');
  }
}

/**
 * Convert a Google Keep note into a NunezTracker Note DataRecord
 */
export function convertKeepNoteToRecord(
  keepNote: GoogleKeepNote,
  targetDataTypeId: string = 'notes'
): Partial<DataRecord> {
  let noteContent = keepNote.textContent;

  // If there are checklist items, format cleanly
  if (keepNote.listItems && keepNote.listItems.length > 0) {
    const listMarkdown = keepNote.listItems
      .map((item) => `- [${item.checked ? 'x' : ' '}] ${item.text}`)
      .join('\n');

    if (!noteContent || noteContent === keepNote.listItems.map((li) => `${li.checked ? '[x]' : '[ ]'} ${li.text}`).join('\n')) {
      noteContent = `### Checklist Items\n\n${listMarkdown}`;
    } else {
      noteContent = `${noteContent}\n\n### Checklist Items\n\n${listMarkdown}`;
    }
  }

  // Determine category from labels
  let category = 'general';
  if (keepNote.labels && keepNote.labels.length > 0) {
    category = keepNote.labels[0].toLowerCase();
  }

  return {
    dataTypeId: targetDataTypeId,
    title: keepNote.title || 'Untitled Google Keep Note',
    fields: {
      note_content: noteContent,
      note_category: category,
      google_keep_id: keepNote.id,
      google_keep_synced_at: new Date().toISOString(),
      google_keep_archived: keepNote.isArchived || false,
    },
  };
}
