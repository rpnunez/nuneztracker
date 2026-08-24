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
 * Calculates Levenshtein edit distance between two strings
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          Math.min(
            matrix[i][j - 1] + 1, // insertion
            matrix[i - 1][j] + 1 // deletion
          )
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

/**
 * Fuzzy match score between a target text and a query word
 * Returns a score between 0 and 100
 */
export function fuzzyMatchWord(target: string, query: string): { matches: boolean; score: number } {
  const t = target.toLowerCase();
  const q = query.toLowerCase();

  if (!t || !q) return { matches: false, score: 0 };
  if (t === q) return { matches: true, score: 100 };
  if (t.startsWith(q)) return { matches: true, score: 85 + Math.min(10, (q.length / t.length) * 10) };
  if (t.includes(q)) return { matches: true, score: 70 };

  // For short queries (<3 chars), require exact substring
  if (q.length < 3) {
    return { matches: false, score: 0 };
  }

  // Calculate distance
  const maxDistance = q.length <= 4 ? 1 : q.length <= 8 ? 2 : 3;
  const dist = levenshteinDistance(t, q);

  if (dist <= maxDistance) {
    const score = Math.max(20, 60 - dist * 15);
    return { matches: true, score };
  }

  // Check prefix fuzzy distance
  if (t.length > q.length) {
    const prefix = t.substring(0, q.length);
    const prefixDist = levenshteinDistance(prefix, q);
    if (prefixDist <= 1) {
      return { matches: true, score: 50 };
    }
  }

  return { matches: false, score: 0 };
}

/**
 * Extract a snippet of text around the matched substring with surrounding context
 */
export function extractSnippet(text: string, query: string, maxLength: number = 80): string {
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
 * SearchIndexService: In-memory high-speed inverted & fuzzy index for workspace records
 */
export class SearchIndexService {
  private records: DataRecord[] = [];
  private dataTypes: DataType[] = [];
  private customFields: CustomField[] = [];
  private templates: ObjectTemplate[] = [];

  constructor() {}

  public updateIndex(
    records: DataRecord[],
    dataTypes: DataType[],
    customFields: CustomField[],
    templates: ObjectTemplate[] = []
  ) {
    this.records = records;
    this.dataTypes = dataTypes;
    this.customFields = customFields;
    this.templates = templates;
  }

  /**
   * Fast fuzzy filter for records in the current view.
   * Supports field predicates (e.g. `type:tasks`, `status:done`, `priority:high`)
   * and multi-term fuzzy matching across title, notes, and custom field values.
   */
  public searchRecordsFuzzy(
    recordsToFilter: DataRecord[],
    rawQuery: string,
    dataTypeIdFilter?: string | null
  ): DataRecord[] {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      if (dataTypeIdFilter) {
        return recordsToFilter.filter((r) => r.dataTypeId === dataTypeIdFilter);
      }
      return recordsToFilter;
    }

    const queryTokens = trimmed.split(/\s+/).filter(Boolean);
    const predicates: { key: string; value: string }[] = [];
    const searchTerms: string[] = [];

    // Parse predicates like status:done or priority:high or type:tasks
    for (const token of queryTokens) {
      if (token.includes(':')) {
        const [k, ...vParts] = token.split(':');
        const v = vParts.join(':').toLowerCase();
        if (k && v) {
          predicates.push({ key: k.toLowerCase(), value: v });
          continue;
        }
      }
      searchTerms.push(token.toLowerCase());
    }

    const scoredRecords: { record: DataRecord; score: number }[] = [];

    for (const record of recordsToFilter) {
      // Apply explicit dataTypeIdFilter if provided
      if (dataTypeIdFilter && record.dataTypeId !== dataTypeIdFilter) {
        continue;
      }

      // Check predicate filters
      let passesPredicates = true;
      for (const pred of predicates) {
        if (pred.key === 'type' || pred.key === 'datatype') {
          if (record.dataTypeId.toLowerCase() !== pred.value) {
            passesPredicates = false;
            break;
          }
        } else {
          // Check if any field key ends with or equals the predicate key
          const matchFieldKey = Object.keys(record.fields).find(
            (k) => k.toLowerCase() === pred.key || k.toLowerCase().endsWith(`_${pred.key}`)
          );
          if (matchFieldKey) {
            const valStr = String(record.fields[matchFieldKey] || '').toLowerCase();
            if (!valStr.includes(pred.value)) {
              passesPredicates = false;
              break;
            }
          }
        }
      }

      if (!passesPredicates) continue;

      // If no generic search terms remain, match with baseline score
      if (searchTerms.length === 0) {
        scoredRecords.push({ record, score: 100 });
        continue;
      }

      let totalScore = 0;
      let allTermsMatched = true;

      // Collect all searchable strings for this record
      const recordTitle = record.title.toLowerCase();
      const titleWords = recordTitle.split(/[\s\-_,.]+/).filter(Boolean);

      const fieldValues: string[] = [];
      for (const val of Object.values(record.fields)) {
        if (typeof val === 'string') fieldValues.push(val.toLowerCase());
        else if (typeof val === 'number') fieldValues.push(String(val));
        else if (Array.isArray(val)) fieldValues.push(val.map((v) => String(v).toLowerCase()).join(' '));
      }
      const allFieldText = fieldValues.join(' ');
      const fieldWords = allFieldText.split(/[\s\-_,.]+/).filter(Boolean);

      // Evaluate each search term
      for (const term of searchTerms) {
        let termMatched = false;
        let termScore = 0;

        // 1. Direct title check
        if (recordTitle.includes(term)) {
          termMatched = true;
          termScore = recordTitle.startsWith(term) ? 90 : 70;
        } else {
          // Check fuzzy match against individual title words
          for (const word of titleWords) {
            const res = fuzzyMatchWord(word, term);
            if (res.matches) {
              termMatched = true;
              termScore = Math.max(termScore, res.score);
            }
          }
        }

        // 2. Field check
        if (!termMatched) {
          if (allFieldText.includes(term)) {
            termMatched = true;
            termScore = 50;
          } else {
            for (const word of fieldWords) {
              const res = fuzzyMatchWord(word, term);
              if (res.matches) {
                termMatched = true;
                termScore = Math.max(termScore, res.score * 0.75);
              }
            }
          }
        }

        if (termMatched) {
          totalScore += termScore;
        } else {
          allTermsMatched = false;
          break;
        }
      }

      if (allTermsMatched && totalScore > 0) {
        scoredRecords.push({ record, score: totalScore });
      }
    }

    // Sort by highest score first
    return scoredRecords.sort((a, b) => b.score - a.score).map((item) => item.record);
  }
}

