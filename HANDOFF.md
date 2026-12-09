# NunezTracker — Application Architecture & Android Porting Handoff

## 1. Core Concept & Product Vision

**NunezTracker** is a modular, extensible personal and team workspace engine built around a **dynamic schema and relational data-entry core**.

Instead of hardcoding separate database tables, APIs, and UI forms for "Notes", "Tasks", "Projects", or "Events", the application treats **every workspace object as a polymorphic `DataRecord` governed by user-editable metadata**:

1. Users define **Data Types** (e.g., Projects, Tasks, Notes, Events, Inventory Items, Books, Workouts).
2. Each Data Type owns an ordered list of **Custom Fields** across 12 strongly typed primitives—including **Relationship fields** that link records across any Data Types.
3. Each Data Type can have reusable **Object Templates** that pre-populate field values for rapid capture (e.g., *Quick One-Liner Note* vs. *Meeting Minute with Action Items*).
4. Creating or editing any record renders a **schema-driven dynamic form** automatically—no per-entity UI code required.
5. Saving a record automatically materializes its relationship fields into a **bidirectional graph edge table**, captures **full snapshot revisions** and **per-field audit diffs** (when enabled on the Data Type), and projects the record across multiple views (Table, Board, List, Calendar, Relationship Graph).

For the new **Android application**, porting this 5-entity dynamic schema & relational data-entry core gives you a future-proof engine that can run offline-first on-device (via Room/SQLite) and optionally sync directly with the existing REST API (`/api/v1/*`, compatible with both the Node/Express prototype and the self-hosted PHP + MySQL LAMP backend).

---

## 2. The 5-Pillar Core Architecture

```
┌──────────────────┐         1 : N          ┌──────────────────┐
│    DataType      │───────────────────────▶│   CustomField    │
│ (Entity Schema)  │                        │ (12 Field Types) │
└────────┬─────────┘                        └────────┬─────────┘
         │ 1 : N                                     │ defines keys in
         ▼                                           ▼
┌──────────────────┐   optional   ┌────────────────────────────┐
│  ObjectTemplate  │┄┄┄┄┄┄┄┄┄┄┄┄┄▶│         DataRecord         │
│ (Default Values) │              │ title + fields (JSON map)  │
└──────────────────┘              │ + comments, revisions,     │
                                  │   fieldHistory             │
                                  └─────────────┬──────────────┘
                                                │ materialized on save
                                                ▼
                                  ┌────────────────────────────┐
                                  │     RecordRelationship     │
                                  │ sourceRecord → targetRecord│
                                  │ (bidirectional graph edges)│
                                  └────────────────────────────┘
```

### Core Design Principles
- **Hybrid Relational + JSON (Polymorphic Document) Storage**: Structural entities (`data_types`, `custom_fields`, `templates`, `records`, `record_relationships`) live in normalized relational tables with cascading foreign keys, while per-record custom attributes live in a JSON map (`record.fields`) keyed by `CustomField.id`.
- **Single Source of Truth for Links**: Users edit links inside normal `relationship` fields on a record; on every create/update/delete, the engine reconciles (`syncRecordRelationships`) the `record_relationships` edge table so incoming ("child records") and outgoing ("references") lookups are O(1)/indexed without scanning JSON blobs.
- **Read vs. Edit Separation**: Clicking a record opens a rich, read-only **View Record** screen (formatted attributes, rendered Markdown, Linked Content grouped by type, Cross-Entity Graph, Revisions/History, and Comments). Editing transitions to the **Dynamic Form Editor**.
- **Feature Flags Per Data Type**: Capabilities like Comments, Full Snapshot Revisions, and Per-Field Change Tracking are toggled independently on each `DataType`.

---

## 3. Complete Data Model Specification

### 3.1 Supported Field Types (`FieldType`)
Every `CustomField` uses one of 12 primitive types:

