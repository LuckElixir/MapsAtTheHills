from flask import Flask, jsonify, request
from flask_cors import CORS
import networkx as nx
from math import dist

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})  # Restrict origins before public deployment.

# Coordinates are placeholders. Replace them with coordinates measured from the Blender model.
# x/z are horizontal map coordinates; y is elevation. floor is a human-readable floor number.
LOCATIONS = [
    {"id": "main_entrance", "name": "Main Entrance", "x": 0, "y": 0, "z": 0, "floor": 1, "type": "entrance"},
    {"id": "hall_a", "name": "Main Hall", "x": 8, "y": 0, "z": 0, "floor": 1, "type": "hallway"},
    {"id": "room_101", "name": "Room 101", "x": 12, "y": 0, "z": 2, "floor": 1, "type": "room"},
    {"id": "hall_b", "name": "East Hall", "x": 16, "y": 0, "z": 0, "floor": 1, "type": "hallway"},
    {"id": "stairs_1", "name": "East Staircase (Floor 1)", "x": 20, "y": 0, "z": 0, "floor": 1, "type": "stairs"},
    {"id": "stairs_2", "name": "East Staircase (Floor 2)", "x": 20, "y": 4, "z": 0, "floor": 2, "type": "stairs"},
    {"id": "hall_c", "name": "Second Floor Hall", "x": 24, "y": 4, "z": 0, "floor": 2, "type": "hallway"},
    {"id": "room_201", "name": "Room 201", "x": 28, "y": 4, "z": 2, "floor": 2, "type": "room"},
]

# Each edge means a person can walk directly between its endpoints.
# Add edges for hallway segments, door connections, ramps, and stairs.
CONNECTIONS = [
    ("main_entrance", "hall_a"),
    ("hall_a", "room_101"),
    ("hall_a", "hall_b"),
    ("hall_b", "stairs_1"),
    ("stairs_1", "stairs_2"),
    ("stairs_2", "hall_c"),
    ("hall_c", "room_201"),
]

LOCATION_BY_ID = {item["id"]: item for item in LOCATIONS}

def build_graph():
    graph = nx.Graph()
    for location in LOCATIONS:
        graph.add_node(location["id"])
    for start, end in CONNECTIONS:
        a, b = LOCATION_BY_ID[start], LOCATION_BY_ID[end]
        # 3D distance gives a simple default route cost. You can later add accessibility
        # penalties or manually specified weights for stairs/elevators.
        weight = dist((a["x"], a["y"], a["z"]), (b["x"], b["y"], b["z"]))
        graph.add_edge(start, end, weight=max(weight, 0.1))
    return graph

GRAPH = build_graph()

@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "service": "school-navigation-api"})

@app.get("/api/rooms")
def get_rooms():
    rooms = [item for item in LOCATIONS if item["type"] == "room"]
    return jsonify(rooms)

@app.get("/api/locations")
def get_locations():
    return jsonify(LOCATIONS)

@app.get("/api/locations/<location_id>")
def get_location(location_id):
    location = LOCATION_BY_ID.get(location_id)
    if location is None:
        return jsonify({"error": "Location not found", "id": location_id}), 404
    return jsonify(location)

@app.get("/api/floors")
def get_floors():
    floors = sorted({item["floor"] for item in LOCATIONS})
    return jsonify([{"id": floor, "name": f"Floor {floor}"} for floor in floors])

@app.get("/api/search")
def search_locations():
    query = request.args.get("q", "").strip().casefold()
    if not query:
        return jsonify([])
    matches = [
        item for item in LOCATIONS
        if query in item["name"].casefold() or query in item["id"].casefold()
    ]
    return jsonify(matches)

@app.post("/api/directions")
def directions():
    payload = request.get_json(silent=True) or {}
    start = payload.get("start")
    destination = payload.get("destination")

    if not start or not destination:
        return jsonify({"error": "Both 'start' and 'destination' are required."}), 400
    if start not in LOCATION_BY_ID:
        return jsonify({"error": "Starting location not found.", "id": start}), 404
    if destination not in LOCATION_BY_ID:
        return jsonify({"error": "Destination not found.", "id": destination}), 404
    if start == destination:
        return jsonify({
            "nodes": [start],
            "locations": [LOCATION_BY_ID[start]],
            "distance": 0,
        })

    try:
        path = nx.shortest_path(GRAPH, start, destination, weight="weight")
        distance = nx.path_weight(GRAPH, path, weight="weight")
    except nx.NetworkXNoPath:
        return jsonify({"error": "No walkable route exists between these locations."}), 404

    return jsonify({
        "nodes": path,
        "locations": [LOCATION_BY_ID[node] for node in path],
        "distance": round(distance, 2),
    })

@app.errorhandler(404)
def not_found(_error):
    return jsonify({"error": "Endpoint not found."}), 404

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