// Global Singleton Instance
export const workspaceSearchIndex = new SearchIndexService();

/**
 * Perform full-text indexed fuzzy search across records, fields, templates, and entities.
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

  // Map custom fields by ID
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
      score += 130;
      matchContext = 'Exact title match';
    } else if (lowerTitle.startsWith(lowerQuery)) {
      score += 95;
      matchContext = 'Title starts with query';
    } else if (lowerTitle.includes(lowerQuery)) {
      score += 75;
      matchContext = 'Matched in title';
    } else {
      // Fuzzy title check
      const titleWords = lowerTitle.split(/\s+/);
      for (const w of titleWords) {
        const fz = fuzzyMatchWord(w, lowerQuery);
        if (fz.matches) {
          score += fz.score * 0.8;
          matchContext = 'Fuzzy match in title';
          break;
        }
      }
    }

    // Search custom fields
    for (const [fieldKey, val] of Object.entries(record.fields || {})) {
      if (val === null || val === undefined) continue;

      const fieldDef = fieldMap.get(fieldKey);
      const fieldDisplayName = fieldDef ? fieldDef.name : fieldKey;

      if (typeof val === 'string') {
        const lowerVal = val.toLowerCase();
        if (lowerVal.includes(lowerQuery)) {
          score += 40;
          if (!matchContext) {
            matchContext = `Field: ${fieldDisplayName}`;
            snippet = extractSnippet(val, trimmed);
          }
        } else {
          // Fuzzy word check in field
          const valWords = lowerVal.split(/\s+/);
          for (const vw of valWords.slice(0, 50)) {
            const fz = fuzzyMatchWord(vw, lowerQuery);
            if (fz.matches) {
              score += fz.score * 0.4;
              if (!matchContext) {
                matchContext = `Fuzzy in field: ${fieldDisplayName}`;
                snippet = extractSnippet(val, trimmed);
              }
              break;
            }
          }
        }
      } else if (typeof val === 'number') {
        const strVal = String(val);
        if (strVal.includes(lowerQuery)) {
          score += 30;
          if (!matchContext) {
            matchContext = `Field: ${fieldDisplayName} (${strVal})`;
          }
        }
      } else if (Array.isArray(val)) {
        for (const item of val) {
          const strItem = String(item).toLowerCase();
          if (strItem.includes(lowerQuery)) {
            score += 35;
            if (!matchContext) {
              matchContext = `Tag/Item in ${fieldDisplayName}: "${item}"`;
            }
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
        snippet:
          snippet ||
          (record.fields.note_content || record.fields.task_description || record.fields.proj_description
            ? extractSnippet(
                String(
                  record.fields.note_content ||
                    record.fields.task_description ||
                    record.fields.proj_description
                ),
                trimmed
              )
            : undefined),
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
      score += 75;
      matchContext = 'Data type entity name';
    } else if (lowerDesc.includes(lowerQuery)) {
      score += 35;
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
      score += 50;
      matchContext = `Field Definition (${field.type})`;
    } else if (lowerFieldDesc.includes(lowerQuery)) {
      score += 30;
      matchContext = `Field Description (${field.name})`;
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
