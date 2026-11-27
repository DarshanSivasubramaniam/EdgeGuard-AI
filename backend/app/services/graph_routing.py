"""
Graph Network Routing Engine for Emergency Healthcare Services.
Implements Graph Data Structure (Nodes & Edges) with Dijkstra's Shortest Path &
Multi-Criteria Path Optimization algorithms.
"""

import math
import heapq
from typing import List, Dict, Tuple, Any

class GraphNode:
    def __init__(self, node_id: str, name: str, latitude: float, longitude: float, node_type: str = "intersection"):
        self.node_id = node_id
        self.name = name
        self.latitude = latitude
        self.longitude = longitude
        self.node_type = node_type # "hospital", "intersection", "incident", "substation"

class GraphEdge:
    def __init__(self, u: str, v: str, distance_km: float, road_quality: float, traffic_factor: float, slope_deg: float):
        self.u = u
        self.v = v
        self.distance_km = distance_km
        self.road_quality = road_quality # 0.1 (poor) to 1.0 (excellent)
        self.traffic_factor = traffic_factor # 1.0 (free) to 2.5 (heavy traffic)
        self.slope_deg = slope_deg # slope in degrees

    def travel_time_min(self) -> float:
        # Base speed 50 km/h modified by road quality, traffic, and slope penalty
        terrain_penalty = 1.0 + (self.slope_deg / 30.0) ** 1.5
        effective_speed = (50.0 * self.road_quality) / (self.traffic_factor * terrain_penalty)
        effective_speed = max(effective_speed, 8.0) # minimum 8 km/h crawl
        return (self.distance_km / effective_speed) * 60.0

    def risk_cost(self) -> float:
        # Cost function for safest route calculation
        return self.distance_km * (1.0 + (1.0 - self.road_quality) * 2.0 + (self.slope_deg / 20.0))

