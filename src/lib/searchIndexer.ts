import { DataRecord, DataType, CustomField, ObjectTemplate } from '../types';

export type SearchResultType = 'record' | 'template' | 'dataType' | 'field';

export interface SearchMatchItem {
  id: string;
  type: SearchResultType;
  title: string;
  subtitle: string;
  matchContext: string;
  snippet?: string;
  dataTypeId: string;
  dataTypeName: string;
  dataTypeIcon: string;
  dataTypeColor: string;
  score: number;
  rawRecord?: DataRecord;
  rawTemplate?: ObjectTemplate;
  rawDataType?: DataType;
  rawField?: CustomField;
}

export interface SearchWorkspaceOptions {
  records: DataRecord[];
  dataTypes: DataType[];
  customFields: CustomField[];
  templates: ObjectTemplate[];
}

/**
 * Extract a snippet of text around the matched substring with surrounding context
 */
function extractSnippet(text: string, query: string, maxLength: number = 75): string {
  if (!text) return '';
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const index = lowerText.indexOf(lowerQuery);
  if (index === -1) {
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
  }

  const start = Math.max(0, index - 25);
  const end = Math.min(text.length, index + query.length + 35);
  let snippet = text.substring(start, end).replace(/\n+/g, ' ');

  if (start > 0) snippet = '...' + snippet;
  if (end < text.length) snippet = snippet + '...';
  return snippet;
}

/**
 * Perform full-text indexed search across records, fields, and template contents.
 * Only returns matches if query length >= 3.
 */
