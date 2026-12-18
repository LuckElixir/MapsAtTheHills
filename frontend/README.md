# Maps at the Hills

A client-side guide for Parsippany Hills High School. Choose a text-based PHHS schedule PDF (up to 10 MB and 10 pages), enter a schedule manually, or explore the fictional sample. Select a day and quarter, check the period order, then print the guide or choose Save as PDF. Select Print all days to get A–D together for the quarter. No account or backend is required.

Walking POV is on by default for turn images. The approach points up, labels stay upright, and the full overview stays fixed. Switch it off in Settings for fixed orientation on every turn, including enlarged images and printed guides. The home page traces a sample upper-floor route using the same floor geometry and routing engine. Motion follows the device’s reduced-motion preference.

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
- Day and quarter filters support ABCD, FY, S1/S2 and Q1–Q4. The grid supplies its own order. For the period-list PDF, the 2026–27 six-block rotation is A 123/567, B 234/856, C 341/785 and D 412/678. A listed lunch takes precedence. Empty lunch slots default to the cafeteria. Check bell times and room assignments, particularly on special schedules. Use Edit classes for changes. Changes apply only to the selected day and quarter in memory. Starting over or refreshing clears them.
- The graph uses hallway centerlines, projected door coordinates, and four standard staircases and one optional connection. Dijkstra's algorithm selects a short path, including a choice of doors for large rooms. Turn instructions assume the student faces out of the starting classroom. Approximate distances are based on the model.
- The PHHS Navigation Kit is an illustrative reconstruction. D, N and E room placement and the side stair positions are estimated from the supplied lunch map. The gym and cafeteria are named destinations. The reconstruction’s G and C identifiers do not match the school map and are excluded from the room picker, routes and illustrations. GYM section codes lead to the shared gym entrance. Only A01 has a mapped approach in the auditorium wing based on the printed label. Other A codes remain unverified. The app models ordinary class changes. During unit lunch follow posted access rules, including restrictions on the upper floor and side corridors. Verify doors, room numbers, stair access, distances and permitted routes on site before relying on the guide. It does not support step-free or emergency routing. Numbered rooms use IDs regardless of purpose. Some labels on the map are difficult to read and individual door positions have not been field-verified. Gym sections route only to the gym. Unmapped stops are flagged. When the previous room is unknown, the next available route explicitly starts at the main entrance. Use Edit classes to add confirmed directions for individual trips.
- To regenerate the compact graph from the kit, run `python3 scripts/map.py "/path/to/PHHS map.json" > src/campus.json`. First regenerate src/floors.json if its geometry changed. The script checks hallway segments and validates numbered door markers against the same revised room outlines used to draw the labels. A changed floor plan requires retracing the centerlines and verifying stair alignment in src/stairs.json. Run tests after updating it.

## Illustrated guides

The guide shows both floors, with shared hallways traced once in the day view. Select a numbered stop to isolate that walk and see the direction of travel. Enlarge a floor to zoom, or open an individual turn and use the left and right arrow keys to review nearby steps. The printed guide includes the whole route and step pictures by default. Select Text-only print for a shorter handout.

The floor drawings in src/floors.json come from the room meshes in the supplied Blender 5.3 model. To reproduce them with libzstd installed, run `python3 scripts/extract.py "PHHS Navigation.blend" > src/floors.json` using that exact file. These drawings are schematic. School-map labels and stair locations can differ from the original model. Custom instructions and unknown destinations have no computed route to draw.

## Stair access and editable model

The main, west, east and N-wing stairs are available on every guide. In the guide toolbar, open **Settings** and turn on **Use media center stairs** only when permitted. It defaults to off and resets with a new guide. The optional link connects the Media center and Mezzanine through their front access points. It does not authorize side entrances.

The revised geometry removes the extra divider inside D31A and D67, moves the side stair bays to the corners, opens the N-wing landing, reshapes upper N rooms and divides several merged classrooms. The separate Blender 4.3 plan is rebuilt from these shapes, with both floors arranged side by side, editable object labels and an orthographic camera. It does not contain the Blender 5.3 demonstration animation. To regenerate the .blend and PNG from the frontend directory, use a new output directory and run:

```sh
blender -b --factory-startup -t 4 -P scripts/model.py -- /absolute/output/directory
```

## Accessibility and audio

Open **Accessibility** in the header on either screen. Sound effects are off initially. Turning them on enables quiet Web Audio tones for selections, successful uploads, errors, changes of stop, stairs and completion. Text-first guide replaces interactive maps and turn thumbnails with a numbered list on screen. Large text, high contrast and reduced motion work independently. Only those five preferences are saved in local storage. Text-only printing remains a separate control.

Use the skip links at the start of the page to get to the main content or day and quarter controls. The reader starts at a chosen class. Play guide reads through the end, Read step reads one instruction, and Resume repeats the paused step. With focus on a reader button, use Left and Right for adjacent instructions. Escape stops speech. Enter and Space activate buttons normally. The reader never starts automatically.

Speech uses on-device English voices exposed by the browser. If none are available, the reader still supports step navigation and live announcements. Save text guide downloads the selected day as UTF-8 text for offline use, screen readers or refreshable braille displays. The file includes class and room information and any custom instructions. Keep downloads private.

The guide is for advance planning. It has no live positioning, obstacle detection or step-free routing. Verify the route and any restrictions with school staff or an orientation and mobility specialist before using it.
