import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import {
  INITIAL_DATA_TYPES,
  INITIAL_CUSTOM_FIELDS,
  INITIAL_TEMPLATES,
  INITIAL_RECORDS,
  INITIAL_RELATIONSHIPS,
} from './src/data/initialData.ts';
import { DataType, CustomField, ObjectTemplate, DataRecord, RecordRelationship } from './src/types.ts';

dotenv.config();

// In-Memory dynamic datastore with JSON-state compatibility (mirrors MySQL database tables)
let dataTypes: DataType[] = JSON.parse(JSON.stringify(INITIAL_DATA_TYPES));
let customFields: CustomField[] = JSON.parse(JSON.stringify(INITIAL_CUSTOM_FIELDS));
let templates: ObjectTemplate[] = JSON.parse(JSON.stringify(INITIAL_TEMPLATES));
let records: DataRecord[] = JSON.parse(JSON.stringify(INITIAL_RECORDS));
let relationships: RecordRelationship[] = JSON.parse(JSON.stringify(INITIAL_RELATIONSHIPS));

// Lazy-initialized Gemini AI client
let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || '',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // ============================================================================
  // REST API: DATA TYPES (CRUD)
  // ============================================================================
  app.get('/api/v1/data-types', (_req: Request, res: Response) => {
    res.json({ success: true, data: dataTypes });
  });

  app.post('/api/v1/data-types', (req: Request, res: Response) => {
    const { name, singularName, description, icon, color } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: 'Name is required' });
      return;
    }
    const id = (req.body.id || name.toLowerCase().replace(/[^a-z0-9_]/g, '_') + '_' + Math.random().toString(36).substring(2, 6));
    const newType: DataType = {
      id,
      name,
      singularName: singularName || name,
      description: description || '',
      icon: icon || 'Folder',
      color: color || 'indigo',
      isSystem: false,
      enableComments: req.body.enableComments !== undefined ? !!req.body.enableComments : true,
      enableRecordHistory: req.body.enableRecordHistory !== undefined ? !!req.body.enableRecordHistory : true,
      enableFieldHistory: req.body.enableFieldHistory !== undefined ? !!req.body.enableFieldHistory : true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    dataTypes.push(newType);

    // Auto-create a default Title / Name field & basic template
    const defaultTemplate: ObjectTemplate = {
      id: `tmpl_${id}_default`,
      dataTypeId: id,
      name: `Standard ${newType.singularName}`,
      description: `Default template for ${newType.name}`,
      icon: icon || 'FileText',
      defaultValues: {},
      isDefault: true,
      createdAt: new Date().toISOString(),
    };
    templates.push(defaultTemplate);

    res.status(201).json({ success: true, data: newType });
  });

  app.put('/api/v1/data-types/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const index = dataTypes.findIndex((t) => t.id === id);
    if (index === -1) {
      res.status(404).json({ success: false, error: 'Data type not found' });
      return;
    }
    dataTypes[index] = {
      ...dataTypes[index],
      ...req.body,
      updatedAt: new Date().toISOString(),
    };
    res.json({ success: true, data: dataTypes[index] });
  });

  app.delete('/api/v1/data-types/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const type = dataTypes.find((t) => t.id === id);
    if (!type) {
      res.status(404).json({ success: false, error: 'Data type not found' });
      return;
    }
    if (type.isSystem) {
      res.status(403).json({ success: false, error: 'System data types cannot be deleted' });
      return;
    }
    dataTypes = dataTypes.filter((t) => t.id !== id);
    customFields = customFields.filter((f) => f.dataTypeId !== id);
    templates = templates.filter((tmpl) => tmpl.dataTypeId !== id);
    records = records.filter((r) => r.dataTypeId !== id);
    relationships = relationships.filter((rel) => rel.sourceTypeId !== id && rel.targetTypeId !== id);
    res.json({ success: true, message: 'Data type deleted successfully' });
  });

  // ============================================================================
  // REST API: CUSTOM FIELDS (CRUD)
  // ============================================================================
  app.get('/api/v1/fields', (req: Request, res: Response) => {
    const dataTypeId = req.query.dataTypeId as string;
    if (dataTypeId) {
      const filtered = customFields.filter((f) => f.dataTypeId === dataTypeId);
      res.json({ success: true, data: filtered });
      return;
    }
    res.json({ success: true, data: customFields });
  });

  app.post('/api/v1/fields', (req: Request, res: Response) => {
    const { dataTypeId, name, type, description, options, relationshipConfig, defaultValue, isRequired, isListVisible } = req.body;
    if (!dataTypeId || !name || !type) {
      res.status(400).json({ success: false, error: 'dataTypeId, name, and type are required' });
      return;
    }
    const id = req.body.id || `${dataTypeId}_${name.toLowerCase().replace(/[^a-z0-9_]/g, '_')}_${Math.random().toString(36).substring(2, 5)}`;
    const newField: CustomField = {
      id,
      dataTypeId,
      name,
      type,
      description: description || '',
      options: options || [],
      relationshipConfig,
      defaultValue: defaultValue !== undefined ? defaultValue : (type === 'multiselect' ? [] : (type === 'boolean' ? false : '')),
      isRequired: !!isRequired,
      isListVisible: isListVisible !== undefined ? !!isListVisible : true,
      sortOrder: customFields.filter((f) => f.dataTypeId === dataTypeId).length + 1,
    };
    customFields.push(newField);
    res.status(201).json({ success: true, data: newField });
  });

  app.put('/api/v1/fields/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const index = customFields.findIndex((f) => f.id === id);
    if (index === -1) {
      res.status(404).json({ success: false, error: 'Custom field not found' });
      return;
    }
    customFields[index] = {
      ...customFields[index],
      ...req.body,
    };
    res.json({ success: true, data: customFields[index] });
  });

  app.delete('/api/v1/fields/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    customFields = customFields.filter((f) => f.id !== id);
    // clean up field references in records
    records.forEach((r) => {
      if (r.fields && r.fields[id] !== undefined) {
        delete r.fields[id];
      }
    });
    relationships = relationships.filter((rel) => rel.fieldId !== id);
    res.json({ success: true, message: 'Custom field deleted' });
  });

  // ============================================================================
  // REST API: TEMPLATES (CRUD)
  // ============================================================================
  app.get('/api/v1/templates', (req: Request, res: Response) => {
    const dataTypeId = req.query.dataTypeId as string;
    if (dataTypeId) {
      const filtered = templates.filter((t) => t.dataTypeId === dataTypeId);
      res.json({ success: true, data: filtered });
      return;
    }
    res.json({ success: true, data: templates });
  });

  app.post('/api/v1/templates', (req: Request, res: Response) => {
    const { dataTypeId, name, description, icon, defaultValues, isDefault } = req.body;
    if (!dataTypeId || !name) {
      res.status(400).json({ success: false, error: 'dataTypeId and name are required' });
      return;
    }
    const newTemplate: ObjectTemplate = {
      id: req.body.id || `tmpl_${dataTypeId}_${Date.now().toString(36)}`,
      dataTypeId,
      name,
      description: description || '',
      icon: icon || 'FileText',
      defaultValues: defaultValues || {},
      isDefault: !!isDefault,
      createdAt: new Date().toISOString(),
    };
    if (isDefault) {
      templates.forEach((t) => {
        if (t.dataTypeId === dataTypeId) t.isDefault = false;
      });
    }
    templates.push(newTemplate);
    res.status(201).json({ success: true, data: newTemplate });
  });

  app.put('/api/v1/templates/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const index = templates.findIndex((t) => t.id === id);
    if (index === -1) {
      res.status(404).json({ success: false, error: 'Template not found' });
      return;
    }
    if (req.body.isDefault) {
      const dtId = templates[index].dataTypeId;
      templates.forEach((t) => {
        if (t.dataTypeId === dtId) t.isDefault = false;
      });
    }
    templates[index] = {
      ...templates[index],
      ...req.body,
    };
    res.json({ success: true, data: templates[index] });
  });

  app.delete('/api/v1/templates/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    templates = templates.filter((t) => t.id !== id);
    res.json({ success: true, message: 'Template removed' });
  });

  // ============================================================================
  // REST API: RECORDS (CRUD & Relationship Sync)
  // ============================================================================
  app.get('/api/v1/records', (req: Request, res: Response) => {
    const dataTypeId = req.query.dataTypeId as string;
    let list = records.filter((r) => !r.isArchived);
    if (dataTypeId) {
      list = list.filter((r) => r.dataTypeId === dataTypeId);
    }
    res.json({ success: true, data: list });
  });

  app.get('/api/v1/records/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const record = records.find((r) => r.id === id);
    if (!record) {
      res.status(404).json({ success: false, error: 'Record not found' });
      return;
    }
    res.json({ success: true, data: record });
  });

  function syncRecordRelationships(record: DataRecord) {
    // Remove old relationships originating from this record
    relationships = relationships.filter((rel) => rel.sourceRecordId !== record.id);

    // Look for fields with relationship type
    const fieldsForType = customFields.filter((cf) => cf.dataTypeId === record.dataTypeId && cf.type === 'relationship');
    fieldsForType.forEach((cf) => {
      const targetVal = record.fields?.[cf.id];
      if (!targetVal) return;
      const targetTypeId = cf.relationshipConfig?.targetTypeId || 'projects';
      const targetIds = Array.isArray(targetVal) ? targetVal : [targetVal];

      targetIds.forEach((tId: string) => {
        if (!tId) return;
        relationships.push({
          id: `rel_${Math.random().toString(36).substring(2, 10)}`,
          sourceRecordId: record.id,
          sourceTypeId: record.dataTypeId,
          targetRecordId: tId,
          targetTypeId: targetTypeId,
          fieldId: cf.id,
          createdAt: new Date().toISOString(),
        });
      });
    });
  }

  app.post('/api/v1/records', (req: Request, res: Response) => {
    const { dataTypeId, templateId, title, fields, comments } = req.body;
    if (!dataTypeId || !title) {
      res.status(400).json({ success: false, error: 'dataTypeId and title are required' });
      return;
    }
    const newRecord: DataRecord = {
      id: req.body.id || `rec_${dataTypeId.substring(0, 4)}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 5)}`,
      dataTypeId,
      templateId: templateId || null,
      title: title.trim(),
      fields: fields || {},
      comments: comments || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    records.unshift(newRecord);
    syncRecordRelationships(newRecord);
    res.status(201).json({ success: true, data: newRecord });
  });

  app.put('/api/v1/records/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const index = records.findIndex((r) => r.id === id);
    if (index === -1) {
      res.status(404).json({ success: false, error: 'Record not found' });
      return;
    }

    const prevRecord = JSON.parse(JSON.stringify(records[index])) as DataRecord;
    const dataType = dataTypes.find((dt) => dt.id === prevRecord.dataTypeId);
    const author = req.body._author || req.body.author || 'Admin User';
    const reason = req.body._reason || req.body.reason || 'Record updated';

    // Calculate per-field changes
    const newTitle = req.body.title !== undefined ? req.body.title : prevRecord.title;
    const newFields = req.body.fields !== undefined ? req.body.fields : prevRecord.fields;
    const changedFields: { fieldId: string; fieldName: string; oldValue: any; newValue: any }[] = [];

    if (newTitle !== prevRecord.title) {
      changedFields.push({
        fieldId: '__title',
        fieldName: 'Title',
        oldValue: prevRecord.title,
        newValue: newTitle,
      });
    }

    const typeFields = customFields.filter((f) => f.dataTypeId === prevRecord.dataTypeId);
    const allFieldKeys = new Set([...Object.keys(prevRecord.fields || {}), ...Object.keys(newFields || {})]);

    allFieldKeys.forEach((fId) => {
      const oldVal = prevRecord.fields?.[fId];
      const newVal = newFields?.[fId];
      if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
        const fieldMeta = typeFields.find((f) => f.id === fId);
        changedFields.push({
          fieldId: fId,
          fieldName: fieldMeta ? fieldMeta.name : fId,
          oldValue: oldVal ?? null,
          newValue: newVal ?? null,
        });
      }
    });

    const nowIso = new Date().toISOString();
    let updatedFieldHistory = [...(prevRecord.fieldHistory || [])];
    if (dataType?.enableFieldHistory !== false && changedFields.length > 0) {
      changedFields.forEach((cf) => {
        updatedFieldHistory.unshift({
          id: `fh_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          recordId: id,
          fieldId: cf.fieldId,
          fieldName: cf.fieldName,
          oldValue: cf.oldValue,
          newValue: cf.newValue,
          author,
          timestamp: nowIso,
        });
      });
    }

    let updatedRevisions = [...(prevRecord.revisions || [])];
    if (dataType?.enableRecordHistory !== false && changedFields.length > 0) {
      // If no initial revision exists, save initial state as Rev 1
      if (updatedRevisions.length === 0) {
        updatedRevisions.push({
          id: `rev_${id}_1`,
          recordId: id,
          revisionNumber: 1,
          title: prevRecord.title,
          fields: JSON.parse(JSON.stringify(prevRecord.fields || {})),
          author: 'Alex Carter',
          reason: 'Initial creation snapshot',
          createdAt: prevRecord.createdAt || nowIso,
        });
      }
      const nextRevNumber = updatedRevisions.length + 1;
      updatedRevisions.push({
        id: `rev_${id}_${nextRevNumber}_${Date.now().toString(36)}`,
        recordId: id,
        revisionNumber: nextRevNumber,
        title: newTitle,
        fields: JSON.parse(JSON.stringify(newFields || {})),
        author,
        reason,
        createdAt: nowIso,
        changes: changedFields,
      });
    }

    records[index] = {
      ...records[index],
      ...req.body,
      title: newTitle,
      fields: newFields,
      fieldHistory: updatedFieldHistory,
      revisions: updatedRevisions,
      updatedAt: nowIso,
    };

    syncRecordRelationships(records[index]);
    res.json({ success: true, data: records[index] });
  });

  app.delete('/api/v1/records/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    records = records.filter((r) => r.id !== id);
    relationships = relationships.filter((rel) => rel.sourceRecordId !== id && rel.targetRecordId !== id);
    res.json({ success: true, message: 'Record deleted' });
  });

  // ============================================================================
  // REST API: RELATIONSHIPS
  // ============================================================================
  app.get('/api/v1/relationships', (_req: Request, res: Response) => {
    res.json({ success: true, data: relationships });
  });

  // ============================================================================
  // REST API: STATS & RESET
  // ============================================================================
  app.get('/api/v1/stats', (_req: Request, res: Response) => {
    res.json({
      success: true,
      data: {
        totalDataTypes: dataTypes.length,
        totalFields: customFields.length,
        totalTemplates: templates.length,
        totalRecords: records.length,
        totalRelationships: relationships.length,
      },
    });
  });

  app.post('/api/v1/reset', (_req: Request, res: Response) => {
    dataTypes = JSON.parse(JSON.stringify(INITIAL_DATA_TYPES));
    customFields = JSON.parse(JSON.stringify(INITIAL_CUSTOM_FIELDS));
    templates = JSON.parse(JSON.stringify(INITIAL_TEMPLATES));
    records = JSON.parse(JSON.stringify(INITIAL_RECORDS));
    relationships = JSON.parse(JSON.stringify(INITIAL_RELATIONSHIPS));
    res.json({ success: true, message: 'Workspace reset to default seed data' });
  });

  // ============================================================================
  // GEMINI AI ENDPOINTS (Server-Side)
  // ============================================================================

  // 1. DEEP THINKING PROJECT ARCHITECT & ROADMAP (gemini-3.1-pro-preview with HIGH Thinking)
  app.post('/api/ai/deep-plan', async (req: Request, res: Response) => {
    try {
      const { prompt, currentContext } = req.body;
      if (!prompt) {
        res.status(400).json({ success: false, error: 'Prompt is required' });
        return;
      }
      const ai = getAi();
      const systemInstruction = `You are an elite systems architect, project manager, and database designer for a modular, self-hostable workspace engine.
The user wants to break down a project or workflow into interconnected objects (Projects, Tasks, Notes, and Events) with dynamic custom fields and relationships.
You MUST provide a deeply reasoned, structured response with executable items ready to be imported into the workspace.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: `User Request: ${prompt}\n\nCurrent Workspace Types available: ${JSON.stringify(dataTypes.map((t) => ({ id: t.id, name: t.name })))}\nExisting Projects: ${JSON.stringify(records.filter((r) => r.dataTypeId === 'projects').map((p) => ({ id: p.id, title: p.title })))}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING, description: 'Deep strategic analysis and roadmap overview' },
              suggestedProject: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  budget: { type: Type.NUMBER },
                  targetDate: { type: Type.STRING },
                  summary: { type: Type.STRING },
                },
                required: ['title', 'summary'],
              },
              milestoneTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    priority: { type: Type.STRING, description: 'low, medium, high, or urgent' },
                    estimatedHours: { type: Type.NUMBER },
                    dueDate: { type: Type.STRING },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    checklist: { type: Type.STRING },
                  },
                  required: ['title', 'priority', 'estimatedHours'],
                },
              },
              documentationNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    category: { type: Type.STRING, description: 'architecture, meeting, sop, or idea' },
                    contentMarkdown: { type: Type.STRING },
                  },
                  required: ['title', 'category', 'contentMarkdown'],
                },
              },
              keyEvents: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    eventDate: { type: Type.STRING },
                    location: { type: Type.STRING },
                  },
                  required: ['title', 'eventDate'],
                },
              },
            },
            required: ['executiveSummary', 'suggestedProject', 'milestoneTasks', 'documentationNotes'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json({ success: true, data: parsed });
    } catch (error: any) {
      console.error('Deep Plan Error:', error);
      res.status(500).json({ success: false, error: error.message || 'Failed to generate deep project plan' });
    }
  });

  // 2. DYNAMIC SCHEMA GENERATOR (gemini-3.5-flash)
  app.post('/api/ai/generate-schema', async (req: Request, res: Response) => {
    try {
      const { description } = req.body;
      if (!description) {
        res.status(400).json({ success: false, error: 'Description is required' });
        return;
      }
      const ai = getAi();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: `Create a modular custom data type specification for: "${description}". Design appropriate fields (text, number, date, select, multiselect, markdown, relationship, currency, etc.) and prebuilt templates.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dataType: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: 'lowercase slug, e.g. "inventory_items"' },
                  name: { type: Type.STRING, description: 'Plural name, e.g. "Inventory Items"' },
                  singularName: { type: Type.STRING, description: 'Singular name, e.g. "Inventory Item"' },
                  description: { type: Type.STRING },
                  icon: { type: Type.STRING, description: 'Lucide icon name, e.g. "Package", "Bookmark", "Tag", "Shield", "Zap"' },
                  color: { type: Type.STRING, description: 'indigo, emerald, amber, rose, sky, purple, or teal' },
                },
                required: ['id', 'name', 'singularName', 'description', 'icon', 'color'],
              },
              fields: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    type: { type: Type.STRING, description: 'text, number, date, datetime, boolean, select, multiselect, markdown, relationship, currency, email, or url' },
                    description: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          value: { type: Type.STRING },
                          label: { type: Type.STRING },
                          color: { type: Type.STRING },
                        },
                        required: ['value', 'label'],
                      },
                    },
                    defaultValue: { type: Type.STRING },
                    isRequired: { type: Type.BOOLEAN },
                    isListVisible: { type: Type.BOOLEAN },
                  },
                  required: ['id', 'name', 'type'],
                },
              },
              templates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    icon: { type: Type.STRING },
                    defaultValues: { type: Type.STRING, description: 'JSON string of default field values' },
                  },
                  required: ['name', 'description'],
                },
              },
            },
            required: ['dataType', 'fields', 'templates'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json({ success: true, data: parsed });
    } catch (error: any) {
      console.error('Generate Schema Error:', error);
      res.status(500).json({ success: false, error: error.message || 'Failed to generate custom schema' });
    }
  });

  // 3. DECOMPOSE NOTE INTO LINKED TASKS & OBJECTS (gemini-3.5-flash)
  app.post('/api/ai/decompose-note', async (req: Request, res: Response) => {
    try {
      const { noteTitle, noteContent, targetProjectId } = req.body;
      const ai = getAi();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: `Analyze this note and extract actionable Tasks and follow-up items.\nNote Title: ${noteTitle}\nNote Content:\n${noteContent}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              extractedTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    priority: { type: Type.STRING, description: 'low, medium, high, urgent' },
                    estimatedHours: { type: Type.NUMBER },
                    dueDate: { type: Type.STRING, description: 'YYYY-MM-DD format if mentioned, or empty' },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    notes: { type: Type.STRING },
                  },
                  required: ['title', 'priority'],
                },
              },
              followUpEvents: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    eventDate: { type: Type.STRING },
                    location: { type: Type.STRING },
                  },
                  required: ['title', 'eventDate'],
                },
              },
            },
            required: ['summary', 'extractedTasks'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json({ success: true, data: parsed });
    } catch (error: any) {
      console.error('Decompose Note Error:', error);
      res.status(500).json({ success: false, error: error.message || 'Failed to decompose note' });
    }
  });

  // 4. FAST ASSIST & AUTO-TAG (gemini-3.1-flash-lite)
  app.post('/api/ai/fast-assist', async (req: Request, res: Response) => {
    try {
      const { text, mode } = req.body;
      const ai = getAi();
      let prompt = `Analyze this text for a productivity system:\n"${text}"`;
      if (mode === 'parse_one_liner') {
        prompt = `Parse this quick user note/task input into a structured object:\n"${text}". Extract title, priority, estimated hours, and suggested tags.`;
      } else if (mode === 'summarize') {
        prompt = `Provide a concise, crisp 2-sentence summary and key takeaways of:\n"${text}"`;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
      });

      res.json({ success: true, text: response.text });
    } catch (error: any) {
      console.error('Fast Assist Error:', error);
      res.status(500).json({ success: false, error: error.message || 'Failed fast assist' });
    }
  });

  // ============================================================================
  // VITE & STATIC SPA FALLBACK
  // ============================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
