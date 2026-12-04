import { BadRequestError, NotFoundError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { isSupabaseRestCatalogActive, supabaseCatalog } from '../lib/supabase-catalog';

interface MapNode {
  id: string;
  label: string;
  type: string;
  x: number;
  y: number;
  floor: string;
  accessible: boolean;
}

interface MapEdge {
  from: string;
  to: string;
  distanceMeters: number;
  accessible: boolean;
}

interface ParsedStationMap {
  stationCode: string;
  stationName: string;
  scaleNote: string;
  nodes: MapNode[];
  edges: MapEdge[];
}

export const stationService = {
  async searchStations(q?: string) {
    const query = q?.trim();
    if (isSupabaseRestCatalogActive()) {
      const stations = await supabaseCatalog.getActiveStations();
      if (!query) {
        return [...stations].sort((a, b) => a.code.localeCompare(b.code)).slice(0, 25);
      }
      const upper = query.toUpperCase();
      return [...stations]
        .sort((a, b) => a.name.localeCompare(b.name))
        .filter(
          (s) =>
            s.code.toUpperCase().includes(upper) ||
            s.name.toLowerCase().includes(query.toLowerCase()) ||
            s.city.toLowerCase().includes(query.toLowerCase()) ||
            s.state.toLowerCase().includes(query.toLowerCase())
        );
    }

    if (!query) {
      return prisma.station.findMany({
        where: { isActive: true },
        orderBy: { code: 'asc' },
        take: 25,
      });
    }

    const upper = query.toUpperCase();
    const stations = await prisma.station.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });

    return stations.filter(
      (s) =>
        s.code.toUpperCase().includes(upper) ||
        s.name.toLowerCase().includes(query.toLowerCase()) ||
        s.city.toLowerCase().includes(query.toLowerCase()) ||
        s.state.toLowerCase().includes(query.toLowerCase())
    );
  },

  async getStationDetails(idOrCode: string) {
    const station = isSupabaseRestCatalogActive()
      ? await supabaseCatalog.getStationWithDetails(idOrCode)
      : await prisma.station.findFirst({
          where: {
            OR: [{ id: idOrCode }, { code: idOrCode.toUpperCase() }],
          },
          include: {
            platforms: { orderBy: { platformNumber: 'asc' } },
            facilities: true,
            maps: { orderBy: { createdAt: 'desc' }, take: 1 },
            foodPartners: { where: { isActive: true } },
          },
        });

    if (!station) {
      throw new NotFoundError(`Station '${idOrCode}' not found`, 'STATION_NOT_FOUND');
    }

    return station;
  },

  async getStationNavigation(idOrCode: string, fromNodeId?: string, toNodeId?: string, accessibleOnly = false) {
    const station = await this.getStationDetails(idOrCode);
    const mapRecord = station.maps[0];

    if (!mapRecord) {
      return {
        station: {
          id: station.id,
          code: station.code,
          name: station.name,
          hasDetailedMap: false,
        },
        isApproximate: true,
        verificationWarning: 'Detailed indoor station GIS is unavailable; approximate schematic orientation shown.',
        nodes: [],
        edges: [],
        route: null,
      };
    }

    const parsed = JSON.parse(mapRecord.geoJsonData) as ParsedStationMap;
    let route: {
      fromNode: MapNode;
      toNode: MapNode;
      accessibleOnly: boolean;
      totalDistanceMeters: number;
      estimatedWalkMinutes: number;
      steps: Array<{ nodeId: string; label: string; type: string; floor: string; x: number; y: number }>;
      instructions: string[];
    } | null = null;

    if (fromNodeId && toNodeId) {
      const fromNode = parsed.nodes.find((n) => n.id === fromNodeId);
      const toNode = parsed.nodes.find((n) => n.id === toNodeId);
      if (!fromNode || !toNode) {
        throw new BadRequestError('Invalid start or destination station node selected', 'INVALID_MAP_NODE');
      }

      // Dijkstra shortest-path across bidirectional graph
      const adj = new Map<string, Array<{ neighbor: string; weight: number }>>();
      for (const n of parsed.nodes) adj.set(n.id, []);

      for (const e of parsed.edges) {
        if (accessibleOnly && !e.accessible) continue;
        adj.get(e.from)?.push({ neighbor: e.to, weight: e.distanceMeters });
        adj.get(e.to)?.push({ neighbor: e.from, weight: e.distanceMeters });
      }

      const dist = new Map<string, number>();
      const prev = new Map<string, string | null>();
      const visited = new Set<string>();

      for (const n of parsed.nodes) {
        dist.set(n.id, Infinity);
        prev.set(n.id, null);
      }
      dist.set(fromNode.id, 0);

      while (visited.size < parsed.nodes.length) {
        let minId: string | null = null;
        let minVal = Infinity;
        for (const [id, d] of dist.entries()) {
          if (!visited.has(id) && d < minVal) {
            minVal = d;
            minId = id;
          }
        }
        if (!minId || minVal === Infinity) break;
        visited.add(minId);
        if (minId === toNode.id) break;

        for (const edge of adj.get(minId) || []) {
          if (visited.has(edge.neighbor)) continue;
          const alt = minVal + edge.weight;
          if (alt < (dist.get(edge.neighbor) ?? Infinity)) {
            dist.set(edge.neighbor, alt);
            prev.set(edge.neighbor, minId);
          }
        }
      }

      const totalDist = dist.get(toNode.id) ?? Infinity;
      if (totalDist === Infinity) {
        throw new BadRequestError(
          accessibleOnly
            ? 'No wheelchair/lift-accessible path found between selected points'
            : 'No walking path found between selected points',
          'NO_ROUTE_FOUND'
        );
      }

      const pathIds: string[] = [];
      let curr: string | null = toNode.id;
      while (curr) {
        pathIds.unshift(curr);
        curr = prev.get(curr) ?? null;
      }

      const steps = pathIds.map((pid) => {
        const node = parsed.nodes.find((n) => n.id === pid)!;
        return {
          nodeId: node.id,
          label: node.label,
          type: node.type,
          floor: node.floor,
          x: node.x,
          y: node.y,
        };
      });

      const instructions = steps.map((s, idx) => {
        if (idx === 0) return `Start at ${s.label} (${s.floor})`;
        if (idx === steps.length - 1) return `Arrive at ${s.label}`;
        if (s.type === 'LIFT') return `Use ${s.label} for accessible level change`;
        if (s.type === 'ESCALATOR') return `Take ${s.label}`;
        return `Walk via ${s.label}`;
      });

      route = {
        fromNode,
        toNode,
        accessibleOnly,
        totalDistanceMeters: totalDist,
        estimatedWalkMinutes: Math.max(1, Math.ceil(totalDist / 65)),
        steps,
        instructions,
      };
    }

    return {
      station: {
        id: station.id,
        code: station.code,
        name: station.name,
        city: station.city,
        state: station.state,
        totalPlatforms: station.totalPlatforms,
        latitude: station.latitude,
        longitude: station.longitude,
      },
      isApproximate: mapRecord.isApproximate,
      verificationWarning: mapRecord.isApproximate
        ? 'Approximate schematic layout (verified indoor GIS map not yet linked). Follow physical station signage for final confirmation.'
        : 'Verified station layout.',
      platforms: station.platforms,
      facilities: station.facilities,
      nodes: parsed.nodes,
      edges: parsed.edges,
      route,
    };
  },
};