| `FieldType` | Stored JSON Value Type | Description |
| :--- | :--- | :--- |
| `text` | `String` | Single-line plain text |
| `number` | `Number` (`Double` / `Int`) | Numeric value (e.g., estimated hours) |
| `currency` | `Number` | Monetary value formatted with currency symbol |
| `date` | `String` (`YYYY-MM-DD`) | Calendar date |
| `datetime` | `String` (`YYYY-MM-DDTHH:mm`) | Date + time (ISO local or UTC) |
| `boolean` | `Boolean` | True / False toggle |
| `select` | `String` (option `value`) | Single choice from `FieldOption[]` |
| `multiselect` | `Array<String>` (option `value`s) | Multiple choices / tags from `FieldOption[]` |
| `markdown` | `String` | Long-form Markdown text with live preview |
| `relationship` | `String` or `Array<String>` (target `DataRecord.id`) | Foreign-key link(s) to another Data Type's records |
| `email` | `String` | Email address (`mailto:` action in View mode) |
| `url` | `String` | Web/meeting link (clickable external link in View mode) |

### 3.2 Entity Definitions

#### `DataType`
Defines a user-creatable or system entity type.
- `id: String` — Slug identifier (e.g., `"projects"`, `"tasks"`, `"notes"`, `"events"`, or generated slug for custom types)
- `name: String` — Plural display name (e.g., `"Projects"`)
- `singularName: String` — Singular display name (e.g., `"Project"`)
- `description: String`
- `icon: String` — Icon key (e.g., `"FolderKanban"`, `"CheckSquare"`, `"FileText"`, `"Calendar"`)
- `color: String` — Theme token (`"indigo"`, `"emerald"`, `"amber"`, `"rose"`, `"sky"`, `"purple"`, `"teal"`)
- `isSystem: Boolean` — Protects built-in types from deletion
- `enableComments: Boolean` (default `true`) — Enables comment thread on records of this type
- `enableRecordHistory: Boolean` (default `true`) — Enables WordPress-style full snapshot revisions
- `enableFieldHistory: Boolean` (default `true`) — Enables granular per-field change audit log
- `createdAt: String` (ISO-8601), `updatedAt: String` (ISO-8601)

#### `CustomField`
Defines a dynamic attribute belonging to a `DataType`.
- `id: String` — Unique field key (used as key inside `DataRecord.fields`)
- `dataTypeId: String` — FK → `DataType.id` (`ON DELETE CASCADE`)
- `name: String` — Display label
- `type: FieldType`
- `description: String?` — Optional helper text
- `options: List<FieldOption>?` — Used when `type` is `select` or `multiselect`: `{ value, label, color? }`
- `relationshipConfig: RelationshipConfig?` — Used when `type == "relationship"`:
  - `targetTypeId: String` — Target `DataType.id` (e.g., `"projects"`)
  - `relationType: "one-to-one" | "many-to-one" | "one-to-many" | "many-to-many"`
  - `inverseFieldId: String?` — Optional paired field on the target type
- `defaultValue: Any?` — Default value when creating a new record
- `isRequired: Boolean` — Enforces validation on save
- `isListVisible: Boolean` — Controls whether the field appears as a column/preview badge in list & table views
- `sortOrder: Int` — Controls deterministic rendering order in forms and tables

#### `ObjectTemplate`
Predefined starting values for rapid record creation.
- `id: String`
- `dataTypeId: String` — FK → `DataType.id` (`ON DELETE CASCADE`)
- `name: String` — e.g., `"Meeting Minute with Action Items"`
- `description: String`
- `icon: String`
- `defaultValues: Map<String, Any>` — Map of `CustomField.id -> value`
- `isDefault: Boolean` — Only one template per `dataTypeId` should be `true`
- `createdAt: String`

#### `DataRecord`
An instance of any `DataType`.
- `id: String` — e.g., `"rec_task_..."` or UUID
- `dataTypeId: String` — FK → `DataType.id` (`ON DELETE CASCADE`)
- `templateId: String?` — FK → `ObjectTemplate.id` (`ON DELETE SET NULL`)
- `title: String` — Mandatory primary display title shared by every record across all types
- `fields: Map<String, Any?>` — Dynamic values keyed by `CustomField.id`
- `comments: List<RecordComment>` — Optional embedded or child-table comments (`id, recordId, authorName, authorEmail?, authorAvatar?, content, createdAt, updatedAt?`)
- `revisions: List<RecordRevision>` — Full snapshots (`id, recordId, revisionNumber, title, fields, author, reason?, createdAt, changes?`)
- `fieldHistory: List<FieldHistoryItem>` — Granular diffs (`id, recordId, fieldId, fieldName, oldValue, newValue, author, timestamp`)
- `isArchived: Boolean` (default `false`)
- `createdAt: String`, `updatedAt: String`

