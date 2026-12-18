# School Indoor Navigation App — Project Plan

## 1. Goal

Build a Google-Maps-inspired indoor navigation web app for a high school. A user
should be able to find a classroom or other approved destination, request a route,
see that route on an interactive 3D school model, and optionally switch to a
first-person view for spatial orientation.

This is a prototype plan. All sample room names, coordinates, and connections in
the starter backend are placeholders and must be replaced with verified data.

## 2. Product scope

### Core MVP
1. Render the school's Blender model in a browser.
2. Search locations by room name, room number, or location ID.
3. Select a starting point and destination.
4. Calculate a walkable route through a manually authored navigation graph.
5. Draw the route on top of the 3D model.
6. Switch between overhead map mode and first-person exploration mode.
7. Support multiple floors and indicate when a route uses stairs or another
   floor transition.

### Explicitly defer
- Automatic extraction of a navigation graph from Blender geometry.
- Live indoor positioning or GPS-like tracking.
- User accounts, analytics, and persistent user data.
- Turn-by-turn voice navigation.
- Any security-sensitive room or access-control details.

## 3. Technology stack

### Frontend
- Vite: development server and production build tool.
- React + TypeScript: UI and application state.
- Tailwind CSS: styling.
- Three.js through React Three Fiber: 3D rendering.
- Drei: useful Three.js helpers and model loading.
- Axios (or `fetch`): HTTP calls to the backend.
- Lucide React: interface icons.

### Backend
- Python 3.
- Flask: REST API.
- Flask-CORS: local frontend/backend development.
- NetworkX: shortest-path graph operations.
- Start with in-memory sample data; move to JSON or SQLite only if the project
  needs persistence.

### Assets and deployment
- Blender is the source of the 3D model.
- Export a browser-ready `.glb` file.
- Keep original `.blend` files and large/private model assets out of Git.
- Important: if a GLB is placed in a public frontend folder and deployed, visitors
  can download it. `.gitignore` only prevents Git from tracking it; it does not
  make a deployed asset private.
- Frontend can be deployed to a static host; backend needs a Python-capable host.

## 4. Repository layout

```text
repository/
├── .github/workflows/frontend-ci.yml
├── PLAN.md
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   ├── .env.example
│   └── README.md
└── frontend/
    ├── public/models/          # local GLB; currently gitignored
    ├── src/
    │   ├── components/
    │   │   ├── layout/
    │   │   ├── map/
    │   │   └── search/
    │   ├── hooks/
    │   ├── services/api.ts
    │   ├── types/
    │   ├── App.tsx
    │   └── main.tsx
    ├── package.json
    └── vite.config.ts
```

Keep this plan in sync when the architecture or API contract changes.

## 5. Navigation model: graph, not mesh

The 3D model is for display. It is not itself a reliable route planner.

Represent the walkable school interior as a graph:
- **Node:** a room entrance, hallway junction, doorway, staircase landing,
  elevator landing, or other meaningful navigation point.
- **Edge:** a verified walkable connection between two nodes.
- **Weight:** approximate walking distance or a cost that can account for
  accessibility and preferences.

Each node should have a stable ID and coordinates that use the same coordinate
system and origin as the Blender model. A location record should contain:

```json
{
  "id": "room_101",
  "name": "Room 101",
  "x": 12.0,
  "y": 0.0,
  "z": 2.0,
  "floor": 1,
  "type": "room"
}
```

Use Dijkstra or A* to find a path. NetworkX is sufficient for the prototype.
Manually author the graph first; automatic graph extraction from meshes is a
separate, much harder project.

For multi-floor routes, connect corresponding stair/elevator landing nodes with
edges. Make floor transitions explicit so the UI can explain them.

## 6. Coordinate conventions

Choose and document one convention before adding real points. Recommended:
- `x`: left/right in the Blender model.
- `y`: vertical elevation.
- `z`: forward/back in the Blender model.
- `floor`: human-readable floor number.

Do not assume that floor number equals world-space `y`. A floor may have a
different elevation in the Blender model. Keep both fields.

The frontend should use the exact same coordinates to place markers and draw
route lines. If the model is scaled, rotated, or translated in Three.js, apply the
same transform to route markers and paths.

## 7. Backend API contract

Base URL during local development: `http://localhost:5000/api`.

