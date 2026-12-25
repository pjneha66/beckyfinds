import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { Continuity, Franchise, Relationship, Universe } from '../../types';
import { useApp } from '../../state/AppStore';
import { getCertaintyLabel, getWorksForUniverse } from '../../lib/catalog';

interface UniverseNodeData {
  id: string;
  name: string;
  shortName: string;
  kind: Universe['kind'];
  color: string;
  certainty: string;
  selected: boolean;
  productionCount: number;
  seasonNoteCount: number;
  onSelect?: (id: string) => void;
}

function UniverseFlowNode({ data }: NodeProps) {
  const d = data as unknown as UniverseNodeData;
  return (
    <div
      className={`universe-node ${d.selected ? 'selected' : ''}`}
      style={{ ['--node-color' as string]: d.color }}
      role="button"
      tabIndex={0}
      aria-label={`${d.name} universe. ${d.productionCount} productions. ${getCertaintyLabel(d.certainty)}.`}
      onClick={() => d.onSelect?.(d.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          d.onSelect?.(d.id);
        }
      }}
    >
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
      <div className="un-top">
        <span className="tag" style={{ color: d.color, borderColor: `${d.color}55`, background: `${d.color}14` }}>
          {d.kind === 'primary' ? 'Primary' : d.kind === 'alternate' ? 'Alternate' : d.kind === 'adjacent' ? 'Adjacent' : d.kind === 'legacy' ? 'Legacy' : 'Unspecified'}
        </span>
        <span className="un-dot" />
      </div>
      <h4>{d.shortName || d.name}</h4>
      <p>
        {d.productionCount} production{d.productionCount === 1 ? '' : 's'}
        {d.seasonNoteCount > 0 ? ` · ${d.seasonNoteCount} partial season mapping` : ''}
      </p>
      <div style={{ marginTop: 7, display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: 'var(--faint)', fontWeight: 700 }}>
        {getCertaintyLabel(d.certainty)}
      </div>
    </div>
  );
}

interface ContinuityNodeData {
  name: string;
  branchType: Continuity['branchType'];
  description: string;
  color: string;
  certainty: string;
  universeName?: string;
}

function ContinuityFlowNode({ data }: NodeProps) {
  const d = data as unknown as ContinuityNodeData;
  return (
    <div className={`continuity-node ${d.branchType === 'root' ? 'root' : ''}`} style={{ ['--node-color' as string]: d.color }}>
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 5 }}>
        <span className="tag" style={{ color: d.color, borderColor: `${d.color}55`, background: `${d.color}14` }}>{d.branchType}</span>
        <span className="faint" style={{ fontSize: 9.5, fontWeight: 800 }}>{d.certainty === 'unconfirmed' ? 'Unconfirmed' : 'Curated'}</span>
      </div>
      <h4>{d.name}</h4>
      <p>{d.description}</p>
    </div>
  );
}

interface AtlasNodeData {
  label: string;
  subtitle: string;
  color: string;
  upcoming: boolean;
  route?: string;
}

function AtlasFlowNode({ data }: NodeProps) {
  const d = data as unknown as AtlasNodeData;
  const navigate = useNavigate();
  const go = () => {
    if (d.route) navigate(d.route);
  };
  return (
    <div
      className={`atlas-node ${d.upcoming ? 'upcoming' : ''}`}
      style={{ ['--node-color' as string]: d.color }}
      role={d.route ? 'button' : undefined}
      tabIndex={d.route ? 0 : undefined}
      aria-label={d.route ? `${d.label} — ${d.subtitle}` : `${d.label} — ${d.subtitle} (upcoming)`}
      onClick={go}
      onKeyDown={(event) => {
        if (d.route && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          go();
        }
      }}
    >
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
      <strong>{d.label}</strong>
      <span>{d.subtitle}</span>
    </div>
  );
}

const nodeTypes = {
  universe: UniverseFlowNode,
  continuity: ContinuityFlowNode,
  atlas: AtlasFlowNode,
};

const REL_COLORS: Record<Relationship['type'], string> = {
  bridge: '#28d58a',
  split: '#ffb454',
  alternate: '#6ea8ff',
  legacy: '#b388ff',
  disputed: '#ff8fc8',
  crossover: '#31d7d0',
};

