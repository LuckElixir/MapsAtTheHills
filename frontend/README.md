# Maps at the Hills

A client-side guide for Parsippany Hills High School. Choose a text-based PHHS schedule PDF (up to 10 MB and 10 pages), enter a schedule manually, or explore the fictional sample. Select a day and quarter, check the period order, then print the guide or choose Save as PDF. Select Print all days to get A–D together for the quarter. No account or backend is required.

## Development

Use Node 24 and npm in `frontend`.

```sh
npm ci
npm run dev
npm test
npm run lint
npm run build
```

Serve the resulting `dist` directory with a static HTTP server that supports JavaScript modules and workers. Vite uses relative paths so the build can be hosted under a repository subpath.

## How it works

- PDF.js extracts text in display coordinates locally. The parser supports the PHHS period list and the four-column rotation grid with one page per quarter. It skips personal headers, teachers and the bus section. Scans, encrypted files and other formats may need manual entry. Never commit student PDFs or generated personal guides.
- Day and quarter filters support ABCD, FY, S1/S2 and Q1–Q4. The grid supplies its own order. For the period-list PDF, the 2026–27 six-block rotation is A 123/567, B 234/856, C 341/785 and D 412/678. Empty lunch slots default to the cafeteria. Check bell times and room assignments, particularly on special schedules. Use Edit classes for changes. Changes apply only to the selected day and quarter in memory. Starting over or refreshing clears them.
- The graph uses hallway centerlines, projected door coordinates, and three staircase connections. Dijkstra's algorithm selects a short path, including a choice of doors for large rooms. Turn instructions assume the student faces out of the starting classroom. Approximate distances are based on the model.
- The PHHS Navigation Kit is an illustrative reconstruction. D and N room placement and the side stair positions are estimated from the supplied lunch map. Other wings still use kit IDs. The app models ordinary class changes. During unit lunch follow posted access rules, including restrictions on the upper floor and side corridors. Verify doors, room numbers, stair access, distances and permitted routes on site before relying on the guide. It does not support step-free or emergency routing. Numbered rooms use IDs regardless of purpose. Some labels on the map are difficult to read and individual door positions have not been field-verified. Gym sections route only to the gym. Unmapped stops are flagged. When the previous room is unknown, the next available route explicitly starts at the main entrance. Use Edit classes to add confirmed directions for individual trips.
- To regenerate the compact graph from the kit, run `python3 scripts/map.py "/path/to/PHHS map.json" > src/campus.json`. The script checks sampled points along hallway segments against the floor polygons and reports omitted doors to stderr. A changed floor plan requires retracing the centerlines and verifying stair alignment in src/routes.ts. Run tests after updating it.