class RoadNetworkGraph:
    def __init__(self):
        self.nodes: Dict[str, GraphNode] = {}
        self.adjacency: Dict[str, List[GraphEdge]] = {}
        self._build_default_graph()

    def add_node(self, node: GraphNode):
        self.nodes[node.node_id] = node
        if node.node_id not in self.adjacency:
            self.adjacency[node.node_id] = []

    def add_edge(self, u: str, v: str, distance_km: float, road_quality: float = 0.8, traffic_factor: float = 1.0, slope_deg: float = 2.0, bidirectional: bool = True):
        edge1 = GraphEdge(u, v, distance_km, road_quality, traffic_factor, slope_deg)
        self.adjacency[u].append(edge1)
        if bidirectional:
            edge2 = GraphEdge(v, u, distance_km, road_quality, traffic_factor, slope_deg)
            self.adjacency[v].append(edge2)

    def _build_default_graph(self):
        # Hospital Nodes
        self.add_node(GraphNode("HOSP_001", "Apollo Hospital", 13.0604, 80.2496, "hospital"))
        self.add_node(GraphNode("HOSP_002", "MGM Healthcare", 13.0722, 80.2311, "hospital"))
        self.add_node(GraphNode("HOSP_003", "Gleneagles Hospital", 12.9030, 80.2088, "hospital"))
        self.add_node(GraphNode("HOSP_004", "MIOT Trauma Hospital", 13.0232, 80.1852, "hospital"))
        self.add_node(GraphNode("HOSP_005", "SRMC Medical Center", 13.0360, 80.1444, "hospital"))
        self.add_node(GraphNode("HOSP_006", "Thiruvallur Gen Hosp", 13.1432, 79.9088, "hospital"))

        # Major Road Intersection Nodes
        self.add_node(GraphNode("NODE_N01", "Central Junction", 13.0800, 80.2600, "intersection"))
        self.add_node(GraphNode("NODE_N02", "Anna Flyover Interchange", 13.0550, 80.2450, "intersection"))
        self.add_node(GraphNode("NODE_N03", "Guindy Highway Hub", 13.0100, 80.2000, "intersection"))
        self.add_node(GraphNode("NODE_N04", "Porur Bypass Corridor", 13.0350, 80.1600, "intersection"))
        self.add_node(GraphNode("NODE_N05", "Koyambedu Bus Terminal", 13.0700, 80.1900, "intersection"))
        self.add_node(GraphNode("NODE_N06", "Punamallee High Rd West", 13.0500, 80.0900, "intersection"))
        self.add_node(GraphNode("NODE_N07", "Thiruvallur Arterial", 13.1000, 79.9800, "intersection"))
        self.add_node(GraphNode("NODE_N08", "Outer Ring Express", 12.9500, 80.1200, "intersection"))

        # Graph Edges (Road Segments)
        self.add_edge("NODE_N01", "HOSP_001", 2.2, road_quality=0.9, traffic_factor=1.2, slope_deg=1.0)
        self.add_edge("NODE_N01", "HOSP_002", 3.1, road_quality=0.85, traffic_factor=1.3, slope_deg=1.5)
        self.add_edge("NODE_N01", "NODE_N02", 2.8, road_quality=0.95, traffic_factor=1.1, slope_deg=2.0)
        self.add_edge("NODE_N02", "HOSP_001", 1.2, road_quality=0.9, traffic_factor=1.0, slope_deg=1.0)
        self.add_edge("NODE_N02", "NODE_N05", 5.4, road_quality=0.8, traffic_factor=1.6, slope_deg=3.0)
        self.add_edge("NODE_N02", "NODE_N03", 6.2, road_quality=0.9, traffic_factor=1.2, slope_deg=2.5)
        self.add_edge("NODE_N03", "HOSP_004", 2.1, road_quality=0.85, traffic_factor=1.1, slope_deg=1.0)
        self.add_edge("NODE_N03", "HOSP_003", 11.5, road_quality=0.92, traffic_factor=1.0, slope_deg=1.5)
        self.add_edge("NODE_N03", "NODE_N04", 4.5, road_quality=0.8, traffic_factor=1.3, slope_deg=4.0)
        self.add_edge("NODE_N04", "HOSP_005", 2.0, road_quality=0.75, traffic_factor=1.4, slope_deg=5.0)
        self.add_edge("NODE_N04", "NODE_N06", 6.8, road_quality=0.65, traffic_factor=1.2, slope_deg=12.0)
        self.add_edge("NODE_N06", "NODE_N07", 12.4, road_quality=0.55, traffic_factor=1.1, slope_deg=18.0)
        self.add_edge("NODE_N07", "HOSP_006", 9.2, road_quality=0.45, traffic_factor=1.0, slope_deg=15.0)
        self.add_edge("NODE_N04", "NODE_N08", 7.1, road_quality=0.9, traffic_factor=1.0, slope_deg=2.0)

    def find_nearest_node(self, lat: float, lon: float) -> str:
        best_id = "NODE_N01"
        best_dist = float('inf')
        for node_id, node in self.nodes.items():
            d = math.hypot(node.latitude - lat, node.longitude - lon)
            if d < best_dist:
                best_dist = d
                best_id = node_id
        return best_id

    def dijkstra_shortest_path(self, start_id: str, target_id: str, mode: str = "fastest") -> Dict[str, Any]:
        """
        Runs Dijkstra's algorithm.
        mode can be 'fastest' (min travel time), 'safest' (min risk cost), or 'shortest' (min distance)
        """
        distances: Dict[str, float] = {node_id: float('inf') for node_id in self.nodes}
        previous: Dict[str, str] = {}
        edge_used: Dict[str, GraphEdge] = {}

        distances[start_id] = 0.0
        pq: List[Tuple[float, str]] = [(0.0, start_id)]

        while pq:
            current_dist, current_node = heapq.heappop(pq)
            if current_node == target_id:
                break
            if current_dist > distances[current_node]:
                continue

            for edge in self.adjacency.get(current_node, []):
                neighbor = edge.v
                if mode == "fastest":
                    weight = edge.travel_time_min()
                elif mode == "safest":
                    weight = edge.risk_cost()
                else:
                    weight = edge.distance_km

                distance_via_current = current_dist + weight
                if distance_via_current < distances[neighbor]:
                    distances[neighbor] = distance_via_current
                    previous[neighbor] = current_node
                    edge_used[neighbor] = edge
                    heapq.heappush(pq, (distance_via_current, neighbor))

        # Reconstruct path
        path_nodes: List[str] = []
        curr = target_id
        while curr in previous:
            path_nodes.append(curr)
            curr = previous[curr]
        path_nodes.append(start_id)
        path_nodes.reverse()

        # Build trajectory coordinates and segment analytics
        coords: List[List[float]] = []
        total_dist_km = 0.0
        total_time_min = 0.0
        segment_details: List[Dict[str, Any]] = []

        for i in range(len(path_nodes)):
            n_id = path_nodes[i]
            nd = self.nodes[n_id]
            coords.append([nd.longitude, nd.latitude])
            
            if i > 0:
                prev_id = path_nodes[i-1]
                # Find corresponding edge
                edge = next((e for e in self.adjacency[prev_id] if e.v == n_id), None)
                if edge:
                    total_dist_km += edge.distance_km
                    total_time_min += edge.travel_time_min()
                    segment_details.append({
                        "from_node": self.nodes[prev_id].name,
                        "to_node": nd.name,
                        "distance_km": round(edge.distance_km, 2),
                        "travel_time_min": round(edge.travel_time_min(), 1),
                        "road_quality": edge.road_quality,
                        "slope_deg": edge.slope_deg
                    })

        return {
            "mode": mode,
            "start_node": start_id,
            "target_node": target_id,
            "path_node_ids": path_nodes,
            "path_node_names": [self.nodes[nid].name for nid in path_nodes],
            "total_distance_km": round(total_dist_km, 2),
            "total_travel_time_min": round(total_time_min, 1),
            "coordinates": coords,
            "segment_details": segment_details
        }

# Singleton instance
road_graph = RoadNetworkGraph()