export function EarthMatrixGraph({
  franchise,
  selectedUniverseId,
  onSelectUniverse,
}: {
  franchise: Franchise;
  selectedUniverseId?: string;
  onSelectUniverse: (universeId: string) => void;
}) {
  const { activeIndex } = useApp();
  const universes = activeIndex.catalog.universes.filter((universe) => universe.franchiseId === franchise.id);
  const relationships = activeIndex.catalog.relationships.filter((relationship) => relationship.franchiseId === franchise.id);

  const nodes: Node[] = useMemo(() => {
    const centerX = 430;
    const centerY = 250;
    return universes.map((universe) => {
      const works = getWorksForUniverse(universe.id, activeIndex);
      const seasonNoteCount = works.filter((item) => item.reason !== 'Primary universe').length;
      const data: UniverseNodeData = {
        id: universe.id,
        name: universe.name,
        shortName: universe.shortName,
        kind: universe.kind,
        color: universe.color,
        certainty: universe.certainty,
        selected: selectedUniverseId === universe.id,
        productionCount: works.length,
        seasonNoteCount,
        onSelect: onSelectUniverse,
      };
      return {
        id: universe.id,
        type: 'universe',
        position: { x: centerX + universe.orbit.x * 112, y: centerY + universe.orbit.y * 92 },
        data: data as unknown as Record<string, unknown>,
        draggable: false,
        selectable: false,
      };
    });
  }, [universes, selectedUniverseId, onSelectUniverse, activeIndex]);

  const edges: Edge[] = useMemo(() => {
    return relationships.map((relationship) => {
      const color = REL_COLORS[relationship.type] ?? '#94a2c1';
      const uncertain = relationship.certainty === 'unconfirmed';
      return {
        id: relationship.id,
        source: relationship.fromUniverseId,
        target: relationship.toUniverseId,
        label: relationship.label,
        type: 'default',
        animated: relationship.type === 'crossover',
        style: { stroke: color, strokeWidth: 1.8, strokeDasharray: uncertain ? '6 5' : undefined },
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 18, height: 18 },
        labelStyle: { fill: 'var(--muted)', fontSize: 10, fontWeight: 800 },
        labelBgStyle: { fill: 'var(--surface-solid)', fillOpacity: 0.92, stroke: 'var(--border)' },
        labelBgPadding: [6, 4] as [number, number],
        labelBgBorderRadius: 6,
      };
    });
  }, [relationships]);

  return (
    <div className="graph-shell" aria-label={`${franchise.name} EarthMatrix. Interactive universe relationship diagram. An accessible list alternative follows below.`}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.26 }}
        minZoom={0.35}
        maxZoom={1.8}
        zoomOnScroll={false}
        panOnScroll={false}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        proOptions={{ hideAttribution: true }}
        onInit={(instance) => {
          window.setTimeout(() => {
            void instance.fitView({ padding: 0.26 });
          }, 90);
        }}
      >
        <Background color="rgba(148,162,193,0.18)" gap={26} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}