#### `RecordRelationship`
Materialized directed edge connecting two `DataRecord` instances.
- `id: String`
- `sourceRecordId: String` — FK → `DataRecord.id` (`ON DELETE CASCADE`)
- `sourceTypeId: String` — Denormalized `DataType.id` of source for fast grouping/filtering
- `targetRecordId: String` — FK → `DataRecord.id` (`ON DELETE CASCADE`)
- `targetTypeId: String` — Denormalized `DataType.id` of target
- `fieldId: String` — The `CustomField.id` that produced this edge (e.g., `"task_project_rel"`)
- `createdAt: String`

---

## 4. Core Behavioral Engines (Must-Have Logic for Android)

### 4.1 Dynamic Form Hydration & Validation
When opening the **Create Record** form for a given `dataTypeId` (and optional `templateId`):
1. Fetch all `CustomField` entries for `dataTypeId`, sorted ascending by `sortOrder`.
2. Resolve the active `ObjectTemplate`:
   - Use explicitly chosen `templateId`, else fall back to the template where `isDefault == true`, else the first template for that type (or none).
3. Initialize the mutable `fields` map for each field `f` in priority order:
   1. `template.defaultValues[f.id]` (if defined)
   2. `f.defaultValue` (if defined)
   3. Type-safe empty fallback: `emptyList()` for `multiselect`, `false` for `boolean`, `""` / `null` for others.
4. **Switching templates mid-edit**: Merge `template.defaultValues` over the current `fields` map (`fields + template.defaultValues`) without erasing unrelated values the user already entered.
5. **Validation on Save**:
   - `title.trim()` is always required.
   - Any `CustomField` with `isRequired == true` must have a non-empty value.
   - `number` / `currency` inputs must parse cleanly as numeric values; `email` and `url` should validate format softly.

### 4.2 Relationship Materialization (`syncRecordRelationships`)
Every time a `DataRecord` is **created** or **updated**:
1. Delete all existing `RecordRelationship` rows where `sourceRecordId == record.id`.
2. Query all `CustomField` definitions where `dataTypeId == record.dataTypeId && type == "relationship"`.
3. For each relationship field `cf`:
   - Read `val = record.fields[cf.id]`. Skip if null/blank.
   - Normalize `targetIds` as a list (supports both single-string `many-to-one`/`one-to-one` and string-array `one-to-many`/`many-to-many`).
   - For each `targetId` in `targetIds`, insert a `RecordRelationship` row with `sourceRecordId = record.id`, `sourceTypeId = record.dataTypeId`, `targetRecordId = targetId`, `targetTypeId = cf.relationshipConfig.targetTypeId`, `fieldId = cf.id`.
4. **Cascade rules**:
   - Deleting a `DataRecord` deletes all `RecordRelationship` rows where `sourceRecordId == id || targetRecordId == id`.
   - Deleting a `CustomField` removes that key from `record.fields` across all records of that type and deletes `RecordRelationship` rows where `fieldId == id`.
   - Deleting a non-system `DataType` cascades to its `CustomField`s, `ObjectTemplate`s, `DataRecord`s, and related `RecordRelationship`s.

