
# Mysomap

<img width="1154" height="642" alt="image" src="https://github.com/user-attachments/assets/4c422ae2-a1de-4ddc-9e20-5b6b1d581448" />

**Your schedule. Your route. Your independence.**

Mysomap turns a student's school schedule into a personalized, illustrated indoor navigation guide. Made for Parsippany Hills High School (PHHS), it helps students find their next classroom confidently—even when phones are not allowed. Students can use the guide on screen or print it and navigate without a phone, mobile data, or an internet connection.

> **PHHS Hackathon theme: “Small Problem, Big Solution”**  
> Finding the next classroom may seem like a small problem, but confusing halls, rotating schedules, and phone restrictions can make it a daily source of stress. Mysomap connects a student's own schedule to a school map and turns it into clear, personal directions. The result is a practical tool for independence, inclusion, and a more confident school day.

## Why Mysomap?

New students, transfer students, and anyone unfamiliar with the building can have trouble finding rooms on time. Generic floor plans do not tell a student which way to go between *their* classes. Mysomap builds a route around the student's schedule, then presents it as maps and step-by-step instructions that can be customized, spoken aloud, or printed.

## How it works

1. **Add a schedule.** Upload a text-based PDF or enter classes manually.
2. **Choose the day and quarter.** Mysomap supports A, B, C, and D rotation days and academic quarters.
3. **Review your route.** The app connects class destinations on the school map and provides walking directions between them.
4. **Customize and navigate.** Edit classes, adjust accessibility settings, listen to directions, or print a guide for the day.

## Features

- **Schedule-aware routes:** Extracts classes, room numbers, periods, and times from supported schedules; supports manual entry and a sample schedule.
- **Rotation and quarter support:** Handles rotating days, quarters, semester courses, and full-year courses.
- **Indoor route planning:** Uses Dijkstra's shortest-path algorithm on a connected map of hallways, intersections, rooms, and stairs. Routes include turns, approximate distances, and stair transitions.
- **Interactive school maps:** Shows destinations and routes across both floors, with options to focus on individual class transitions.
- **Illustrated directions:** Provides enlarged, turn-by-turn instruction maps. Walking POV can orient each instruction to the direction of travel; fixed orientation is also available.
- **Print-ready guides:** Print one rotation day or all four days for a selected quarter, save as PDF through the browser, or use a text-only version.
- **Accessibility options:** Text-to-speech, keyboard navigation, screen-reader-friendly labels, text-first directions, high contrast, large text, reduced motion, and downloadable plain text.
- **Schedule editing:** Add, remove, reorder, or change classes and room assignments; select mapped rooms or enter confirmed custom directions.
- **Privacy-minded processing:** Schedule PDFs are processed in the browser. No account is required, and schedule information is not sent to an external AI service. Accessibility preferences are stored locally.
- **Responsive interface:** Designed for desktop and mobile screens, with optional sound effects disabled by default.

## Built with

- React, TypeScript, and Vite
- PDF.js for in-browser PDF text extraction
- Blender for the school's architectural model
- SVG for maps and route illustrations
- Dijkstra's algorithm for route finding
- Web Speech API for spoken directions
- Web Audio API for optional sound effects
- CSS animations and print styles

## Try Mysomap

Visit the [live Mysomap website](https://mysomap.mschletter.chatgpt.site).

## Important limitations

The school model is an approximate reconstruction for advance route planning. Mysomap does not provide live indoor positioning, obstacle detection, verified step-free routes, or emergency evacuation guidance. Confirm routes and accessibility needs with school staff. Custom directions should be checked before relying on them.

## Future possibilities

The approach could be adapted for other schools, universities, hospitals, and complex indoor spaces. Those uses would require maps and routes validated for each location.

## Hackathon project

Created for the PHHS Hackathon around **“Small Problem, Big Solution.”** Mysomap shows how software, pathfinding, digital modeling, and inclusive design can turn an everyday challenge into a useful tool for students.