export function CanonTreeGraph({ franchise }: { franchise: Franchise }) {
  const { activeIndex } = useApp();
  const continuities = activeIndex.catalog.continuities.filter((continuity) => continuity.franchiseId === franchise.id);
  const universeColor = new Map(activeIndex.catalog.universes.filter((u) => u.franchiseId === franchise.id).map((u) => [u.id, u.color]));

  const { nodes, edges } = useMemo(() => {
    const root = continuities.find((continuity) => continuity.branchType === 'root');
    const children = continuities.filter((continuity) => continuity.parentId === root?.id);
    const spacing = 266;
    const startX = 40;
    const childY = 230;
    const nodeList: Node[] = [];
    if (root) {
      nodeList.push({
        id: root.id,
        type: 'continuity',
        position: { x: startX + ((children.length - 1) * spacing) / 2, y: 10 },
        data: {
          name: root.name,
          branchType: root.branchType,
          description: root.description,
          color: franchise.accent,
          certainty: root.certainty,
        } as unknown as Record<string, unknown>,
        draggable: false,
        selectable: false,
      });
    }
    children.forEach((child, index) => {
      const color = child.universeId ? universeColor.get(child.universeId) ?? franchise.accent : franchise.accent;
      nodeList.push({
        id: child.id,
        type: 'continuity',
        position: { x: startX + index * spacing, y: childY },
        data: {
          name: child.name,
          branchType: child.branchType,
          description: child.description,
          color,
          certainty: child.certainty,
        } as unknown as Record<string, unknown>,
        draggable: false,
        selectable: false,
      });
    });
    const edgeList: Edge[] = children
      .filter((child) => root)
      .map((child) => {
        const color = child.universeId ? universeColor.get(child.universeId) ?? franchise.accent : franchise.accent;
        return {
          id: `${root!.id}-${child.id}`,
          source: root!.id,
          target: child.id,
          label: child.branchType,
          style: { stroke: color, strokeWidth: 1.7, strokeDasharray: child.certainty === 'unconfirmed' ? '6 5' : undefined },
          labelStyle: { fill: 'var(--muted)', fontSize: 10, fontWeight: 800 },
          labelBgStyle: { fill: 'var(--surface-solid)', fillOpacity: 0.92 },
          labelBgPadding: [6, 4] as [number, number],
          labelBgBorderRadius: 6,
        };
      });
    return { nodes: nodeList, edges: edgeList };
  }, [continuities, universeColor, franchise]);

  return (
    <div className="graph-shell" aria-label={`${franchise.name} CanonTree. Branching continuity diagram with an accessible text list below.`}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        minZoom={0.3}
        maxZoom={1.6}
        zoomOnScroll={false}
        panOnScroll={false}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        proOptions={{ hideAttribution: true }}
        onInit={(instance) => {
          window.setTimeout(() => {
            void instance.fitView({ padding: 0.26 });
          }, 90);
        }}
      >
        <Background color="rgba(148,162,193,0.16)" gap={26} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}

export function TimelineAtlasGraph() {
  const { activeCatalog, previewDraft } = useApp();
  const visibleFranchises = activeCatalog.franchises.filter((franchise) => franchise.status === 'published' || franchise.status === 'upcoming' || previewDraft);

  const { nodes, edges } = useMemo(() => {
    const nodeList: Node[] = [];
    const edgeList: Edge[] = [];
    const published = visibleFranchises.filter((franchise) => franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming'));
    const upcoming = visibleFranchises.filter((franchise) => franchise.status === 'upcoming' || (!previewDraft && franchise.status !== 'published'));
    const franchiseY = new Map<string, number>();
    published.forEach((franchise, index) => {
      const y = index * 330;
      franchiseY.set(franchise.id, y);
      nodeList.push({
        id: `franchise:${franchise.id}`,
        type: 'atlas',
        position: { x: 20, y },
        data: {
          label: franchise.name,
          subtitle: `${franchise.modes.filter((mode) => mode.enabled).length} orders · published`,
          color: franchise.accent,
          upcoming: false,
          route: `/franchise/${franchise.slug}`,
        } as unknown as Record<string, unknown>,
        draggable: false,
        selectable: false,
      });
      const universes = activeCatalog.universes.filter((universe) => universe.franchiseId === franchise.id);
      universes.forEach((universe, uIndex) => {
        const spread = (uIndex - (universes.length - 1) / 2) * 95;
        nodeList.push({
          id: `universe:${universe.id}`,
          type: 'atlas',
          position: { x: 380, y: y + spread },
          data: {
            label: universe.shortName || universe.name,
            subtitle: universe.kind,
            color: universe.color,
            upcoming: false,
            route: `/franchise/${franchise.slug}/multiverse?universe=${universe.id}`,
          } as unknown as Record<string, unknown>,
          draggable: false,
          selectable: false,
        });
        edgeList.push({
          id: `edge:${franchise.id}:${universe.id}`,
          source: `franchise:${franchise.id}`,
          target: `universe:${universe.id}`,
          style: { stroke: universe.color, strokeWidth: 1.4, strokeOpacity: 0.6 },
          animated: false,
        });
      });
    });
    const upcomingStartY = published.length * 330 + 30;
    upcoming.forEach((franchise, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      nodeList.push({
        id: `franchise:${franchise.id}`,
        type: 'atlas',
        position: { x: 20 + col * 250, y: upcomingStartY + row * 96 },
        data: {
          label: franchise.name,
          subtitle: 'upcoming franchise',
          color: franchise.accent,
          upcoming: true,
        } as unknown as Record<string, unknown>,
        draggable: false,
        selectable: false,
      });
    });
    return { nodes: nodeList, edges: edgeList };
  }, [visibleFranchises, activeCatalog, previewDraft]);

  return (
    <div className="graph-shell" style={{ height: 620 }} aria-label="Timeline Atlas. Global map of franchises and connected universes. Accessible list follows below.">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.2}
        maxZoom={1.6}
        zoomOnScroll={false}
        panOnScroll={false}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        proOptions={{ hideAttribution: true }}
        onInit={(instance) => {
          window.setTimeout(() => {
            void instance.fitView({ padding: 0.26 });
          }, 90);
        }}
      >
        <Background color="rgba(148,162,193,0.16)" gap={26} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
