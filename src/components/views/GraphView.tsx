import React, { useState, useMemo } from 'react';
import { DataType, DataRecord, RecordRelationship } from '../../types';
import { getDynamicIcon, COLOR_VARIANTS } from '../../lib/icons';
import { Network, Link2, ZoomIn, ZoomOut, RefreshCw, Eye, Sparkles, Filter } from 'lucide-react';

interface GraphViewProps {
  records: DataRecord[];
  dataTypes: DataType[];
  relationships: RecordRelationship[];
  onOpenRecord: (record: DataRecord) => void;
}

export const GraphView: React.FC<GraphViewProps> = ({
  records,
  dataTypes,
  relationships,
  onOpenRecord,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [filterTypeId, setFilterTypeId] = useState<string>('all');
  const [zoom, setZoom] = useState<number>(1);

  // Compute node positions on a clean radial / cluster layout
  const { nodes, edges } = useMemo(() => {
    const filteredRecords = filterTypeId === 'all'
      ? records
      : records.filter((r) => r.dataTypeId === filterTypeId);

    const recordMap = new Map(filteredRecords.map((r) => [r.id, r]));

    // Projects in center ring, Tasks and Notes in outer rings
    const projectNodes = filteredRecords.filter((r) => r.dataTypeId === 'projects');
    const otherNodes = filteredRecords.filter((r) => r.dataTypeId !== 'projects');

    const calculatedNodes: Array<{
      id: string;
      record: DataRecord;
      x: number;
      y: number;
      type: DataType | undefined;
    }> = [];

    const centerX = 450;
    const centerY = 320;

    // Place projects in an inner circle
    projectNodes.forEach((p, idx) => {
      const angle = (idx / Math.max(projectNodes.length, 1)) * 2 * Math.PI - Math.PI / 2;
      const radius = projectNodes.length === 1 ? 0 : 120;
      calculatedNodes.push({
        id: p.id,
        record: p,
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
        type: dataTypes.find((t) => t.id === p.dataTypeId),
      });
    });

    // Place other nodes in an outer cluster orbiting their related project or distributed
    otherNodes.forEach((node, idx) => {
      // Find if linked to a project
      const rel = relationships.find(
        (r) => r.sourceRecordId === node.id && r.targetTypeId === 'projects'
      );
      const parentProjectNode = rel ? calculatedNodes.find((n) => n.id === rel.targetRecordId) : null;

      if (parentProjectNode) {
        // Cluster around parent project
        const relatedSiblings = otherNodes.filter((o) =>
          relationships.some((r) => r.sourceRecordId === o.id && r.targetRecordId === parentProjectNode.id)
        );
        const siblingIndex = relatedSiblings.findIndex((s) => s.id === node.id);
        const subAngle = (siblingIndex / Math.max(relatedSiblings.length, 1)) * 2 * Math.PI;
        const subRadius = 160 + (siblingIndex % 2) * 40;

        calculatedNodes.push({
          id: node.id,
          record: node,
          x: parentProjectNode.x + Math.cos(subAngle) * subRadius,
          y: parentProjectNode.y + Math.sin(subAngle) * subRadius,
          type: dataTypes.find((t) => t.id === node.dataTypeId),
        });
      } else {
        // Outer general ring
        const angle = (idx / Math.max(otherNodes.length, 1)) * 2 * Math.PI;
        const radius = 250;
        calculatedNodes.push({
          id: node.id,
          record: node,
          x: centerX + Math.cos(angle) * radius,
          y: centerY + Math.sin(angle) * radius,
          type: dataTypes.find((t) => t.id === node.dataTypeId),
        });
      }
    });

    // Calculate connecting edges
    const calculatedEdges = relationships
      .filter((rel) => recordMap.has(rel.sourceRecordId) && recordMap.has(rel.targetRecordId))
      .map((rel) => {
        const sourceNode = calculatedNodes.find((n) => n.id === rel.sourceRecordId);
        const targetNode = calculatedNodes.find((n) => n.id === rel.targetRecordId);
        return {
          id: rel.id,
          source: sourceNode,
          target: targetNode,
          sourceId: rel.sourceRecordId,
          targetId: rel.targetRecordId,
          label: rel.fieldId.replace('_rel', '').replace(/_/g, ' '),
        };
      })
      .filter((e) => e.source && e.target);

    return { nodes: calculatedNodes, edges: calculatedEdges };
  }, [records, relationships, dataTypes, filterTypeId]);

  // Highlight connections
  const connectedNodeIds = useMemo(() => {
    if (!selectedNodeId) return new Set<string>();
    const set = new Set<string>([selectedNodeId]);
    edges.forEach((e) => {
      if (e.sourceId === selectedNodeId) set.add(e.targetId);
      if (e.targetId === selectedNodeId) set.add(e.sourceId);
    });
    return set;
  }, [selectedNodeId, edges]);

  return (
    <div className="h-full flex flex-col bg-slate-950 text-slate-100 overflow-hidden relative select-none">
      {/* Graph Toolbar */}
      <div className="px-6 py-3 border-b border-slate-800 bg-slate-900/80 backdrop-blur-md flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-sky-500/20 text-sky-400 border border-sky-500/30">
            <Network className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-sm text-white flex items-center gap-2">
              Cross-Entity Relationship Graph
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                {edges.length} active links
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Interactive visual topography of linked Projects, Tasks, Notes, and Events
            </p>
          </div>
        </div>

        {/* Filters & Zoom */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Filter type:</span>
            <select
              value={filterTypeId}
              onChange={(e) => setFilterTypeId(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="all">All Entity Types</option>
              {dataTypes.map((dt) => (
                <option key={dt.id} value={dt.id}>
                  {dt.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg p-1">
            <button
              onClick={() => setZoom((z) => Math.max(0.6, z - 0.1))}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-700 transition"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono px-1.5 text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(1.6, z + 0.1))}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-700 transition"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setZoom(1);
                setSelectedNodeId(null);
              }}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-700 transition ml-1"
              title="Reset view"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="flex-1 overflow-auto relative cursor-grab active:cursor-grabbing scrollbar-thin scrollbar-thumb-slate-800">
        <svg
          className="w-full h-full min-w-[900px] min-h-[650px]"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center', transition: 'transform 0.2s ease-out' }}
        >
          {/* Background Grid Pattern */}
          <defs>
            <pattern id="graph-grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#graph-grid)" />

          {/* Connection Edges */}
          {edges.map((edge) => {
            const isHighlighted =
              selectedNodeId &&
              (edge.sourceId === selectedNodeId || edge.targetId === selectedNodeId);

            // Bezier curve calculation
            const sx = edge.source!.x;
            const sy = edge.source!.y;
            const tx = edge.target!.x;
            const ty = edge.target!.y;
            const dx = tx - sx;
            const dy = ty - sy;
            const cx = sx + dx / 2;
            const cy = sy + dy / 2 - 20;

            const pathD = `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`;

            return (
              <g key={edge.id}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={isHighlighted ? '#38bdf8' : 'rgba(148, 163, 184, 0.2)'}
                  strokeWidth={isHighlighted ? 2.5 : 1.2}
                  strokeDasharray={isHighlighted ? 'none' : '4,4'}
                  className="transition-all duration-300"
                />
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isConnected = connectedNodeIds.has(node.id);
            const isDimmed = selectedNodeId && !isConnected;

            const colorInfo = COLOR_VARIANTS[node.type?.color || 'indigo'];
            const isProject = node.record.dataTypeId === 'projects';

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => setSelectedNodeId(isSelected ? null : node.id)}
                onDoubleClick={() => onOpenRecord(node.record)}
                className="cursor-pointer transition-opacity duration-300"
                style={{ opacity: isDimmed ? 0.25 : 1 }}
              >
                {/* Glow ring if selected */}
                {isSelected && (
                  <circle
                    r={isProject ? 42 : 32}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="3"
                    className="animate-pulse"
                  />
                )}

                {/* Node Body Circle */}
                <circle
                  r={isProject ? 34 : 26}
                  className={`transition-transform duration-200 hover:scale-110 ${
                    isProject ? 'fill-indigo-900 stroke-indigo-400' : 'fill-slate-800 stroke-slate-600'
                  }`}
                  strokeWidth="2"
                />

                {/* Node Icon */}
                <foreignObject
                  x={isProject ? -14 : -10}
                  y={isProject ? -14 : -10}
                  width={isProject ? 28 : 20}
                  height={isProject ? 28 : 20}
                  className="pointer-events-none"
                >
                  <div className="w-full h-full flex items-center justify-center text-slate-200">
                    {getDynamicIcon(node.type?.icon || 'FileText', isProject ? 'w-5 h-5 text-indigo-300' : 'w-4 h-4 text-slate-300')}
                  </div>
                </foreignObject>

                {/* Node Label */}
                <text
                  y={isProject ? 48 : 38}
                  textAnchor="middle"
                  className="fill-slate-200 text-[11px] font-medium pointer-events-none drop-shadow-sm select-none"
                >
                  {node.record.title.length > 22
                    ? node.record.title.substring(0, 20) + '...'
                    : node.record.title}
                </text>

                <text
                  y={isProject ? 60 : 49}
                  textAnchor="middle"
                  className="fill-slate-400 text-[9px] font-mono pointer-events-none uppercase"
                >
                  {node.type?.singularName}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Node Inspector Bottom Overlay */}
      {selectedNodeId && (
        <div className="absolute bottom-5 left-6 right-6 max-w-xl mx-auto bg-slate-900/95 border border-slate-700/80 backdrop-blur-xl p-4 rounded-xl shadow-2xl flex items-center justify-between gap-4 z-20">
          {(() => {
            const selectedRecord = records.find((r) => r.id === selectedNodeId);
            const dt = dataTypes.find((t) => t.id === selectedRecord?.dataTypeId);
            if (!selectedRecord) return null;

            return (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <span className="p-2 rounded-lg bg-slate-800 text-indigo-400 border border-slate-700">
                    {getDynamicIcon(dt?.icon || 'FileText', 'w-5 h-5')}
                  </span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono text-indigo-400 uppercase tracking-wider block">
                      {dt?.singularName}
                    </span>
                    <h4 className="text-sm font-semibold text-white truncate">
                      {selectedRecord.title}
                    </h4>
                    <span className="text-xs text-slate-400">
                      Connected to {connectedNodeIds.size - 1} linked objects
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onOpenRecord(selectedRecord)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Open Inspector</span>
                  </button>
                  <button
                    onClick={() => setSelectedNodeId(null)}
                    className="px-2.5 py-1.5 text-xs text-slate-400 hover:text-slate-200 transition"
                  >
                    Dismiss
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
};
