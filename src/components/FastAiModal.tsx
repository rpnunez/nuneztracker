import React, { useState } from 'react';
import { DataType, DataRecord } from '../types';
import { Zap, Sparkles, X, Plus, Check } from 'lucide-react';
import { getDynamicIcon } from '../lib/icons';

interface FastAiModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataTypes: DataType[];
  onCreateRecord: (record: Partial<DataRecord>) => Promise<any>;
}

export const FastAiModal: React.FC<FastAiModalProps> = ({
  isOpen,
  onClose,
  dataTypes,
  onCreateRecord,
}) => {
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [parsedItem, setParsedItem] = useState<any | null>(null);

  if (!isOpen) return null;

  const handleParse = async () => {
    if (!inputText.trim()) return;
    setIsProcessing(true);
    try {
      const res = await fetch('/api/ai/fast-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: inputText.trim(),
          taskType: 'parse_input',
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to parse input');
      }

      const data = await res.json();
      setParsedItem(data.result || data.data);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Error communicating with Gemini Fast Assist.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCreate = async () => {
    if (!parsedItem) return;
    try {
      await onCreateRecord({
        dataTypeId: parsedItem.targetDataType || 'tasks',
        title: parsedItem.title || inputText,
        fields: {
          task_priority: parsedItem.priority || 'medium',
          task_due_date: parsedItem.dueDate || '',
          task_tags: parsedItem.tags || [],
          task_status: 'todo',
        },
      });
      onClose();
      setInputText('');
      setParsedItem(null);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 select-none">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-sky-100 text-sky-700">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">AI Fast One-Liner Capture</h3>
              <p className="text-[11px] text-slate-500 font-mono">Gemini Flash Lite • Low-latency</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            Type anything casually in natural language. Gemini will automatically extract the title, due date, priority, category, and tags.
          </p>

          <textarea
            rows={3}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="e.g. Schedule emergency team sync on Friday 3pm to review AWS billing surge #finance #urgent"
            className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-sky-500 focus:outline-none"
          />

          <div className="flex justify-end">
            <button
              onClick={handleParse}
              disabled={isProcessing || !inputText.trim()}
              className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isProcessing ? 'Extracting Entities...' : 'Parse with AI'}</span>
            </button>
          </div>

          {parsedItem && (
            <div className="p-4 bg-sky-50/60 border border-sky-200 rounded-xl space-y-2 text-xs animate-in fade-in duration-200">
              <div className="flex items-center justify-between font-semibold text-slate-900">
                <span>Extracted Record:</span>
                <span className="text-[10px] font-mono uppercase bg-sky-100 text-sky-800 px-2 py-0.5 rounded">
                  {parsedItem.targetDataType || 'Task'}
                </span>
              </div>

              <p className="font-medium text-slate-800 text-sm">{parsedItem.title}</p>

              <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                {parsedItem.priority && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-mono">
                    Priority: {parsedItem.priority}
                  </span>
                )}
                {parsedItem.dueDate && (
                  <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-mono">
                    Due: {parsedItem.dueDate}
                  </span>
                )}
                {parsedItem.tags && Array.isArray(parsedItem.tags) && parsedItem.tags.map((t: string) => (
                  <span key={t} className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 font-mono">
                    #{t}
                  </span>
                ))}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={handleCreate}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Create Workspace Item</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