export function searchWorkspace(
  query: string,
  { records, dataTypes, customFields, templates }: SearchWorkspaceOptions
): SearchMatchItem[] {
  const trimmed = query.trim();
  if (trimmed.length < 3) {
    return [];
  }

  const lowerQuery = trimmed.toLowerCase();
  const results: SearchMatchItem[] = [];

  // Map data types by ID for fast lookup
  const dataTypeMap = new Map<string, DataType>();
  dataTypes.forEach((dt) => dataTypeMap.set(dt.id, dt));

  // Map custom fields by ID and dataTypeId
  const fieldMap = new Map<string, CustomField>();
  customFields.forEach((f) => fieldMap.set(f.id, f));

  // 1. Index and Search Records
  for (const record of records) {
    const parentType = dataTypeMap.get(record.dataTypeId);
    const typeName = parentType?.name || record.dataTypeId;
    const typeIcon = parentType?.icon || 'FileText';
    const typeColor = parentType?.color || 'indigo';

    let score = 0;
    let matchContext = '';
    let snippet = '';

    const lowerTitle = record.title.toLowerCase();

    if (lowerTitle === lowerQuery) {
      score += 120;
      matchContext = 'Exact title match';
    } else if (lowerTitle.startsWith(lowerQuery)) {
      score += 90;
      matchContext = 'Title starts with query';
    } else if (lowerTitle.includes(lowerQuery)) {
      score += 65;
      matchContext = 'Matched in title';
    }

    // Search custom fields
    for (const [fieldKey, val] of Object.entries(record.fields || {})) {
      if (val === null || val === undefined) continue;

      const fieldDef = fieldMap.get(fieldKey);
      const fieldDisplayName = fieldDef ? fieldDef.name : fieldKey;

      if (typeof val === 'string') {
        const lowerVal = val.toLowerCase();
        if (lowerVal.includes(lowerQuery)) {
          score += 35;
          if (!matchContext) {
            matchContext = `Field: ${fieldDisplayName}`;
            snippet = extractSnippet(val, trimmed);
          }
        }
      } else if (typeof val === 'number') {
        const strVal = String(val);
        if (strVal.includes(lowerQuery)) {
          score += 25;
          if (!matchContext) {
            matchContext = `Field: ${fieldDisplayName} (${strVal})`;
          }
        }
      } else if (Array.isArray(val)) {
        for (const item of val) {
          const strItem = String(item).toLowerCase();
          if (strItem.includes(lowerQuery)) {
            score += 30;
            if (!matchContext) {
              matchContext = `Tag/Item in ${fieldDisplayName}: "${item}"`;
            }
          }
        }
      } else if (typeof val === 'object') {
        const jsonVal = JSON.stringify(val).toLowerCase();
        if (jsonVal.includes(lowerQuery)) {
          score += 20;
          if (!matchContext) {
            matchContext = `Field: ${fieldDisplayName}`;
          }
        }
      }
    }

    if (score > 0) {
      results.push({
        id: `record_${record.id}`,
        type: 'record',
        title: record.title,
        subtitle: `${typeName} • Created ${new Date(record.createdAt).toLocaleDateString()}`,
        matchContext,
        snippet: snippet || (record.fields.note_content || record.fields.task_description || record.fields.proj_description ? extractSnippet(String(record.fields.note_content || record.fields.task_description || record.fields.proj_description), trimmed) : undefined),
        dataTypeId: record.dataTypeId,
        dataTypeName: typeName,
        dataTypeIcon: typeIcon,
        dataTypeColor: typeColor,
        score,
        rawRecord: record,
      });
    }
  }

  // 2. Index and Search Templates
  for (const tmpl of templates) {
    const parentType = dataTypeMap.get(tmpl.dataTypeId);
    const typeName = parentType?.name || tmpl.dataTypeId;
    const typeIcon = tmpl.icon || parentType?.icon || 'FileText';
    const typeColor = parentType?.color || 'indigo';

    let score = 0;
    let matchContext = '';
    let snippet = '';

    const lowerName = tmpl.name.toLowerCase();
    const lowerDesc = (tmpl.description || '').toLowerCase();

    if (lowerName === lowerQuery) {
      score += 100;
      matchContext = 'Template name exact match';
    } else if (lowerName.startsWith(lowerQuery)) {
      score += 80;
      matchContext = 'Template name starts with query';
    } else if (lowerName.includes(lowerQuery)) {
      score += 55;
      matchContext = 'Matched in template name';
    }

    if (lowerDesc.includes(lowerQuery)) {
      score += 35;
      if (!matchContext) matchContext = 'Matched in template description';
      snippet = extractSnippet(tmpl.description, trimmed);
    }

    // Search default values inside template
    if (tmpl.defaultValues) {
      for (const [defKey, defVal] of Object.entries(tmpl.defaultValues)) {
        if (typeof defVal === 'string' && defVal.toLowerCase().includes(lowerQuery)) {
          score += 30;
          if (!matchContext) matchContext = `Template default value (${defKey})`;
          if (!snippet) snippet = extractSnippet(defVal, trimmed);
        }
      }
    }

    if (score > 0) {
      results.push({
        id: `template_${tmpl.id}`,
        type: 'template',
        title: tmpl.name,
        subtitle: `Template for ${typeName}`,
        matchContext,
        snippet: snippet || tmpl.description,
        dataTypeId: tmpl.dataTypeId,
        dataTypeName: typeName,
        dataTypeIcon: typeIcon,
        dataTypeColor: typeColor,
        score,
        rawTemplate: tmpl,
      });
    }
  }

  // 3. Index and Search Data Types (Entities)
  for (const dt of dataTypes) {
    let score = 0;
    let matchContext = '';
    const lowerName = dt.name.toLowerCase();
    const lowerSingular = dt.singularName.toLowerCase();
    const lowerDesc = (dt.description || '').toLowerCase();

    if (lowerName.includes(lowerQuery) || lowerSingular.includes(lowerQuery)) {
      score += 70;
      matchContext = 'Data type entity name';
    } else if (lowerDesc.includes(lowerQuery)) {
      score += 30;
      matchContext = 'Data type description';
    }

    if (score > 0) {
      results.push({
        id: `datatype_${dt.id}`,
        type: 'dataType',
        title: dt.name,
        subtitle: `Data Type (${dt.singularName})`,
        matchContext,
        snippet: dt.description,
        dataTypeId: dt.id,
        dataTypeName: dt.name,
        dataTypeIcon: dt.icon,
        dataTypeColor: dt.color,
        score,
        rawDataType: dt,
      });
    }
  }

  // 4. Index and Search Custom Field Definitions
  for (const field of customFields) {
    const parentType = dataTypeMap.get(field.dataTypeId);
    const typeName = parentType?.name || field.dataTypeId;
    let score = 0;
    let matchContext = '';

    const lowerFieldName = field.name.toLowerCase();
    const lowerFieldDesc = (field.description || '').toLowerCase();

    if (lowerFieldName.includes(lowerQuery)) {
      score += 45;
      matchContext = `Field Definition (${field.type})`;
    } else if (lowerFieldDesc.includes(lowerQuery)) {
      score += 25;
      matchContext = `Field Description (${field.name})`;
    }

    // Check options if select/multiselect
    if (field.options) {
      for (const opt of field.options) {
        if (opt.label.toLowerCase().includes(lowerQuery) || opt.value.toLowerCase().includes(lowerQuery)) {
          score += 30;
          matchContext = `Option "${opt.label}" in field ${field.name}`;
          break;
        }
      }
    }

    if (score > 0) {
      results.push({
        id: `field_${field.id}`,
        type: 'field',
        title: `${field.name} (${field.type})`,
        subtitle: `Schema Field on ${typeName}`,
        matchContext,
        snippet: field.description,
        dataTypeId: field.dataTypeId,
        dataTypeName: typeName,
        dataTypeIcon: parentType?.icon || 'Tag',
        dataTypeColor: parentType?.color || 'indigo',
        score,
        rawField: field,
      });
    }
  }

  // Sort by highest score first
  return results.sort((a, b) => b.score - a.score);
}
