import { DataType, CustomField, ObjectTemplate, DataRecord, RecordRelationship } from '../types';

export const INITIAL_DATA_TYPES: DataType[] = [
  {
    id: 'projects',
    name: 'Projects',
    singularName: 'Project',
    description: 'High-level initiatives, epics, milestones, and client engagements.',
    icon: 'FolderKanban',
    color: 'indigo',
    isSystem: true,
    enableComments: true,
    enableRecordHistory: true,
    enableFieldHistory: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'tasks',
    name: 'Tasks',
    singularName: 'Task',
    description: 'Actionable todo items, sprint backlogs, and recurring duties.',
    icon: 'CheckSquare',
    color: 'emerald',
    isSystem: true,
    enableComments: true,
    enableRecordHistory: true,
    enableFieldHistory: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'notes',
    name: 'Notes',
    singularName: 'Note',
    description: 'Knowledge base docs, meeting minutes, quick scratchpads, and ideas.',
    icon: 'FileText',
    color: 'amber',
    isSystem: true,
    enableComments: true,
    enableRecordHistory: true,
    enableFieldHistory: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'events',
    name: 'Events',
    singularName: 'Event',
    description: 'Scheduled milestones, demos, team syncs, and deadlines.',
    icon: 'Calendar',
    color: 'rose',
    isSystem: false,
    enableComments: false,
    enableRecordHistory: true,
    enableFieldHistory: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

export const INITIAL_CUSTOM_FIELDS: CustomField[] = [
  // --- Projects Fields ---
  {
    id: 'proj_status',
    dataTypeId: 'projects',
    name: 'Status',
    type: 'select',
    options: [
      { value: 'planning', label: 'Planning', color: 'slate' },
      { value: 'in_progress', label: 'In Progress', color: 'blue' },
      { value: 'on_hold', label: 'On Hold', color: 'amber' },
      { value: 'completed', label: 'Completed', color: 'emerald' },
    ],
    defaultValue: 'planning',
    isRequired: true,
    isListVisible: true,
    sortOrder: 1,
  },
  {
    id: 'proj_lead',
    dataTypeId: 'projects',
    name: 'Project Lead',
    type: 'text',
    defaultValue: 'Alex Carter',
    isRequired: false,
    isListVisible: true,
    sortOrder: 2,
  },
  {
    id: 'proj_budget',
    dataTypeId: 'projects',
    name: 'Budget ($)',
    type: 'currency',
    defaultValue: 15000,
    isListVisible: true,
    sortOrder: 3,
  },
  {
    id: 'proj_target_date',
    dataTypeId: 'projects',
    name: 'Target Launch',
    type: 'date',
    defaultValue: '2026-09-30',
    isListVisible: true,
    sortOrder: 4,
  },
  {
    id: 'proj_summary',
    dataTypeId: 'projects',
    name: 'Executive Summary',
    type: 'markdown',
    defaultValue: '',
    isListVisible: false,
    sortOrder: 5,
  },

  // --- Tasks Fields ---
  {
    id: 'task_status',
    dataTypeId: 'tasks',
    name: 'Status',
    type: 'select',
    options: [
      { value: 'todo', label: 'To Do', color: 'slate' },
      { value: 'in_progress', label: 'In Progress', color: 'blue' },
      { value: 'review', label: 'In Review', color: 'purple' },
      { value: 'done', label: 'Done', color: 'emerald' },
    ],
    defaultValue: 'todo',
    isRequired: true,
    isListVisible: true,
    sortOrder: 1,
  },
  {
    id: 'task_priority',
    dataTypeId: 'tasks',
    name: 'Priority',
    type: 'select',
    options: [
      { value: 'low', label: 'Low', color: 'slate' },
      { value: 'medium', label: 'Medium', color: 'sky' },
      { value: 'high', label: 'High', color: 'amber' },
      { value: 'urgent', label: 'Urgent', color: 'rose' },
    ],
    defaultValue: 'medium',
    isRequired: false,
    isListVisible: true,
    sortOrder: 2,
  },
  {
    id: 'task_project_rel',
    dataTypeId: 'tasks',
    name: 'Associated Project',
    type: 'relationship',
    relationshipConfig: {
      targetTypeId: 'projects',
      relationType: 'many-to-one',
    },
    isRequired: false,
    isListVisible: true,
    sortOrder: 3,
  },
  {
    id: 'task_due_date',
    dataTypeId: 'tasks',
    name: 'Due Date',
    type: 'date',
    defaultValue: '',
    isListVisible: true,
    sortOrder: 4,
  },
  {
    id: 'task_estimated_hours',
    dataTypeId: 'tasks',
    name: 'Est. Hours',
    type: 'number',
    defaultValue: 2,
    isListVisible: true,
    sortOrder: 5,
  },
  {
    id: 'task_tags',
    dataTypeId: 'tasks',
    name: 'Tags',
    type: 'multiselect',
    options: [
      { value: 'frontend', label: 'Frontend', color: 'indigo' },
      { value: 'backend', label: 'Backend', color: 'emerald' },
      { value: 'database', label: 'Database', color: 'amber' },
      { value: 'devops', label: 'DevOps', color: 'rose' },
      { value: 'vps', label: 'VPS', color: 'sky' },
    ],
    defaultValue: [],
    isListVisible: true,
    sortOrder: 6,
  },
  {
    id: 'task_notes',
    dataTypeId: 'tasks',
    name: 'Checklist & Notes',
    type: 'markdown',
    defaultValue: '',
    isListVisible: false,
    sortOrder: 7,
  },

  // --- Notes Fields ---
  {
    id: 'note_content',
    dataTypeId: 'notes',
    name: 'Note Body',
    type: 'markdown',
    defaultValue: '',
    isListVisible: false,
    sortOrder: 1,
  },
  {
    id: 'note_project_rel',
    dataTypeId: 'notes',
    name: 'Associated Project',
    type: 'relationship',
    relationshipConfig: {
      targetTypeId: 'projects',
      relationType: 'many-to-one',
    },
    isRequired: false,
    isListVisible: true,
    sortOrder: 2,
  },
  {
    id: 'note_category',
    dataTypeId: 'notes',
    name: 'Category',
    type: 'select',
    options: [
      { value: 'meeting', label: 'Meeting Minute', color: 'purple' },
      { value: 'idea', label: 'Quick Idea', color: 'amber' },
      { value: 'architecture', label: 'Architecture Doc', color: 'blue' },
      { value: 'sop', label: 'Standard Procedure', color: 'emerald' },
    ],
    defaultValue: 'idea',
    isListVisible: true,
    sortOrder: 3,
  },
  {
    id: 'note_due_date',
    dataTypeId: 'notes',
    name: 'Action Due Date',
    type: 'date',
    defaultValue: '',
    isListVisible: true,
    sortOrder: 4,
  },
  {
    id: 'note_recurring',
    dataTypeId: 'notes',
    name: 'Recurring Reminder',
    type: 'select',
    options: [
      { value: 'none', label: 'None', color: 'slate' },
      { value: 'daily', label: 'Daily Standup', color: 'sky' },
      { value: 'weekly', label: 'Weekly Sync', color: 'indigo' },
      { value: 'monthly', label: 'Monthly Review', color: 'purple' },
    ],
    defaultValue: 'none',
    isListVisible: true,
    sortOrder: 5,
  },
  {
    id: 'note_is_pinned',
    dataTypeId: 'notes',
    name: 'Pinned to Top',
    type: 'boolean',
    defaultValue: false,
    isListVisible: true,
    sortOrder: 6,
  },

  // --- Events Fields ---
  {
    id: 'event_date',
    dataTypeId: 'events',
    name: 'Event Time',
    type: 'datetime',
    defaultValue: '2026-09-01T10:00',
    isRequired: true,
    isListVisible: true,
    sortOrder: 1,
  },
  {
    id: 'event_location',
    dataTypeId: 'events',
    name: 'Location / Link',
    type: 'url',
    defaultValue: 'https://meet.google.com/xyz',
    isListVisible: true,
    sortOrder: 2,
  },
  {
    id: 'event_project_rel',
    dataTypeId: 'events',
    name: 'Related Project',
    type: 'relationship',
    relationshipConfig: {
      targetTypeId: 'projects',
      relationType: 'many-to-one',
    },
    isListVisible: true,
    sortOrder: 3,
  },
];

export const INITIAL_TEMPLATES: ObjectTemplate[] = [
  // Notes Templates
  {
    id: 'tmpl_quick_note',
    dataTypeId: 'notes',
    name: 'Quick One-Liner Note',
    description: 'Fast, frictionless scratchpad for quick thoughts and snippets.',
    icon: 'Zap',
    defaultValues: {
      note_category: 'idea',
      note_is_pinned: false,
      note_recurring: 'none',
      note_content: '- Captured thought: ',
    },
    isDefault: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'tmpl_meeting_note',
    dataTypeId: 'notes',
    name: 'Meeting Minute with Action Items & Due Date',
    description: 'Structured template linked to a Project with agenda, attendees, due dates & recurring reminder.',
    icon: 'Users',
    defaultValues: {
      note_category: 'meeting',
      note_recurring: 'weekly',
      note_due_date: '2026-09-10',
      note_is_pinned: true,
      note_content: `### 📋 Meeting Objectives
- Discuss VPS deployment architecture and MySQL custom schema engine.

### 👥 Attendees
- Engineering Lead, Frontend Developer, DevOps Engineer

### ⚡ Decisions & Outcomes
1. Implement extensible EAV + dynamic schema table layer in MySQL.
2. Provide clean REST API endpoints for LAMP & Docker self-hosting.

### 🎯 Follow-up Action Items
- [ ] Configure Apache VirtualHost and SSL on VPS
- [ ] Test MySQL schema migration scripts with sample data`,
    },
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'tmpl_arch_doc',
    dataTypeId: 'notes',
    name: 'Technical Architecture Specification',
    description: 'Detailed system design document with data models and endpoints.',
    icon: 'Cpu',
    defaultValues: {
      note_category: 'architecture',
      note_is_pinned: true,
      note_recurring: 'none',
      note_content: `## 🏗️ System Architecture
### Overview
Modular backend exposing dynamic schema metadata and JSON-based polymorphic record models.

### Endpoints
- \`GET /api/v1/data-types\`
- \`POST /api/v1/records\`
- \`GET /api/v1/relationships\``,
    },
    createdAt: '2026-01-01T00:00:00Z',
  },

  // Tasks Templates
  {
    id: 'tmpl_quick_task',
    dataTypeId: 'tasks',
    name: 'Simple Action Item',
    description: 'Quick task with status and priority.',
    icon: 'Check',
    defaultValues: {
      task_status: 'todo',
      task_priority: 'medium',
      task_estimated_hours: 1,
      task_tags: ['frontend'],
    },
    isDefault: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'tmpl_sprint_task',
    dataTypeId: 'tasks',
    name: 'Sprint Task (Due Date & Project Link)',
    description: 'Full sprint item with effort estimation, project relation, and technical checklist.',
    icon: 'Layers',
    defaultValues: {
      task_status: 'in_progress',
      task_priority: 'high',
      task_due_date: '2026-09-15',
      task_estimated_hours: 4,
      task_tags: ['backend', 'vps'],
      task_notes: `#### Implementation Steps:
1. Define PDO connection class with retry logic
2. Implement prepared statements for \`data_types\` table
3. Setup CORS headers and JSON response formatting`,
    },
    createdAt: '2026-01-01T00:00:00Z',
  },

  // Projects Templates
  {
    id: 'tmpl_standard_proj',
    dataTypeId: 'projects',
    name: 'Standard Software Project',
    description: 'Complete project tracking with milestones, budget, and executive summary.',
    icon: 'Briefcase',
    defaultValues: {
      proj_status: 'in_progress',
      proj_lead: 'Engineering Team',
      proj_budget: 20000,
      proj_target_date: '2026-10-31',
      proj_summary: `### Project Goals
Build and deploy a self-hosted modular workspace engine on Ubuntu VPS with LAMP stack.`,
    },
    isDefault: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
];

export const INITIAL_RECORDS: DataRecord[] = [
  // Projects
  {
    id: 'rec_proj_1',
    dataTypeId: 'projects',
    templateId: 'tmpl_standard_proj',
    title: 'VPS Self-Hosted Workspace Platform',
    fields: {
      proj_status: 'in_progress',
      proj_lead: 'Alex Carter',
      proj_budget: 18500,
      proj_target_date: '2026-10-15',
      proj_summary: 'Deploy modular Notes, Tasks, and Project manager on VPS with PHP PDO API and MySQL relational custom fields.',
    },
    comments: [
      {
        id: 'cmt_proj1_1',
        recordId: 'rec_proj_1',
        authorName: 'Alex Carter',
        authorEmail: 'alex.carter@example.com',
        content: 'Server setup on Ubuntu 24.04 VPS initialized with PHP 8.3 & MySQL 8.0. Tested PDO connection pooling.',
        createdAt: '2026-08-21T11:30:00Z',
      },
      {
        id: 'cmt_proj1_2',
        recordId: 'rec_proj_1',
        authorName: 'Devon Vance',
        authorEmail: 'devon.v@example.com',
        content: 'Increased estimated budget to $18,500 to account for SSL certs, automated snapshot backups, and high-availability domain routing.',
        createdAt: '2026-08-23T08:00:00Z',
      },
    ],
    revisions: [
      {
        id: 'rev_proj1_1',
        recordId: 'rec_proj_1',
        revisionNumber: 1,
        title: 'VPS Self-Hosted Workspace Platform',
        fields: {
          proj_status: 'planning',
          proj_lead: 'Alex Carter',
          proj_budget: 15000,
          proj_target_date: '2026-09-30',
          proj_summary: 'Initial architecture concept for self-hosted LAMP stack.',
        },
        author: 'Alex Carter',
        reason: 'Initial creation & scope draft',
        createdAt: '2026-08-20T10:00:00Z',
      },
      {
        id: 'rev_proj1_2',
        recordId: 'rec_proj_1',
        revisionNumber: 2,
        title: 'VPS Self-Hosted Workspace Platform',
        fields: {
          proj_status: 'in_progress',
          proj_lead: 'Alex Carter',
          proj_budget: 18500,
          proj_target_date: '2026-10-15',
          proj_summary: 'Deploy modular Notes, Tasks, and Project manager on VPS with PHP PDO API and MySQL relational custom fields.',
        },
        author: 'Devon Vance',
        reason: 'Budget adjustment & timeline extension to October',
        createdAt: '2026-08-23T08:00:00Z',
        changes: [
          {
            fieldId: 'proj_status',
            fieldName: 'Status',
            oldValue: 'planning',
            newValue: 'in_progress',
          },
          {
            fieldId: 'proj_budget',
            fieldName: 'Budget ($)',
            oldValue: 15000,
            newValue: 18500,
          },
          {
            fieldId: 'proj_target_date',
            fieldName: 'Target Launch',
            oldValue: '2026-09-30',
            newValue: '2026-10-15',
          },
        ],
      },
    ],
    fieldHistory: [
      {
        id: 'fh_proj1_1',
        recordId: 'rec_proj_1',
        fieldId: 'proj_status',
        fieldName: 'Status',
        oldValue: 'planning',
        newValue: 'in_progress',
        author: 'Devon Vance',
        timestamp: '2026-08-23T08:00:00Z',
      },
      {
        id: 'fh_proj1_2',
        recordId: 'rec_proj_1',
        fieldId: 'proj_budget',
        fieldName: 'Budget ($)',
        oldValue: 15000,
        newValue: 18500,
        author: 'Devon Vance',
        timestamp: '2026-08-23T08:00:00Z',
      },
      {
        id: 'fh_proj1_3',
        recordId: 'rec_proj_1',
        fieldId: 'proj_target_date',
        fieldName: 'Target Launch',
        oldValue: '2026-09-30',
        newValue: '2026-10-15',
        author: 'Alex Carter',
        timestamp: '2026-08-22T17:15:00Z',
      },
    ],
    createdAt: '2026-08-20T10:00:00Z',
    updatedAt: '2026-08-23T08:00:00Z',
  },
  {
    id: 'rec_proj_2',
    dataTypeId: 'projects',
    templateId: 'tmpl_standard_proj',
    title: 'Mobile Companion App & Offline Sync',
    fields: {
      proj_status: 'planning',
      proj_lead: 'Devon Vance',
      proj_budget: 12000,
      proj_target_date: '2026-12-01',
      proj_summary: 'Lightweight PWA and mobile companion syncing directly to VPS REST API.',
    },
    comments: [],
    revisions: [
      {
        id: 'rev_proj2_1',
        recordId: 'rec_proj_2',
        revisionNumber: 1,
        title: 'Mobile Companion App & Offline Sync',
        fields: {
          proj_status: 'planning',
          proj_lead: 'Devon Vance',
          proj_budget: 10000,
          proj_target_date: '2026-11-15',
          proj_summary: 'PWA mobile client for workspace.',
        },
        author: 'Devon Vance',
        reason: 'Initial milestone creation',
        createdAt: '2026-08-21T14:30:00Z',
      },
    ],
    fieldHistory: [
      {
        id: 'fh_proj2_1',
        recordId: 'rec_proj_2',
        fieldId: 'proj_budget',
        fieldName: 'Budget ($)',
        oldValue: 10000,
        newValue: 12000,
        author: 'Admin User',
        timestamp: '2026-08-22T11:00:00Z',
      },
    ],
    createdAt: '2026-08-21T14:30:00Z',
    updatedAt: '2026-08-22T11:00:00Z',
  },

  // Tasks
  {
    id: 'rec_task_1',
    dataTypeId: 'tasks',
    templateId: 'tmpl_sprint_task',
    title: 'Design MySQL dynamic schema DDL and migrations',
    fields: {
      task_status: 'done',
      task_priority: 'urgent',
      task_project_rel: 'rec_proj_1',
      task_due_date: '2026-08-25',
      task_estimated_hours: 6,
      task_tags: ['database', 'backend'],
      task_notes: 'Created normalized schema for data_types, custom_fields, templates, records, and relationships.',
    },
    comments: [
      {
        id: 'cmt_task1_1',
        recordId: 'rec_task_1',
        authorName: 'Alex Carter',
        authorEmail: 'alex.carter@example.com',
        content: 'Completed the migration SQL script. Tested indexing on `data_type_id` and foreign key cascades on deletion.',
        createdAt: '2026-08-22T14:20:00Z',
      },
      {
        id: 'cmt_task1_2',
        recordId: 'rec_task_1',
        authorName: 'Admin',
        authorEmail: 'admin@nuneztracker.com',
        content: 'Great progress. All automated unit tests passed on Ubuntu 24.04.',
        createdAt: '2026-08-22T16:00:00Z',
      },
    ],
    createdAt: '2026-08-21T09:00:00Z',
    updatedAt: '2026-08-22T16:00:00Z',
  },
  {
    id: 'rec_task_2',
    dataTypeId: 'tasks',
    templateId: 'tmpl_sprint_task',
    title: 'Implement PHP REST API endpoints for custom data types',
    fields: {
      task_status: 'in_progress',
      task_priority: 'high',
      task_project_rel: 'rec_proj_1',
      task_due_date: '2026-08-28',
      task_estimated_hours: 8,
      task_tags: ['backend', 'vps'],
      task_notes: 'Created router and controller classes supporting custom field validation and template pre-filling.',
    },
    comments: [
      {
        id: 'cmt_task2_1',
        recordId: 'rec_task_2',
        authorName: 'Devon Vance',
        authorEmail: 'devon.v@example.com',
        content: 'Ensure CORS headers and JSON payload parser handle null custom field options gracefully.',
        createdAt: '2026-08-23T08:15:00Z',
      },
    ],
    createdAt: '2026-08-22T10:15:00Z',
    updatedAt: '2026-08-23T08:30:00Z',
  },
  {
    id: 'rec_task_3',
    dataTypeId: 'tasks',
    templateId: 'tmpl_quick_task',
    title: 'Configure Apache virtual host and mod_rewrite on VPS',
    fields: {
      task_status: 'todo',
      task_priority: 'medium',
      task_project_rel: 'rec_proj_1',
      task_due_date: '2026-09-02',
      task_estimated_hours: 2,
      task_tags: ['devops', 'vps'],
      task_notes: 'Setup .htaccess with SPA fallback and API routing.',
    },
    createdAt: '2026-08-22T11:00:00Z',
    updatedAt: '2026-08-22T11:00:00Z',
  },
  {
    id: 'rec_task_4',
    dataTypeId: 'tasks',
    templateId: 'tmpl_quick_task',
    title: 'Build interactive Relationship Graph Explorer',
    fields: {
      task_status: 'in_progress',
      task_priority: 'high',
      task_project_rel: 'rec_proj_1',
      task_due_date: '2026-08-29',
      task_estimated_hours: 5,
      task_tags: ['frontend'],
      task_notes: 'Visual graph rendering cross-entity links between Projects, Tasks, and Notes.',
    },
    createdAt: '2026-08-22T15:00:00Z',
    updatedAt: '2026-08-23T07:45:00Z',
  },

  // Notes
  {
    id: 'rec_note_1',
    dataTypeId: 'notes',
    templateId: 'tmpl_meeting_note',
    title: 'Sprint Planning: Dynamic Fields & LAMP Stack Setup',
    fields: {
      note_category: 'meeting',
      note_project_rel: 'rec_proj_1',
      note_due_date: '2026-08-30',
      note_recurring: 'weekly',
      note_is_pinned: true,
      note_content: `### 🎯 Sprint Goals
- Enable user-customizable schema from the frontend UI.
- Support instant field creation: Relationship, Select, Date, Markdown, Currency.
- Provide exportable PHP codebase + Docker/LAMP setup for self-hosting.

### 📌 Key Decisions
- Use JSON/EAV column in MySQL \`records\` table with indexed relation joins in \`record_relationships\`.
- Keep API contract clean so frontend works identically against PHP backend and Express server.`,
    },
    createdAt: '2026-08-22T08:00:00Z',
    updatedAt: '2026-08-23T08:15:00Z',
  },
  {
    id: 'rec_note_2',
    dataTypeId: 'notes',
    templateId: 'tmpl_quick_note',
    title: 'Idea: Auto-tagging and deep roadmap generator with Gemini AI',
    fields: {
      note_category: 'idea',
      note_project_rel: 'rec_proj_1',
      note_due_date: '',
      note_recurring: 'none',
      note_is_pinned: false,
      note_content: '- Users can click "Decompose with AI" to turn unstructured meeting notes into linked Tasks and Project milestones automatically.',
    },
    createdAt: '2026-08-22T14:20:00Z',
    updatedAt: '2026-08-22T14:20:00Z',
  },
  {
    id: 'rec_note_3',
    dataTypeId: 'notes',
    templateId: 'tmpl_arch_doc',
    title: 'Extensible Data Layer Specification',
    fields: {
      note_category: 'architecture',
      note_project_rel: 'rec_proj_1',
      note_due_date: '',
      note_recurring: 'none',
      note_is_pinned: true,
      note_content: `### 🏛️ Relational Data Engine Architecture
1. **Data Types (\`data_types\`)**: Define entities (Tasks, Notes, Projects, Events, Tickets).
2. **Custom Fields (\`custom_fields\`)**: Add polymorphic fields (Type, Options, Relationship Targets).
3. **Templates (\`templates\`)**: Prefill field states (e.g. Quick Note vs Meeting Minute).
4. **Records (\`records\`)**: Store records with dynamic values and timestamps.
5. **Relationships (\`record_relationships\`)**: Bi-directional graph connections across types.`,
    },
    createdAt: '2026-08-21T18:00:00Z',
    updatedAt: '2026-08-23T06:30:00Z',
  },

  // Events
  {
    id: 'rec_event_1',
    dataTypeId: 'events',
    title: 'VPS Deployment Live Demo & Smoke Test',
    fields: {
      event_date: '2026-09-01T15:00',
      event_location: 'https://meet.google.com/demo-vps',
      event_project_rel: 'rec_proj_1',
    },
    createdAt: '2026-08-22T12:00:00Z',
    updatedAt: '2026-08-22T12:00:00Z',
  },
];

export const INITIAL_RELATIONSHIPS: RecordRelationship[] = [
  {
    id: 'rel_1',
    sourceRecordId: 'rec_task_1',
    sourceTypeId: 'tasks',
    targetRecordId: 'rec_proj_1',
    targetTypeId: 'projects',
    fieldId: 'task_project_rel',
    createdAt: '2026-08-21T09:00:00Z',
  },
  {
    id: 'rel_2',
    sourceRecordId: 'rec_task_2',
    sourceTypeId: 'tasks',
    targetRecordId: 'rec_proj_1',
    targetTypeId: 'projects',
    fieldId: 'task_project_rel',
    createdAt: '2026-08-22T10:15:00Z',
  },
  {
    id: 'rel_3',
    sourceRecordId: 'rec_task_3',
    sourceTypeId: 'tasks',
    targetRecordId: 'rec_proj_1',
    targetTypeId: 'projects',
    fieldId: 'task_project_rel',
    createdAt: '2026-08-22T11:00:00Z',
  },
  {
    id: 'rel_4',
    sourceRecordId: 'rec_task_4',
    sourceTypeId: 'tasks',
    targetRecordId: 'rec_proj_1',
    targetTypeId: 'projects',
    fieldId: 'task_project_rel',
    createdAt: '2026-08-22T15:00:00Z',
  },
  {
    id: 'rel_5',
    sourceRecordId: 'rec_note_1',
    sourceTypeId: 'notes',
    targetRecordId: 'rec_proj_1',
    targetTypeId: 'projects',
    fieldId: 'note_project_rel',
    createdAt: '2026-08-22T08:00:00Z',
  },
  {
    id: 'rel_6',
    sourceRecordId: 'rec_note_2',
    sourceTypeId: 'notes',
    targetRecordId: 'rec_proj_1',
    targetTypeId: 'projects',
    fieldId: 'note_project_rel',
    createdAt: '2026-08-22T14:20:00Z',
  },
  {
    id: 'rel_7',
    sourceRecordId: 'rec_note_3',
    sourceTypeId: 'notes',
    targetRecordId: 'rec_proj_1',
    targetTypeId: 'projects',
    fieldId: 'note_project_rel',
    createdAt: '2026-08-21T18:00:00Z',
  },
  {
    id: 'rel_8',
    sourceRecordId: 'rec_event_1',
    sourceTypeId: 'events',
    targetRecordId: 'rec_proj_1',
    targetTypeId: 'projects',
    fieldId: 'event_project_rel',
    createdAt: '2026-08-22T12:00:00Z',
  },
];
