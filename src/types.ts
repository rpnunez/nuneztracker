export type FieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'select'
  | 'multiselect'
  | 'markdown'
  | 'relationship'
  | 'currency'
  | 'email'
  | 'url';

export interface FieldOption {
  value: string;
  label: string;
  color?: string;
}

export interface RelationshipConfig {
  targetTypeId: string; // The data_type id it relates to (e.g. 'projects')
  relationType: 'one-to-one' | 'many-to-one' | 'one-to-many' | 'many-to-many';
  inverseFieldId?: string;
}

export interface CustomField {
  id: string;
  dataTypeId: string;
  name: string;
  type: FieldType;
  description?: string;
  options?: FieldOption[];
  relationshipConfig?: RelationshipConfig;
  defaultValue?: any;
  isRequired?: boolean;
  isListVisible?: boolean;
  sortOrder: number;
}

export interface DataType {
  id: string;
  name: string;
  singularName: string;
  description: string;
  icon: string;
  color: string; // e.g. 'indigo', 'emerald', 'amber', 'rose', 'sky', 'purple', 'teal'
  isSystem: boolean;
  enableComments?: boolean; // Controls whether comments are enabled for records of this type
  enableRecordHistory?: boolean; // Controls full snapshot revisions
  enableFieldHistory?: boolean; // Controls per-field granular change tracking
  createdAt: string;
  updatedAt: string;
}

export interface ObjectTemplate {
  id: string;
  dataTypeId: string;
  name: string;
  description: string;
  icon: string;
  defaultValues: Record<string, any>;
  isDefault?: boolean;
  createdAt: string;
}

export interface RecordRelationship {
  id: string;
  sourceRecordId: string;
  sourceTypeId: string;
  targetRecordId: string;
  targetTypeId: string;
  fieldId: string;
  createdAt: string;
}

export interface RecordComment {
  id: string;
  recordId: string;
  authorName: string;
  authorEmail?: string;
  authorAvatar?: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FieldChange {
  fieldId: string;
  fieldName: string;
  oldValue: any;
  newValue: any;
}

export interface RecordRevision {
  id: string;
  recordId: string;
  revisionNumber: number;
  title: string;
  fields: Record<string, any>;
  author: string;
  reason?: string;
  createdAt: string;
  changes?: FieldChange[];
}

export interface FieldHistoryItem {
  id: string;
  recordId: string;
  fieldId: string;
  fieldName: string;
  oldValue: any;
  newValue: any;
  author: string;
  timestamp: string;
}

export interface DataRecord {
  id: string;
  dataTypeId: string;
  templateId?: string | null;
  title: string;
  fields: Record<string, any>;
  comments?: RecordComment[];
  revisions?: RecordRevision[];
  fieldHistory?: FieldHistoryItem[];
  createdAt: string;
  updatedAt: string;
  isArchived?: boolean;
}

export type ViewMode = 'table' | 'board' | 'list' | 'calendar' | 'graph';

export interface FilterRule {
  fieldId: string;
  operator: 'equals' | 'contains' | 'in' | 'gt' | 'lt' | 'is_empty' | 'is_not_empty';
  value: any;
}

export interface SortRule {
  fieldId: string;
  direction: 'asc' | 'desc';
}

export interface WorkspaceState {
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
  records: DataRecord[];
  relationships: RecordRelationship[];
}