### 4.3 Bidirectional Linked Content & Graph Projection
When viewing any record `R`:
- **Outgoing Links**: `relationships.filter { it.sourceRecordId == R.id }` → resolves `targetRecordId` (e.g., a Task pointing to its parent Project).
- **Incoming Links**: `relationships.filter { it.targetRecordId == R.id }` → resolves `sourceRecordId` (e.g., a Project discovering all child Tasks, Notes, and Events linked to it).
- Deduplicate by linked record ID (marking direction as `outgoing`, `incoming`, or `both`).
- **Linked Content Tab**: Group linked records by their `DataType` (with count badges, search, and type filter chips). Display rich preview cards rather than bare titles—pulling status, priority, category, date, hours/budget, location, tags, and a stripped-Markdown excerpt from the linked record's `fields`.
- **Cross-Entity Graph Tab**: Render `R` as the center node with linked records arranged radially in clusters by `DataType`, showing directed edges labeled by `fieldId`, tap-to-inspect bottom sheet/card, and tap-to-navigate into the linked record.

### 4.4 Snapshot Revisions & Per-Field Audit History
On every **Record Update** (`PUT /api/v1/records/:id` or local Room transaction):
1. Deep-copy `prevRecord` before mutating.
2. Compute `changedFields: List<FieldChange>`:
   - Compare `prevRecord.title` vs `newTitle` (logged as `fieldId = "__title"`, `fieldName = "Title"`).
   - Take the union of keys in `prevRecord.fields` and `newFields`; compare serialized values (deep equality for arrays/objects). For any difference, look up `fieldMeta.name` from `CustomField` and append `{ fieldId, fieldName, oldValue, newValue }`.
3. **Per-Field History** (if `dataType.enableFieldHistory != false` and `changedFields.isNotEmpty()`):
   - Prepend one `FieldHistoryItem` per changed field with `author`, `timestamp`, `oldValue`, and `newValue`.
4. **Full Snapshot Revisions** (if `dataType.enableRecordHistory != false` and `changedFields.isNotEmpty()`):
   - If `revisions` is currently empty, first save `prevRecord` as **Revision #1** (`reason = "Initial creation snapshot"`, `createdAt = prevRecord.createdAt`).
   - Append a new `RecordRevision` (`revisionNumber = revisions.size + 1`) containing a full snapshot of `newTitle`, `newFields`, `author`, `reason`, `createdAt`, and `changes`.
5. **Reviewing & Restoring Revisions**:
   - Provide a **Compare Revisions** screen supporting 2-way (Version A vs. Version B/Live) and 3-way (Version A vs. Version B vs. Live) field-by-field visual diffs highlighting modified fields.
   - **Restore Revision** executes a normal update with `title = revision.title`, `fields = revision.fields`, and `_reason = "Restored snapshot to Revision #N"`. This preserves comments, appends a new non-destructive revision, and re-runs `syncRecordRelationships`.

### 4.5 Schema Studio (Runtime Schema Authoring)
Users must be able to evolve the workspace schema from inside the app without migrations or code changes:
- Create/Edit/Delete custom `DataType`s (name, singular name, description, icon, color, and toggles for Comments / Record Revisions / Field History).
- Add/Edit/Reorder/Delete `CustomField`s on any Data Type—including configuring `select`/`multiselect` option lists (value, label, color) and `relationship` targets (`targetTypeId`, `relationType`).
- Create/Edit/Delete `ObjectTemplate`s and designate a default template per Data Type.
- Creating a new `DataType` automatically creates a `Standard <SingularName>` default template.

---

## 5. Multi-View Projections & Search

Because records are schema-driven, views discover how to render any `DataType` dynamically:

| View | Dynamic Projection Rule |
| :--- | :--- |
| **List / Cards** *(Primary on Android)* | Shows `title` plus fields where `isListVisible == true` (ordered by `sortOrder`), styled by `FieldType` (status pills, priority badges, formatted dates/currency, clickable relationship chips). |
| **Table** *(Tablet / Landscape)* | Sticky `title` column + dynamic columns for each `isListVisible` field. |
| **Kanban Board** | Groups records by the first `select` field on the Data Type (e.g., `Status`); moving a card updates that field and triggers history/revision logging. |
| **Calendar** | Places records on dates using the first `date` or `datetime` field on the Data Type. |
| **Graph** | Renders all `DataRecord` nodes and `RecordRelationship` edges across the workspace (or scoped to a single record inside the View Record screen). |

