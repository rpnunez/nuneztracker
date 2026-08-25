import React, { useState } from 'react';
import { DataType, DataRecord } from '../types';
import {
  Sparkles,
  Layers,
  CheckCircle2,
  Calendar,
  FileText,
  ArrowRight,
  Brain,
  X,
  Plus,
  Zap,
} from 'lucide-react';
import { getDynamicIcon } from '../lib/icons';

interface DeepPlannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataTypes: DataType[];
  onApplyPlan: (plan: {
    project: any;
    tasks: any[];
    notes: any[];
    events: any[];
  }) => Promise<void>;
}

export const DeepPlannerModal: React.FC<DeepPlannerModalProps> = ({
  isOpen,
  onClose,
  dataTypes,
  onApplyPlan,
}) => {
  const [goalPrompt, setGoalPrompt] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<any | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  if (!isOpen) return null;

  const handleGeneratePlan = async () => {
    if (!goalPrompt.trim()) return;
    setIsThinking(true);
    try {
      const res = await fetch('/api/ai/deep-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: goalPrompt.trim(),
          context: 'Modular Workspace with Projects, Tasks, Notes, and Events',
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate deep plan');
      }

      const data = await res.json();
      if (data.plan || data.data) {
        setGeneratedPlan(data.plan || data.data);
      } else {
        throw new Error(data.error || 'Failed to generate deep plan');
      }
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Error communicating with Gemini Thinking AI.');
    } finally {
      setIsThinking(false);
    }
  };

  const handleApply = async () => {
    if (!generatedPlan) return;
    setIsApplying(true);
    try {
      await onApplyPlan(generatedPlan);
      onClose();
    } catch (err) {
      console.error('Failed to apply plan:', err);
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-purple-500/40 rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col shadow-2xl overflow-hidden text-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-white text-base flex items-center gap-2">
                Gemini 3.7 Flash Deep Planner
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Strategic Systems Mode
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Synthesizes comprehensive project roadmaps, milestone tasks, architecture notes, and calendar events
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 scrollbar-thin scrollbar-thumb-slate-800">
          {/* Prompt Section */}
          <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
            <label className="block text-xs font-semibold text-purple-300 uppercase tracking-wider">
              Describe Your High-Level Goal or Initiative:
            </label>
            <textarea
              rows={3}
              value={goalPrompt}
              onChange={(e) => setGoalPrompt(e.target.value)}
              placeholder="e.g. Launch a self-hosted client billing portal with Stripe webhooks, PDF invoice generation, automated reminders, and client dashboard..."
              className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-slate-900"
            />

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span>Presets:</span>
                <button
                  type="button"
                  onClick={() => setGoalPrompt('Build and launch a high-performance REST API microservice in PHP 8.2 and MySQL with JWT auth and rate limiting')}
                  className="text-purple-400 hover:underline"
                >
                  PHP Microservice
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => setGoalPrompt('Migrate legacy monolithic application to Docker containers and setup automated CI/CD pipeline on LAMP VPS')}
                  className="text-purple-400 hover:underline"
                >
                  VPS Container Migration
                </button>
              </div>

              <button
                type="button"
                onClick={handleGeneratePlan}
                disabled={isThinking || !goalPrompt.trim()}
                className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition shadow-md shadow-purple-900/30"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isThinking ? 'Synthesizing with Gemini 3.7 Flash...' : 'Synthesize Deep Plan'}</span>
              </button>
            </div>
          </div>

          {/* Thinking Animation */}
          {isThinking && (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-full border-2 border-purple-500 border-t-transparent animate-spin mx-auto" />
              <p className="text-sm font-medium text-purple-300">
                Gemini 3.7 Flash is executing strategic reasoning & dependency analysis...
              </p>
              <p className="text-xs text-slate-500">
                Architecting interconnected projects, milestone tasks, documentation, and calendar deadlines.
              </p>
            </div>
          )}

          {/* Generated Roadmap Preview */}
          {generatedPlan && !isThinking && (
            <div className="space-y-4 animate-in fade-in duration-300">
              {/* Project Card */}
              <div className="p-4 bg-gradient-to-r from-purple-950/40 to-slate-900 border border-purple-500/30 rounded-xl space-y-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-purple-500/20 text-purple-300">
                    <Layers className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-[10px] font-mono text-purple-400 uppercase tracking-wider block">
                      Target Project Entity
                    </span>
                    <h3 className="text-base font-bold text-white">
                      {generatedPlan.project?.title || 'Generated Project'}
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-slate-300">
                  {generatedPlan.project?.description || generatedPlan.project?.summary}
                </p>
              </div>

              {/* Tasks List */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Synthesized Milestone Tasks ({generatedPlan.tasks?.length || 0})</span>
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {generatedPlan.tasks?.map((t: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200">{t.title}</span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                          {t.priority || 'medium'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-2">{t.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Architecture Notes & Docs */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span>Documentation & Architecture Notes ({generatedPlan.notes?.length || 0})</span>
                </span>
                <div className="space-y-2">
                  {generatedPlan.notes?.map((n: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-950/80 border border-slate-800 rounded-lg space-y-1 text-xs"
                    >
                      <span className="font-semibold text-slate-200">{n.title}</span>
                      <p className="text-[11px] text-slate-400 font-mono line-clamp-2">
                        {n.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {generatedPlan && (
          <div className="px-6 py-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between">
            <span className="text-xs text-slate-400">
              Ready to instantiate {1 + (generatedPlan.tasks?.length || 0) + (generatedPlan.notes?.length || 0)} interconnected workspace records.
            </span>

            <button
              onClick={handleApply}
              disabled={isApplying}
              className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition shadow-lg"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isApplying ? 'Creating Entities...' : 'Instantiate Roadmap into Workspace'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