### `GET /health`
Returns service status.

### `GET /rooms`
Returns room locations only.

### `GET /locations`
Returns all navigable locations.

### `GET /locations/<id>`
Returns one location or HTTP 404.

### `GET /floors`
Returns available floor IDs and display names.

### `GET /search?q=<query>`
Returns matching locations. Empty query returns an empty list.

### `POST /directions`
Request:
```json
{"start": "main_entrance", "destination": "room_201"}
```
Success response:
```json
{
  "nodes": ["main_entrance", "hall_a", "hall_b"],
  "locations": [],
  "distance": 24.0
}
```
`locations` contains the full location records for the route nodes. Invalid input
returns HTTP 400; unknown locations or unreachable routes return HTTP 404.

The backend starter currently uses a slightly larger sample route graph. Keep the
frontend types aligned with the actual response shape.

## 8. Frontend responsibilities

- `SchoolScene`: owns the React Three Fiber Canvas, lights, camera, and controls.
- `SchoolModel`: loads the GLB with Drei `useGLTF`.
- `RoomMarkers`: renders selectable location markers at graph coordinates.
- `NavigationPath`: draws a line/tube through returned route coordinates.
- `MapControls`: switches camera/control behavior between overhead and first-person.
- `Sidebar`: search, start/end selection, route summary, and view-mode controls.
- `services/api.ts`: centralizes HTTP requests and base URL.
- `useRooms`: loads and caches locations/search results.
- `useNavigation`: manages start, destination, loading/error state, and route data.

The UI should handle loading, empty search results, invalid endpoints, and backend
connection failures rather than silently failing.

## 9. Overhead and first-person modes

### Overhead
Use an orthographic camera where practical, with pan and zoom. A top-down or
slightly angled view makes it easier to understand the building layout.

### First-person
Use a perspective camera near a selected navigation node. Add mouse-look and
keyboard movement only after basic routing works. A constrained prototype can
move between predefined graph nodes rather than allowing free movement through
walls. Do not let the camera pass through walls if collision handling is added.

### MVP priority
Get model loading, location markers, and a visible route working before building
a polished first-person controller.

## 10. Suggested implementation order

1. Confirm Vite frontend starts and builds.
2. Start Flask and verify `/api/health`.
3. Replace backend sample locations and connections with a tiny verified section
   of the school (one hallway and a few rooms).
4. Load the GLB in React Three Fiber.
5. Verify coordinate alignment using a few test markers.
6. Connect frontend search to `GET /api/search`.
7. Connect route form to `POST /api/directions`.
8. Draw returned route coordinates in the 3D scene.
9. Add floors and explicit stair/elevator transitions.
10. Add overhead camera controls and then first-person mode.
11. Add backend tests and browser-level frontend tests.
12. Deploy only after school-approved content and routes are verified.

## 11. Testing strategy

- Backend unit tests: health endpoint, search, unknown location, valid route,
  unreachable route, and same-start/destination behavior.
- Frontend CI: install dependencies, lint, and run Vite production build.
- End-to-end browser test: start frontend and backend, load the page, search for a
  known test room, request directions, and assert that a route appears.
- Manual visual test: verify the GLB, markers, and route share the same coordinates.

A green frontend build does not prove the model loads or that routes are correct.

## 12. GitHub Actions and asset handling

The existing frontend workflow checks the frontend build. Add a separate backend
workflow later to install `backend/requirements.txt` and run `pytest`.
Do not commit local virtual environments, `.env` files, original Blender files,
or private model exports.

## 13. Instructions for a future coding LLM

When continuing this repository:
1. Read this file and `backend/README.md` before changing architecture.
2. Inspect the actual repository before assuming paths or files exist.
3. Preserve the distinction between the visual 3D mesh and the navigation graph.
4. Keep API request/response types synchronized between Flask and TypeScript.
5. Do not invent real school room locations or walkable connections. Use explicit
   placeholders until the project owner supplies verified data.
6. Make small, testable changes and explain which files changed.
7. Never claim routing works from the real building until the graph has been
   populated and routes have been checked.
8. Keep the model's coordinate transform consistent across model, markers, and
   route geometry.
9. Do not add authentication, tracking, or collection of student location data
   unless there is a clearly justified and approved requirement.
