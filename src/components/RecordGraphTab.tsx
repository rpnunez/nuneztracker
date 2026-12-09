import React, { useState, useMemo } from 'react';
import { DataRecord, DataType, CustomField, RecordRelationship } from '../types';
import {
  Network,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  FolderKanban,
  CheckSquare,
  FileText,
  Calendar,
  Layers,
  ArrowRight,
  ExternalLink,
  Eye,
  Filter,
  Search,
  Compass,
  Sparkles,
  Tag,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

interface RecordGraphTabProps {
  currentRecord: DataRecord;
  dataTypes: DataType[];
  customFields: CustomField[];
  allRecords: DataRecord[];
  relationships: RecordRelationship[];
  onOpenLinkedRecord: (recordId: string) => void;
}

interface GraphNode {
  id: string;
  record: DataRecord;
  type: DataType | undefined;
  x: number;
  y: number;
  isCenter: boolean;
  direction: 'center' | 'outgoing' | 'incoming' | 'both';
  relLabel: string;
}

interface GraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  sourceNode: GraphNode;
  targetNode: GraphNode;
  label: string;
  direction: 'outgoing' | 'incoming';
}

export const RecordGraphTab: React.FC<RecordGraphTabProps> = ({
  currentRecord,
  dataTypes,
  customFields,
  allRecords,
  relationships,
  onOpenLinkedRecord,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [filterTypeId, setFilterTypeId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Icon helper
  const getNodeIcon = (iconName?: string, className = 'w-4 h-4') => {
    switch (iconName) {
      case 'FolderKanban':
        return <FolderKanban className={className} />;
      case 'CheckSquare':
        return <CheckSquare className={className} />;
      case 'FileText':
        return <FileText className={className} />;
      case 'Calendar':
        return <Calendar className={className} />;
      default:
        return <Layers className={className} />;
    }
  };

  // Color mapping
  const getTypeColorTheme = (color?: string) => {
    switch (color) {
      case 'indigo':
        return {
          stroke: '#6366f1',
          bg: '#1e1b4b',
          pillBg: '#4338ca',
          text: '#c7d2fe',
          glow: 'rgba(99, 102, 241, 0.4)',
          badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
        };
      case 'emerald':
        return {
          stroke: '#10b981',
          bg: '#064e3b',
          pillBg: '#047857',
          text: '#a7f3d0',
          glow: 'rgba(16, 185, 129, 0.4)',
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        };
      case 'amber':
        return {
          stroke: '#f59e0b',
          bg: '#451a03',
          pillBg: '#b45309',
          text: '#fde68a',
          glow: 'rgba(245, 158, 11, 0.4)',
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        };
      case 'rose':
        return {
          stroke: '#f43f5e',
          bg: '#4c0519',
          pillBg: '#be123c',
          text: '#fecdd3',
          glow: 'rgba(244, 63, 94, 0.4)',
          badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
        };
      case 'sky':
        return {
          stroke: '#0ea5e9',
          bg: '#082f49',
          pillBg: '#0284c7',
          text: '#bae6fd',
          glow: 'rgba(14, 165, 233, 0.4)',
          badge: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
        };
      default:
        return {
          stroke: '#8b5cf6',
          bg: '#2e1065',
          pillBg: '#6d28d9',
          text: '#ddd6fe',
          glow: 'rgba(139, 92, 246, 0.4)',
          badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        };
    }
  };

  // Helper to extract status, priority, or category from record
  const getRecordAttributes = (rec: DataRecord) => {
    const fields = rec.fields || {};
    let statusLabel = '';
    let statusColor = 'slate';
    let priorityLabel = '';
    let priorityColor = 'slate';
    let dateLabel = '';
    let categoryLabel = '';

    // Task fields
    if (fields.task_status) {
      const opt = customFields.find((f) => f.id === 'task_status')?.options?.find((o) => o.value === fields.task_status);
      statusLabel = opt?.label || fields.task_status;
      statusColor = opt?.color || 'blue';
    } else if (fields.proj_status) {
      const opt = customFields.find((f) => f.id === 'proj_status')?.options?.find((o) => o.value === fields.proj_status);
      statusLabel = opt?.label || fields.proj_status;
      statusColor = opt?.color || 'emerald';
    }

    if (fields.task_priority) {
      priorityLabel = String(fields.task_priority).toUpperCase();
      priorityColor = fields.task_priority === 'urgent' ? 'rose' : fields.task_priority === 'high' ? 'amber' : 'sky';
    }

    if (fields.note_category) {
      const opt = customFields.find((f) => f.id === 'note_category')?.options?.find((o) => o.value === fields.note_category);
      categoryLabel = opt?.label || fields.note_category;
    }

    if (fields.task_due_date) {
      dateLabel = `Due ${fields.task_due_date}`;
    } else if (fields.event_date) {
      try {
        dateLabel = new Date(fields.event_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
      } catch {
        dateLabel = fields.event_date;
      }
    } else if (fields.proj_target_date) {
      dateLabel = `Launch ${fields.proj_target_date}`;
    }

    return { statusLabel, statusColor, priorityLabel, priorityColor, dateLabel, categoryLabel };
  };

  // Compute graph geometry
  const { nodes, edges, typeCounts } = useMemo(() => {
    // 1. Gather all direct connected records
    const outgoing = relationships.filter((r) => r.sourceRecordId === currentRecord.id);
    const incoming = relationships.filter((r) => r.targetRecordId === currentRecord.id);

    const connectedMap = new Map<string, { record: DataRecord; direction: 'outgoing' | 'incoming' | 'both'; relLabel: string }>();

    outgoing.forEach((rel) => {
      const target = allRecords.find((r) => r.id === rel.targetRecordId);
      if (target) {
        connectedMap.set(target.id, {
          record: target,
          direction: 'outgoing',
          relLabel: rel.fieldId.replace(/_rel|_id/g, '').replace(/_/g, ' '),
        });
      }
    });

    incoming.forEach((rel) => {
      const source = allRecords.find((r) => r.id === rel.sourceRecordId);
      if (source) {
        const existing = connectedMap.get(source.id);
        connectedMap.set(source.id, {
          record: source,
          direction: existing ? 'both' : 'incoming',
          relLabel: existing ? `${existing.relLabel}, ${rel.fieldId}` : rel.fieldId.replace(/_rel|_id/g, '').replace(/_/g, ' '),
        });
      }
    });

    // Counts per data type
    const counts: Record<string, number> = {};
    connectedMap.forEach((item) => {
      const dtId = item.record.dataTypeId;
      counts[dtId] = (counts[dtId] || 0) + 1;
    });

    // Filter connected items if filterTypeId is active
    const filteredConnected = Array.from(connectedMap.values()).filter((item) => {
      if (filterTypeId !== 'all' && item.record.dataTypeId !== filterTypeId) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        return item.record.title.toLowerCase().includes(query) || item.record.dataTypeId.toLowerCase().includes(query);
      }
      return true;
    });

    // Layout configuration
    const centerX = 475;
    const centerY = 340;

    const calculatedNodes: GraphNode[] = [];

    // Center Node (The Current Record)
    const centerType = dataTypes.find((dt) => dt.id === currentRecord.dataTypeId);
    calculatedNodes.push({
      id: currentRecord.id,
      record: currentRecord,
      type: centerType,
      x: centerX,
      y: centerY,
      isCenter: true,
      direction: 'center',
      relLabel: 'Self',
    });

    // Group connected records by type to organize them into clustered radial sectors
    const groupedByType: Record<string, typeof filteredConnected> = {};
    filteredConnected.forEach((item) => {
      const dt = item.record.dataTypeId;
      if (!groupedByType[dt]) groupedByType[dt] = [];
      groupedByType[dt].push(item);
    });

    const typeKeys = Object.keys(groupedByType);
    const totalTypes = Math.max(typeKeys.length, 1);

    // Distribute sectors around the circle
    let currentGlobalIndex = 0;
    const totalNodesCount = filteredConnected.length;

    typeKeys.forEach((tKey, typeIndex) => {
      const groupItems = groupedByType[tKey];
      // Sector angle bounds
      const sectorArc = (2 * Math.PI) / totalTypes;
      const sectorStart = typeIndex * sectorArc - Math.PI / 2;

      groupItems.forEach((item, itemIdx) => {
        // Calculate angle within sector with small padding
        const fraction = groupItems.length === 1 ? 0.5 : (itemIdx + 0.5) / groupItems.length;
        const angle = sectorStart + fraction * sectorArc;

        // Radius: stagger radius slightly so adjacent labels don't overlap
        const baseRadius = totalNodesCount > 10 ? 250 : 220;
        const radius = baseRadius + (itemIdx % 3) * 35;

        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;

        calculatedNodes.push({
          id: item.record.id,
          record: item.record,
          type: dataTypes.find((dt) => dt.id === item.record.dataTypeId),
          x,
          y,
          isCenter: false,
          direction: item.direction,
          relLabel: item.relLabel,
        });

        currentGlobalIndex++;
      });
    });

    // Create Edges
    const calculatedEdges: GraphEdge[] = [];
    const nodeMap = new Map<string, GraphNode>();
    calculatedNodes.forEach((n) => nodeMap.set(n.id, n));

    const centerNode = nodeMap.get(currentRecord.id);

    if (centerNode) {
      calculatedNodes.forEach((node) => {
        if (node.isCenter) return;

        // Determine edge label from relationships
        const forwardRel = outgoing.find((r) => r.targetRecordId === node.id);
        const backwardRel = incoming.find((r) => r.sourceRecordId === node.id);

        let label = 'connected';
        let direction: 'outgoing' | 'incoming' = 'incoming';

        if (forwardRel) {
          label = forwardRel.fieldId.replace(/_rel|_id/g, '').replace(/_/g, ' ');
          direction = 'outgoing';
        } else if (backwardRel) {
          label = backwardRel.fieldId.replace(/_rel|_id/g, '').replace(/_/g, ' ');
          direction = 'incoming';
        }

        calculatedEdges.push({
          id: `edge_${centerNode.id}_${node.id}`,
          sourceId: direction === 'outgoing' ? centerNode.id : node.id,
          targetId: direction === 'outgoing' ? node.id : centerNode.id,
          sourceNode: direction === 'outgoing' ? centerNode : node,
          targetNode: direction === 'outgoing' ? node : centerNode,
          label,
          direction,
        });
      });
    }

    return { nodes: calculatedNodes, edges: calculatedEdges, typeCounts: counts };
  }, [currentRecord, relationships, allRecords, dataTypes, filterTypeId, searchQuery]);

  // Selected or Hovered details
  const activeNode = useMemo(() => {
    const id = selectedNodeId || hoveredNodeId;
    if (!id) return null;
    return nodes.find((n) => n.id === id) || null;
  }, [selectedNodeId, hoveredNodeId, nodes]);

  return (
    <div className="flex flex-col h-[580px] bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden relative select-none shadow-2xl">
      {/* Top Controls Toolbar */}
      <div className="px-5 py-3 bg-slate-900/90 border-b border-slate-800/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 z-10 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
            <Network className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <span>Cross-Entity Knowledge Topography</span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-mono border border-indigo-500/30">
                {edges.length} Active Links
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Interactive visual topography centered on <strong className="text-slate-200">"{currentRecord.title}"</strong>
            </p>
          </div>
        </div>

        {/* Filter and Zoom Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Quick search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter nodes..."
              className="pl-8 pr-2.5 py-1 bg-slate-800/90 border border-slate-700 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-32 sm:w-40"
            />
          </div>

          {/* Type Filter dropdown */}
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <select
              value={filterTypeId}
              onChange={(e) => setFilterTypeId(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="all">All Types ({Object.values(typeCounts).reduce((a, b) => a + b, 0)})</option>
              {dataTypes
                .filter((dt) => (typeCounts[dt.id] || 0) > 0)
                .map((dt) => (
                  <option key={dt.id} value={dt.id}>
                    {dt.name} ({typeCounts[dt.id]})
                  </option>
                ))}
            </select>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1 bg-slate-800/90 border border-slate-700/80 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, z - 0.1))}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-700 transition cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono px-1.5 text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, z + 0.1))}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-700 transition cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setSelectedNodeId(null);
                setSearchQuery('');
                setFilterTypeId('all');
              }}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-700 transition ml-0.5 cursor-pointer"
              title="Reset view"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Canvas Viewport */}
      <div className="flex-1 overflow-auto relative cursor-grab active:cursor-grabbing scrollbar-thin scrollbar-thumb-slate-800">
        {edges.length === 0 && !currentRecord ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-3">
            <Network className="w-12 h-12 text-slate-600" />
            <h4 className="text-sm font-bold text-slate-300">No Graph Relationships Available</h4>
            <p className="text-xs text-slate-500 max-w-sm">
              Link this record to tasks, notes, or events in the editor to generate a cross-entity knowledge topography.
            </p>
          </div>
        ) : (
          <svg
            className="w-full h-full min-w-[950px] min-h-[620px]"
            viewBox="0 0 950 620"
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'center center',
              transition: 'transform 0.15s ease-out',
            }}
          >
            {/* Background Grid Pattern */}
            <defs>
              <pattern id="modal-graph-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(255, 255, 255, 0.035)" strokeWidth="1" />
                <circle cx="16" cy="16" r="0.8" fill="rgba(255, 255, 255, 0.08)" />
              </pattern>

              {/* Arrow Markers for Directed Edges */}
              <marker
                id="arrow-incoming"
                viewBox="0 0 10 10"
                refX="22"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#6366f1" />
              </marker>

              <marker
                id="arrow-outgoing"
                viewBox="0 0 10 10"
                refX="22"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#38bdf8" />
              </marker>

              {/* Radial Center Pulse Glow */}
              <radialGradient id="center-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
                <stop offset="60%" stopColor="#6366f1" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
              </radialGradient>
            </defs>

            <rect width="100%" height="100%" fill="url(#modal-graph-grid)" />

            {/* Glowing Aura around Center Record */}
            <circle cx="475" cy="340" r="160" fill="url(#center-glow)" pointerEvents="none" />
            <circle cx="475" cy="340" r="230" fill="none" stroke="rgba(99, 102, 241, 0.12)" strokeDasharray="4,6" pointerEvents="none" />

            {/* Connection Edges */}
            {edges.map((edge) => {
              const isSourceSelected = selectedNodeId === edge.sourceId || hoveredNodeId === edge.sourceId;
              const isTargetSelected = selectedNodeId === edge.targetId || hoveredNodeId === edge.targetId;
              const isHighlighted = isSourceSelected || isTargetSelected;

              const sx = edge.sourceNode.x;
              const sy = edge.sourceNode.y;
              const tx = edge.targetNode.x;
              const ty = edge.targetNode.y;

              const dx = tx - sx;
              const dy = ty - sy;
              const cx = sx + dx / 2;
              const cy = sy + dy / 2 - 18;

              const pathD = `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`;

              return (
                <g key={edge.id} className="transition-all duration-200">
                  <path
                    d={pathD}
                    fill="none"
                    stroke={isHighlighted ? '#818cf8' : 'rgba(148, 163, 184, 0.22)'}
                    strokeWidth={isHighlighted ? 2.8 : 1.3}
                    strokeDasharray={isHighlighted ? 'none' : '4,4'}
                    markerEnd={edge.direction === 'outgoing' ? 'url(#arrow-outgoing)' : 'url(#arrow-incoming)'}
                    className="transition-all duration-200"
                  />
                  {/* Subtle Label at Curve Midpoint */}
                  <g transform={`translate(${cx}, ${cy})`}>
                    <rect
                      x="-36"
                      y="-8"
                      width="72"
                      height="16"
                      rx="8"
                      fill={isHighlighted ? '#1e1b4b' : '#0f172a'}
                      stroke={isHighlighted ? '#6366f1' : '#334155'}
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fill={isHighlighted ? '#c7d2fe' : '#94a3b8'}
                      fontSize="9"
                      fontWeight="600"
                      fontFamily="monospace"
                      letterSpacing="0.02em"
                    >
                      {edge.label.length > 12 ? `${edge.label.substring(0, 10)}..` : edge.label}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Orbiting / Connected Nodes */}
            {nodes
              .filter((n) => !n.isCenter)
              .map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isHovered = hoveredNodeId === node.id;
                const isCurrentActive = isSelected || isHovered;
                const theme = getTypeColorTheme(node.type?.color);
                const attrs = getRecordAttributes(node.record);

                const cardWidth = 156;
                const cardHeight = 62;
                const halfW = cardWidth / 2;
                const halfH = cardHeight / 2;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    className="cursor-pointer transition-transform duration-150"
                    onMouseEnter={() => setHoveredNodeId(node.id)}
                    onMouseLeave={() => setHoveredNodeId(null)}
                    onClick={() => setSelectedNodeId(node.id === selectedNodeId ? null : node.id)}
                    onDoubleClick={() => onOpenLinkedRecord(node.id)}
                  >
                    {/* Hover Glow Effect */}
                    {isCurrentActive && (
                      <rect
                        x={-halfW - 4}
                        y={-halfH - 4}
                        width={cardWidth + 8}
                        height={cardHeight + 8}
                        rx="16"
                        fill="none"
                        stroke={theme.stroke}
                        strokeWidth="3"
                        strokeOpacity="0.5"
                      />
                    )}

                    {/* Node Card Body */}
                    <rect
                      x={-halfW}
                      y={-halfH}
                      width={cardWidth}
                      height={cardHeight}
                      rx="12"
                      fill="#0f172a"
                      stroke={isCurrentActive ? theme.stroke : 'rgba(255, 255, 255, 0.12)'}
                      strokeWidth={isCurrentActive ? 2 : 1}
                      className="transition-colors duration-150"
                    />

                    {/* Left Color Accent Strip */}
                    <rect
                      x={-halfW}
                      y={-halfH}
                      width="5"
                      height={cardHeight}
                      rx="3"
                      fill={theme.stroke}
                    />

                    {/* Type Badge & Icon */}
                    <g transform={`translate(${-halfW + 12}, ${-halfH + 14})`}>
                      <circle cx="6" cy="4" r="7" fill={theme.bg} stroke={theme.stroke} strokeWidth="1" />
                      <text
                        x="18"
                        y="8"
                        fill={theme.text}
                        fontSize="9"
                        fontWeight="700"
                        letterSpacing="0.05em"
                      >
                        {node.type?.singularName?.toUpperCase() || 'RECORD'}
                      </text>
                    </g>

                    {/* Node Title */}
                    <text
                      x={-halfW + 12}
                      y={-halfH + 34}
                      fill={isCurrentActive ? '#ffffff' : '#f1f5f9'}
                      fontSize="11"
                      fontWeight="600"
                      className="select-none"
                    >
                      {node.record.title.length > 18
                        ? `${node.record.title.substring(0, 16)}…`
                        : node.record.title}
                    </text>

                    {/* Bottom Metadata Pill: Status or Date */}
                    <g transform={`translate(${-halfW + 12}, ${-halfH + 48})`}>
                      {attrs.statusLabel ? (
                        <>
                          <circle cx="3" cy="2" r="2.5" fill={attrs.statusColor === 'emerald' ? '#10b981' : attrs.statusColor === 'rose' ? '#f43f5e' : '#38bdf8'} />
                          <text x="9" y="5" fill="#94a3b8" fontSize="9" fontWeight="500">
                            {attrs.statusLabel}
                          </text>
                        </>
                      ) : attrs.dateLabel ? (
                        <text x="0" y="5" fill="#94a3b8" fontSize="9" fontWeight="500">
                          {attrs.dateLabel}
                        </text>
                      ) : (
                        <text x="0" y="5" fill="#64748b" fontSize="9" fontWeight="500">
                          {node.record.id}
                        </text>
                      )}
                    </g>

                    {/* Quick Jump Arrow on Hover */}
                    {isCurrentActive && (
                      <g transform={`translate(${halfW - 20}, ${-halfH + 10})`}>
                        <circle cx="6" cy="6" r="8" fill={theme.stroke} />
                        <path
                          d="M 4 6 L 8 6 M 6 4 L 8 6 L 6 8"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                        />
                      </g>
                    )}
                  </g>
                );
              })}

            {/* Center Node (Current Record - Visually Prominent) */}
            {(() => {
              const centerNode = nodes.find((n) => n.isCenter);
              if (!centerNode) return null;
              const theme = getTypeColorTheme(centerNode.type?.color);
              const attrs = getRecordAttributes(centerNode.record);

              const w = 210;
              const h = 86;
              const halfW = w / 2;
              const halfH = h / 2;

              return (
                <g
                  transform={`translate(${centerNode.x}, ${centerNode.y})`}
                  className="cursor-pointer"
                  onClick={() => setSelectedNodeId(centerNode.id)}
                >
                  {/* Outer Pulsing Glow */}
                  <rect
                    x={-halfW - 6}
                    y={-halfH - 6}
                    width={w + 12}
                    height={h + 12}
                    rx="20"
                    fill="none"
                    stroke={theme.stroke}
                    strokeWidth="2.5"
                    strokeOpacity="0.4"
                    strokeDasharray="6,4"
                  />

                  {/* Center Card Background */}
                  <rect
                    x={-halfW}
                    y={-halfH}
                    width={w}
                    height={h}
                    rx="16"
                    fill="#1e1b4b"
                    stroke="#818cf8"
                    strokeWidth="2"
                  />

                  {/* Top Eyebrow: Current Record Indicator */}
                  <g transform={`translate(${-halfW + 14}, ${-halfH + 18})`}>
                    <rect x="0" y="0" width="102" height="18" rx="9" fill="#4338ca" />
                    <circle cx="9" cy="9" r="3.5" fill="#a5b4fc" />
                    <text x="18" y="12.5" fill="#ffffff" fontSize="9" fontWeight="700" letterSpacing="0.06em">
                      CURRENT RECORD
                    </text>
                  </g>

                  {/* Center Node Title */}
                  <text
                    x={-halfW + 14}
                    y={-halfH + 48}
                    fill="#ffffff"
                    fontSize="13"
                    fontWeight="700"
                    className="select-none"
                  >
                    {centerNode.record.title.length > 22
                      ? `${centerNode.record.title.substring(0, 20)}…`
                      : centerNode.record.title}
                  </text>

                  {/* Subtitle / Type Name */}
                  <text
                    x={-halfW + 14}
                    y={-halfH + 68}
                    fill="#c7d2fe"
                    fontSize="10"
                    fontWeight="500"
                  >
                    {centerNode.type?.name || 'Initiative'} • {edges.length} connections
                  </text>
                </g>
              );
            })()}
          </svg>
        )}
      </div>

      {/* Floating Node Detail / Inspector Card (Bottom-Right) */}
      {activeNode && !activeNode.isCenter && (
        <div className="absolute bottom-4 right-4 max-w-sm w-full p-4 bg-slate-900/95 border border-slate-700/90 rounded-2xl shadow-2xl backdrop-blur-md text-white z-20 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${getTypeColorTheme(activeNode.type?.color).badge}`}>
                {activeNode.type?.singularName || 'Record'}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {activeNode.record.id}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedNodeId(null);
                setHoveredNodeId(null);
              }}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <h4 className="text-sm font-bold text-white line-clamp-1 mb-1.5">
            {activeNode.record.title}
          </h4>

          {/* Quick attributes preview */}
          {(() => {
            const attrs = getRecordAttributes(activeNode.record);
            return (
              <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-300 mb-3">
                {attrs.statusLabel && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                    {attrs.statusLabel}
                  </span>
                )}
                {attrs.priorityLabel && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-medium">
                    {attrs.priorityLabel}
                  </span>
                )}
                {attrs.categoryLabel && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                    {attrs.categoryLabel}
                  </span>
                )}
                {attrs.dateLabel && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-400">
                    <Clock className="w-3 h-3" />
                    {attrs.dateLabel}
                  </span>
                )}
              </div>
            );
          })()}

          {/* Action button to open that record in view modal */}
          <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => onOpenLinkedRecord(activeNode.id)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition cursor-pointer shadow-md shadow-indigo-900/30"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Inspect {activeNode.type?.singularName || 'Record'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Legend Bar */}
      <div className="px-5 py-2.5 bg-slate-900/90 border-t border-slate-800/80 backdrop-blur-md flex items-center justify-between flex-wrap gap-2 text-xs text-slate-400 flex-shrink-0 z-10">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-[11px] font-semibold text-slate-300">Legend:</span>
          {dataTypes.map((dt) => {
            const count = typeCounts[dt.id] || 0;
            const theme = getTypeColorTheme(dt.color);
            return (
              <span
                key={dt.id}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                  count > 0 ? theme.badge : 'bg-slate-800/40 text-slate-500 border-slate-700/40'
                }`}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: theme.stroke }} />
                <span>{dt.name}</span>
                <span className="opacity-70 font-mono">({count})</span>
              </span>
            );
          })}
        </div>

        <span className="text-[10px] text-slate-500 hidden sm:inline">
          Click any node to inspect • Double-click to navigate
        </span>
      </div>
    </div>
  );
};
