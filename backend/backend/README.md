# School Navigation API

A small Flask API for the school map frontend. It provides sample locations, search,
floor metadata, and shortest-path directions. The included coordinates and graph are
demo data: replace them with real school locations and walkable connections.

## Run locally

From the repository root:

```bash
python3 -m venv backend/.venv
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
python backend/app.py
```

The API runs at `http://localhost:5000`.

## Smoke tests

```bash
curl http://localhost:5000/api/health
curl http://localhost:5000/api/rooms
curl "http://localhost:5000/api/search?q=201"
curl -X POST http://localhost:5000/api/directions \
  -H "Content-Type: application/json" \
  -d '{"start":"main_entrance","destination":"room_201"}'
```

## Important data model

A location has an `id`, `name`, Blender-aligned `x`, `y`, `z`, `floor`, and `type`.
`CONNECTIONS` defines which pairs of locations are directly walkable. A route is
calculated only through those connections; the API does not infer walkable paths
from the 3D mesh.

Before real use, replace the sample data, restrict CORS to the frontend's origin,
and have school staff verify the map and routes. Do not publish sensitive room,
security, or access-control information.