### Search & Predicate Filtering
The workspace search engine supports:
- **Predicate tokens**: `type:tasks`, `status:done`, `priority:high` (matches exact field ID or suffix `_${key}`).
- **Fuzzy multi-term matching**: Substring + Levenshtein distance scoring across `record.title`, all string/number/array values in `record.fields`, `ObjectTemplate`s, `DataType`s, and `CustomField` definitions.
- On Android, combine **SQLite FTS5** (for instant full-text prefix search across titles and flattened field text) with lightweight Kotlin predicate parsing (`key:value`).

---

## 6. REST API Contract (For Optional Backend / Self-Hosted Sync)

All endpoints return `{ "success": true, "data": ... }` (or `{ "success": false, "error": "..." }`).

| Resource | Endpoints | Notes |
| :--- | :--- | :--- |
| **Data Types** | `GET /api/v1/data-types`<br>`POST /api/v1/data-types`<br>`PUT /api/v1/data-types/:id`<br>`DELETE /api/v1/data-types/:id` | `POST` auto-creates a default template; `DELETE` rejects `isSystem == true` (`403`) and cascades. |
| **Custom Fields** | `GET /api/v1/fields?dataTypeId=...`<br>`POST /api/v1/fields`<br>`PUT /api/v1/fields/:id`<br>`DELETE /api/v1/fields/:id` | `DELETE` scrubs field keys from records and removes matching edges. |
| **Templates** | `GET /api/v1/templates?dataTypeId=...`<br>`POST /api/v1/templates`<br>`PUT /api/v1/templates/:id`<br>`DELETE /api/v1/templates/:id` | Setting `isDefault: true` clears `isDefault` on sibling templates of the same `dataTypeId`. |
| **Records** | `GET /api/v1/records?dataTypeId=...`<br>`GET /api/v1/records/:id`<br>`POST /api/v1/records`<br>`PUT /api/v1/records/:id`<br>`DELETE /api/v1/records/:id` | `POST`/`PUT` auto-run `syncRecordRelationships`; `PUT` accepts optional `_author` and `_reason` metadata and appends `revisions` + `fieldHistory`. |
| **Relationships** | `GET /api/v1/relationships` | Returns all materialized edges for client-side graph & Linked Content resolution. |
| **Workspace** | `GET /api/v1/stats`<br>`POST /api/v1/reset` | Entity counts and reset-to-seed utility. |

*(Optional AI endpoints also exist at `/api/ai/deep-plan`, `/api/ai/generate-schema`, `/api/ai/decompose-note`, and `/api/ai/fast-assist`, though the core dynamic schema & relational engine works 100% independently without AI.)*

---

## 7. Recommended Android Architecture (Kotlin + Jetpack Compose + Room)

### 7.1 Tech Stack
- **Language & UI**: Kotlin + Jetpack Compose + Material 3 (Adaptive layouts for phone & tablet/foldable)
- **Local Persistence (Offline-First)**: Room (SQLite) with `kotlinx.serialization` JSON TypeConverters
- **Dependency Injection & State**: Hilt (or Koin) + ViewModel + `StateFlow` / `Flow`
- **Networking (Optional Sync)**: Ktor Client or Retrofit + `WorkManager` background sync queue
- **Markdown**: `multiplatform-markdown-renderer` (Compose native) or Markwon

### 7.2 Room Database Schema Blueprint

Instead of embedding comments/revisions/history inside a huge JSON blob on `records` (as the in-memory prototype does), **normalize them into child Room tables on Android** so list queries stay fast and memory-light:

