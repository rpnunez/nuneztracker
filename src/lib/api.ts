import { DataType, CustomField, ObjectTemplate, DataRecord, RecordRelationship } from '../types';

export const api = {
  // Data Types
  async getDataTypes(): Promise<DataType[]> {
    const res = await fetch('/api/v1/data-types');
    const json = await res.json();
    return json.data;
  },

  async createDataType(data: Partial<DataType>): Promise<DataType> {
    const res = await fetch('/api/v1/data-types', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to create data type');
    return json.data;
  },

  async updateDataType(id: string, data: Partial<DataType>): Promise<DataType> {
    const res = await fetch(`/api/v1/data-types/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to update data type');
    return json.data;
  },

  async deleteDataType(id: string): Promise<void> {
    const res = await fetch(`/api/v1/data-types/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to delete data type');
  },

  // Custom Fields
  async getCustomFields(dataTypeId?: string): Promise<CustomField[]> {
    const url = dataTypeId ? `/api/v1/fields?dataTypeId=${dataTypeId}` : '/api/v1/fields';
    const res = await fetch(url);
    const json = await res.json();
    return json.data;
  },

  async createCustomField(data: Partial<CustomField>): Promise<CustomField> {
    const res = await fetch('/api/v1/fields', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to create custom field');
    return json.data;
  },

  async updateCustomField(id: string, data: Partial<CustomField>): Promise<CustomField> {
    const res = await fetch(`/api/v1/fields/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to update custom field');
    return json.data;
  },

  async deleteCustomField(id: string): Promise<void> {
    const res = await fetch(`/api/v1/fields/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to delete custom field');
  },

  // Templates
  async getTemplates(dataTypeId?: string): Promise<ObjectTemplate[]> {
    const url = dataTypeId ? `/api/v1/templates?dataTypeId=${dataTypeId}` : '/api/v1/templates';
    const res = await fetch(url);
    const json = await res.json();
    return json.data;
  },

  async createTemplate(data: Partial<ObjectTemplate>): Promise<ObjectTemplate> {
    const res = await fetch('/api/v1/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to create template');
    return json.data;
  },

  async updateTemplate(id: string, data: Partial<ObjectTemplate>): Promise<ObjectTemplate> {
    const res = await fetch(`/api/v1/templates/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to update template');
    return json.data;
  },

  async deleteTemplate(id: string): Promise<void> {
    const res = await fetch(`/api/v1/templates/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to delete template');
  },

  // Records
  async getRecords(dataTypeId?: string): Promise<DataRecord[]> {
    const url = dataTypeId ? `/api/v1/records?dataTypeId=${dataTypeId}` : '/api/v1/records';
    const res = await fetch(url);
    const json = await res.json();
    return json.data;
  },

  async createRecord(data: Partial<DataRecord>): Promise<DataRecord> {
    const res = await fetch('/api/v1/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to create record');
    return json.data;
  },

  async updateRecord(id: string, data: Partial<DataRecord>): Promise<DataRecord> {
    const res = await fetch(`/api/v1/records/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to update record');
    return json.data;
  },

  async deleteRecord(id: string): Promise<void> {
    const res = await fetch(`/api/v1/records/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to delete record');
  },

  // Relationships
  async getRelationships(): Promise<RecordRelationship[]> {
    const res = await fetch('/api/v1/relationships');
    const json = await res.json();
    return json.data;
  },

  // Reset to initial seed
  async resetDatabase(): Promise<void> {
    const res = await fetch('/api/v1/reset', { method: 'POST' });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to reset workspace');
  },

  // Gemini AI features
  async deepPlan(prompt: string) {
    const res = await fetch('/api/ai/deep-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to generate deep project plan');
    return json.data;
  },

  async generateSchema(description: string) {
    const res = await fetch('/api/ai/generate-schema', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description }),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to generate dynamic schema');
    return json.data;
  },

  async decomposeNote(noteTitle: string, noteContent: string, targetProjectId?: string) {
    const res = await fetch('/api/ai/decompose-note', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteTitle, noteContent, targetProjectId }),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Failed to decompose note');
    return json.data;
  },

  async fastAssist(text: string, mode: 'summarize' | 'parse_one_liner') {
    const res = await fetch('/api/ai/fast-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, mode }),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Fast assist failed');
    return json.text;
  },
};
