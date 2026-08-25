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

  // Helper for generating fallback Deep Plan if API quota is reached
  function generateFallbackDeepPlan(prompt: string) {
    const cleanPrompt = prompt.trim();
    const title = cleanPrompt.length > 50 ? cleanPrompt.substring(0, 47) + '...' : cleanPrompt;
    return {
      executiveSummary: `Strategic roadmap for "${cleanPrompt}". Structured into foundational setup, architectural design, core milestones, and verification cycles.`,
      project: {
        title: title || 'Strategic Initiative Plan',
        summary: `Comprehensive execution plan for: ${cleanPrompt}`,
        description: `Comprehensive execution plan for: ${cleanPrompt}`,
        budget: 5000,
        targetDate: '2026-10-31',
      },
      tasks: [
        {
          title: `Architecture & Technical Requirements Analysis`,
          priority: 'urgent',
          estimatedHours: 6,
          dueDate: '2026-09-05',
          description: `Define system specifications, data models, and integration interfaces for ${cleanPrompt}.`,
          tags: ['architecture', 'planning'],
        },
        {
          title: `Core Infrastructure & Environment Provisioning`,
          priority: 'high',
          estimatedHours: 12,
          dueDate: '2026-09-12',
          description: `Set up repositories, database schemas, environment secrets, and continuous deployment pipeline.`,
          tags: ['devops', 'backend'],
        },
        {
          title: `Core Feature Implementation & Business Logic`,
          priority: 'high',
          estimatedHours: 24,
          dueDate: '2026-09-22',
          description: `Develop the primary functional modules, API endpoints, and data validation rules.`,
          tags: ['development', 'feature'],
        },
        {
          title: `UI/UX Views & User Workflow Integration`,
          priority: 'medium',
          estimatedHours: 16,
          dueDate: '2026-09-28',
          description: `Build reactive interface layouts, data tables, and dynamic forms with real-time feedback.`,
          tags: ['frontend', 'ui'],
        },
        {
          title: `End-to-End Testing & Security Audit`,
          priority: 'high',
          estimatedHours: 8,
          dueDate: '2026-10-05',
          description: `Execute comprehensive integration test suite, edge-case validation, and access control audit.`,
          tags: ['qa', 'security'],
        },
        {
          title: `Production Deployment & Documentation Review`,
          priority: 'medium',
          estimatedHours: 6,
          dueDate: '2026-10-15',
          description: `Deploy to production cluster, configure health monitoring, and publish user guides.`,
          tags: ['launch', 'documentation'],
        },
      ],
      notes: [
        {
          title: `Architecture & System Design: ${title}`,
          category: 'architecture',
          content: `## Architecture Specification\n\n### System Overview\nTarget initiative: ${cleanPrompt}\n\n### Key Components\n- **Data Layer**: Relational entities with dynamic schema flexibility\n- **Security**: Audit logging, role permissions, and safe transactions\n- **Extensibility**: Modular webhooks and REST API integration`,
        },
        {
          title: `SOP & Operational Deployment Guide`,
          category: 'sop',
          content: `## Standard Operating Procedure\n1. Review project milestones in Board & Table view\n2. Track revision logs on sensitive schema alterations\n3. Sync foreign key relations across Projects and Tasks`,
        },
      ],
      events: [
        {
          title: `Project Kickoff & Architecture Review`,
          date: '2026-09-02T10:00',
          location: 'Virtual Workspace Room',
        },
        {
          title: `Milestone Alpha Demo & QA Sync`,
          date: '2026-09-25T14:00',
          location: 'Conference Room Alpha',
        },
        {
          title: `Production Go-Live & Review`,
          date: '2026-10-15T09:00',
          location: 'Main Ops Channel',
        },
      ],
    };
  }

  // 1. DEEP THINKING PROJECT ARCHITECT & ROADMAP (gemini-3.7-flash)
  app.post('/api/ai/deep-plan', async (req: Request, res: Response) => {
    const { prompt } = req.body;
    if (!prompt) {
      res.status(400).json({ success: false, error: 'Prompt is required' });
      return;
    }

    try {
      const ai = getAi();
      const systemInstruction = `You are an elite systems architect, project manager, and database designer for a modular, self-hostable workspace engine.
The user wants to break down a project or workflow into interconnected objects (Projects, Tasks, Notes, and Events) with dynamic custom fields and relationships.
You MUST provide a deeply reasoned, structured response with executable items ready to be imported into the workspace.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.7-flash',
        contents: `User Request: ${prompt}\n\nCurrent Workspace Types available: ${JSON.stringify(dataTypes.map((t) => ({ id: t.id, name: t.name })))}\nExisting Projects: ${JSON.stringify(records.filter((r) => r.dataTypeId === 'projects').map((p) => ({ id: p.id, title: p.title })))}`,
        config: {
          systemInstruction,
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
      const normalizedPlan = {
        executiveSummary: parsed.executiveSummary || `Strategic plan for ${prompt}`,
        project: {
          title: parsed.suggestedProject?.title || prompt,
          description: parsed.suggestedProject?.summary || parsed.project?.description || `Project plan for ${prompt}`,
          summary: parsed.suggestedProject?.summary || parsed.project?.summary || `Project plan for ${prompt}`,
          budget: parsed.suggestedProject?.budget || 0,
          targetDate: parsed.suggestedProject?.targetDate || '2026-10-31',
        },
        tasks: (parsed.milestoneTasks || parsed.tasks || []).map((t: any) => ({
          title: t.title,
          priority: t.priority || 'medium',
          estimatedHours: t.estimatedHours || 8,
          dueDate: t.dueDate || '2026-09-20',
          description: t.checklist || t.description || `Task: ${t.title}`,
          tags: t.tags || ['roadmap'],
        })),
        notes: (parsed.documentationNotes || parsed.notes || []).map((n: any) => ({
          title: n.title,
          category: n.category || 'architecture',
          content: n.contentMarkdown || n.content || 'Project documentation notes.',
        })),
        events: (parsed.keyEvents || parsed.events || []).map((e: any) => ({
          title: e.title,
          date: e.eventDate || e.date || '2026-09-15T10:00',
          location: e.location || 'Virtual Sync Room',
        })),
      };

      res.json({ success: true, data: normalizedPlan, plan: normalizedPlan });
    } catch (error: any) {
      console.warn('Gemini Deep Plan API call warning (using fallback synthesis):', error.message || error);
      const fallbackPlan = generateFallbackDeepPlan(prompt);
      res.json({ success: true, data: fallbackPlan, plan: fallbackPlan, notice: 'Generated using local fallback reasoning engine' });
    }
  });

  // Helper for generating fallback custom schema if API quota is reached
  function generateFallbackSchema(description: string) {
    const clean = description.trim().toLowerCase();
    const slug = clean.replace(/[^a-z0-9]/g, '_').substring(0, 18) || 'custom_entity';
    const singular = description.trim().split(' ')[0] || 'Custom Item';
    return {
      dataType: {
        id: slug,
        name: description.trim(),
        singularName: singular,
        description: `Manage and track ${description}`,
        icon: 'Layers',
        color: 'indigo',
        enableComments: true,
        enableRecordHistory: true,
        enableFieldHistory: true,
      },
      fields: [
        {
          id: `${slug}_status`,
          name: 'Status',
          type: 'select',
          description: 'Current item state',
          options: [
            { value: 'active', label: 'Active', color: 'emerald' },
            { value: 'pending', label: 'Pending Review', color: 'amber' },
            { value: 'archived', label: 'Archived', color: 'slate' },
          ],
          isRequired: true,
          isListVisible: true,
        },
        {
          id: `${slug}_description`,
          name: 'Description & Notes',
          type: 'markdown',
          description: 'Detailed specifications',
          isRequired: false,
          isListVisible: false,
        },
        {
          id: `${slug}_date`,
          name: 'Target Date',
          type: 'date',
          description: 'Scheduled date',
          isRequired: false,
          isListVisible: true,
        },
        {
          id: `${slug}_tags`,
          name: 'Tags',
          type: 'multiselect',
          description: 'Categorization tags',
          options: [
            { value: 'core', label: 'Core', color: 'indigo' },
            { value: 'external', label: 'External', color: 'purple' },
          ],
          isRequired: false,
          isListVisible: true,
        },
      ],
      templates: [
        {
          name: `Standard ${singular}`,
          description: `Default template for ${description}`,
          icon: 'FileText',
          defaultValues: { [`${slug}_status`]: 'active' },
        },
      ],
    };
  }

  // 2. DYNAMIC SCHEMA GENERATOR (gemini-3.7-flash)
  app.post('/api/ai/generate-schema', async (req: Request, res: Response) => {
    const { description } = req.body;
    if (!description) {
      res.status(400).json({ success: false, error: 'Description is required' });
      return;
    }

    try {
      const ai = getAi();
      const response = await ai.models.generateContent({
        model: 'gemini-3.7-flash',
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
      console.warn('Gemini Generate Schema warning (using fallback schema):', error.message || error);
      const fallback = generateFallbackSchema(description);
      res.json({ success: true, data: fallback });
    }
  });

  // 3. DECOMPOSE NOTE INTO LINKED TASKS & OBJECTS (gemini-3.7-flash)
  app.post('/api/ai/decompose-note', async (req: Request, res: Response) => {
    const { noteTitle, noteContent, targetProjectId } = req.body;
    const contentToAnalyze = `${noteTitle || ''}\n${noteContent || ''}`.trim();

    try {
      const ai = getAi();
      const response = await ai.models.generateContent({
        model: 'gemini-3.7-flash',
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
      const tasks = parsed.extractedTasks || [];
      const events = parsed.followUpEvents || [];
      res.json({
        success: true,
        data: { summary: parsed.summary, tasks, events },
        summary: parsed.summary,
        tasks,
        extractedTasks: tasks,
        events,
      });
    } catch (error: any) {
      console.warn('Gemini Decompose Note warning (using fallback extractor):', error.message || error);
      // Extract bullet points / sentences as fallback tasks
      const lines = contentToAnalyze
        .split('\n')
        .map((l) => l.replace(/^[-*•\d.)\[\]\sx]+/, '').trim())
        .filter((l) => l.length > 5);

      const fallbackTasks = (lines.length > 0 ? lines.slice(0, 5) : [`Follow up on ${noteTitle || 'note action items'}`]).map((line) => ({
        title: line,
        priority: 'medium',
        estimatedHours: 2,
        dueDate: '2026-09-15',
        tags: ['action-item'],
      }));

      res.json({
        success: true,
        data: { summary: `Extracted ${fallbackTasks.length} tasks from note.`, tasks: fallbackTasks, events: [] },
        summary: `Extracted ${fallbackTasks.length} tasks from note.`,
        tasks: fallbackTasks,
        extractedTasks: fallbackTasks,
        events: [],
      });
    }
  });

  // 4. FAST ASSIST & AUTO-TAG (gemini-3.7-flash / gemini-3.1-flash-lite)
  app.post('/api/ai/fast-assist', async (req: Request, res: Response) => {
    const input = req.body.prompt || req.body.text || '';
    const mode = req.body.mode || req.body.taskType || 'parse_input';

    if (!input.trim()) {
      res.status(400).json({ success: false, error: 'Input text is required' });
      return;
    }

    try {
      const ai = getAi();
      if (mode === 'parse_input' || mode === 'parse_one_liner') {
        const response = await ai.models.generateContent({
          model: 'gemini-3.7-flash',
          contents: `Parse this natural language productivity input into a structured entity:\n"${input}"`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                targetDataType: { type: Type.STRING, description: 'tasks, projects, notes, or events' },
                priority: { type: Type.STRING, description: 'low, medium, high, urgent' },
                dueDate: { type: Type.STRING, description: 'YYYY-MM-DD or YYYY-MM-DDTHH:mm if specified' },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                summary: { type: Type.STRING },
              },
              required: ['title', 'targetDataType', 'priority'],
            },
          },
        });

        const parsed = JSON.parse(response.text || '{}');
        res.json({
          success: true,
          result: parsed,
          data: parsed,
          text: response.text,
        });
      } else {
        const response = await ai.models.generateContent({
          model: 'gemini-3.7-flash',
          contents: `Provide a concise, crisp 2-sentence summary and key takeaways of:\n"${input}"`,
        });
        res.json({ success: true, text: response.text, result: { summary: response.text } });
      }
    } catch (error: any) {
      console.warn('Gemini Fast Assist warning (using fallback parser):', error.message || error);
      // Fallback rule-based parsing
      const isUrgent = /urgent|asap|emergency|critical/i.test(input);
      const isHigh = /high|important|priority/i.test(input);
      const priority = isUrgent ? 'urgent' : isHigh ? 'high' : 'medium';
      const tags = (input.match(/#(\w+)/g) || []).map((t: string) => t.substring(1));
      const cleanTitle = input.replace(/#\w+/g, '').trim();

      const fallbackResult = {
        title: cleanTitle || input,
        targetDataType: 'tasks',
        priority,
        dueDate: '2026-09-15',
        tags: tags.length > 0 ? tags : ['quick-entry'],
        summary: cleanTitle,
      };

      res.json({
        success: true,
        result: fallbackResult,
        data: fallbackResult,
        text: JSON.stringify(fallbackResult),
      });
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