1. `data_types` — PK `id`
2. `custom_fields` — PK `id`, FK `dataTypeId` (`CASCADE`), `optionsJson`, `relationshipConfigJson`, `defaultValueJson`, `sortOrder`
3. `object_templates` — PK `id`, FK `dataTypeId` (`CASCADE`), `defaultValuesJson`, `isDefault`
4. `records` — PK `id`, FK `dataTypeId` (`CASCADE`), FK `templateId` (`SET NULL`), `title`, `fieldsJson` (`Map<String, JsonElement>`), `isArchived`, `createdAt`, `updatedAt`
5. `record_relationships` — PK `id`, FK `sourceRecordId` (`CASCADE`), FK `targetRecordId` (`CASCADE`), `sourceTypeId`, `targetTypeId`, `fieldId`, indexed on `sourceRecordId` and `targetRecordId`
6. `record_comments` — PK `id`, FK `recordId` (`CASCADE`), `authorName`, `content`, `createdAt`, `updatedAt`
7. `record_revisions` — PK `id`, FK `recordId` (`CASCADE`), `revisionNumber`, `title`, `fieldsJson`, `changesJson`, `author`, `reason`, `createdAt`
8. `field_history` — PK `id`, FK `recordId` (`CASCADE`), `fieldId`, `fieldName`, `oldValueJson`, `newValueJson`, `author`, `timestamp`
9. `records_fts` *(Optional FTS5 virtual table)* — Indexes `title` + flattened `fields` text for sub-millisecond search.

### 7.3 Suggested Kotlin Domain Value Representation
Avoid untyped `Any` in Kotlin UI state. Model dynamic field values with a sealed type:

```kotlin
sealed interface FieldValue {
    data class Text(val value: String) : FieldValue
    data class Number(val value: Double) : FieldValue
    data class Bool(val value: Boolean) : FieldValue
    data class StringList(val values: List<String>) : FieldValue // multiselect & multi-relationships
    data object Empty : FieldValue
}
```

Serialize/deserialize `Map<String, FieldValue>` cleanly to standard JSON primitives (`string`, `number`, `boolean`, `array`, `null`) so the wire format remains 100% compatible with the web app's `/api/v1/records` JSON contract.

### 7.4 Dynamic Form Renderer Mapping (Jetpack Compose / Material 3)

Build a single `DynamicFieldInput(field: CustomField, value: FieldValue, ...)` composable that switches on `field.type`:

| `FieldType` | Material 3 Compose Component |
| :--- | :--- |
| `text`, `email`, `url` | `OutlinedTextField` with matching `KeyboardType` (`Text`, `Email`, `Uri`) |
| `number`, `currency` | `OutlinedTextField` (`KeyboardType.Decimal`), currency prefix `"$"` |
| `boolean` | `ListItem` / Row with `Switch` |
| `date` | Read-only clickable `OutlinedTextField` opening Material 3 `DatePickerDialog` |
| `datetime` | Combined `DatePickerDialog` + `TimePicker` modal |
| `select` | `ExposedDropdownMenuBox` or bottom sheet radio picker showing colored option dots |
| `multiselect` | `FlowRow` of toggleable `FilterChip`s |
| `markdown` | Multi-line `OutlinedTextField` with an **Edit / Preview** segmented toggle |
| `relationship` | Searchable `ModalBottomSheet` picker listing records of `targetTypeId` (single-select for `one-to-one` / `many-to-one`; multi-select chips for `one-to-many` / `many-to-many`), with an inline "+ Create New `<TargetType>`" shortcut |

### 7.5 Mobile-First Screen Map
1. **Workspace Home / Drawer**: Navigation Drawer (or Bottom Bar + Type Switcher Sheet) listing *All Objects* + each `DataType` with live record count badge, plus quick access to **Schema Studio** and **Settings**.
2. **Records Feed Screen**: Top search bar + compact **View Switcher** chip (List, Board, Calendar, Graph) + FAB (`+ New <SingularName>`) with long-press or split menu to pick an `ObjectTemplate`.
3. **Record Detail Screen (Read-Only View)**: Full-screen view with tabs:
   - **Overview** (formatted attributes + rendered Markdown)
   - **Linked Content** (grouped by Data Type with rich attribute cards & type filter chips)
   - **Graph** (Compose `Canvas` radial node-link view centered on the active record with pan/zoom and tap-to-inspect bottom sheet)
   - **History** (snapshot revisions list + 2-way diff/restore screen + per-field timeline)
   - **Comments** (shown when `enableComments == true`)
4. **Record Editor Screen**: Full-screen modal/destination powered by `DynamicFieldInput`, template switcher bar, and sticky Save action that atomically updates record + relationships + revisions + field history inside a single Room `@Transaction`.
5. **Schema Studio Screen**: Manage Data Types, Custom Fields (with drag-to-reorder `sortOrder`, option editor, relationship target picker), and Object Templates.

---

## 8. Out-of-the-Box Seed Schema

Ship the Android app with the same 4 default `DataType`s so users immediately experience relational workflows:

| Data Type | System? | Key Custom Fields | Relationships |
| :--- | :---: | :--- | :--- |
| **Projects** (`projects`) | Yes | `Status` (select), `Project Lead` (text), `Budget ($)` (currency), `Target Launch` (date), `Executive Summary` (markdown) | Target of Tasks, Notes, Events |
| **Tasks** (`tasks`) | Yes | `Status` (select), `Priority` (select), `Associated Project` (relationship → `projects`), `Due Date` (date), `Est. Hours` (number), `Tags` (multiselect), `Checklist & Notes` (markdown) | `many-to-one` → `projects` |
| **Notes** (`notes`) | Yes | `Note Body` (markdown), `Associated Project` (relationship → `projects`), `Category` (select), `Action Due Date` (date), `Recurring Reminder` (select), `Pinned to Top` (boolean) | `many-to-one` → `projects` |
| **Events** (`events`) | No | `Event Time` (datetime), `Location / Link` (url), `Related Project` (relationship → `projects`) | `many-to-one` → `projects` |

Default Templates included: *Quick One-Liner Note*, *Meeting Minute with Action Items & Due Date*, *Technical Architecture Specification*, *Simple Action Item*, *Sprint Task*, and *Standard Software Project*.

---

## 9. Suggested Android Implementation Phases

1. **Phase 1 — Dynamic Schema & Storage Core**: Room database (`data_types`, `custom_fields`, `object_templates`, `records`, `record_relationships`), JSON TypeConverters, initial seed initializer, and transactional `RecordRepository` implementing `syncRecordRelationships` and cascade deletes.
2. **Phase 2 — Dynamic Form & Record CRUD**: `DynamicFieldInput` for all 12 `FieldType`s, template hydration/switching, searchable relationship picker bottom sheet, and List view of records per Data Type.
3. **Phase 3 — Schema Studio**: In-app CRUD for Data Types (with feature toggles), Custom Fields (options & relationship config), and Object Templates.
4. **Phase 4 — Rich Record Viewer & Relational Navigation**: Read-only Record Detail screen, **Linked Content** grouped by type with rich attribute previews, deep-linking between connected records, and comments.
5. **Phase 5 — Versioning & Audit Engine**: Automatic diff computation on record update, snapshot revisions, per-field history timeline, and visual revision comparison + restore.
6. **Phase 6 — Additional Views & Sync**: Kanban Board, Calendar, Compose `Canvas` Cross-Entity Graph, FTS5 + predicate search, and optional REST sync against `/api/v1/*` (Node or self-hosted PHP/MySQL server).

---

## 10. Reference Files in This Web Repository

If you need exact reference behavior while building the Android app, inspect these source files:
- `src/types.ts` — Canonical TypeScript interfaces for all entities and field types.
- `server.ts` — Reference CRUD logic, `syncRecordRelationships` (lines 276–301), and revision/per-field diff engine (lines 324–426).
- `src/data/initialData.ts` — Starter Data Types, Custom Fields, Templates, sample Records, and Relationships.
- `src/data/phpBackendBundle.ts` — Production MySQL DDL (`schema.sql`) and self-hosted PHP PDO API contract.
- `src/components/RecordDrawer.tsx` — Template hydration and dynamic form input rendering for all 12 field types.
- `src/components/ViewRecordModal.tsx` — Read-only detail view, Linked Content grouping/preview logic, and history/comments tabs.
- `src/components/RecordGraphTab.tsx` — Record-centered radial Cross-Entity Graph layout.
- `src/components/ReviewRevisionsModal.tsx` — 2-way and 3-way revision diff comparison & restore flow.
- `src/components/SchemaStudio.tsx` — Runtime Data Type, Field, and Template editor.
- `src/lib/searchIndexer.ts` — Predicate (`key:value`) + Levenshtein fuzzy search logic.
