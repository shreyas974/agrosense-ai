# AgroSense AI — Project Design Specification

**Owner:** Chirag  
**Branch:** `chirag/project-design`  
**Status:** Initial design proposal for team review

## 1. Product experience

AgroSense AI should feel like a practical farm operations tool, not a science-fiction control panel. The interface must help a farmer answer four questions quickly:

1. What is happening in the field?
2. What is the rover doing now?
3. What evidence supports the plant assessment?
4. What action is recommended, and does it need confirmation?

Keep the experience calm, readable and usable on a laptop or tablet. Use plain language, clear status labels and a visible text alternative for every voice interaction.

## 2. Primary navigation

- **Overview:** field summary, active mission, recent alerts and quick actions.
- **Field & Rover:** simulated field viewport, rover state, obstacles, selected plant and mission controls.
- **Plant Assessment:** observation evidence, assessment result, confidence/uncertainty and explanation.
- **Mission History:** saved missions, event timeline and replay.
- **Settings:** profile, accessibility preferences and connection status.

The first demo should focus on Overview and Field & Rover. Avoid secondary pages that do not support the end-to-end demonstration.

## 3. Visual system proposal

### Color tokens

| Token | Suggested value | Use |
| --- | --- | --- |
| Forest | `#174C3C` | Primary brand and navigation |
| Leaf | `#3F8F5B` | Positive status and secondary actions |
| Field | `#EAF3E8` | Soft surfaces and selected states |
| Soil | `#8A6848` | Secondary agricultural accent |
| Sky | `#E8F2F8` | Information panels |
| Ink | `#1F2933` | Main text |
| Muted | `#64748B` | Supporting text |
| Canvas | `#F7F9F6` | Application background |
| Border | `#DCE5DC` | Dividers and card outlines |
| Warning | `#B7791F` | Caution and uncertain states |
| Danger | `#B42318` | Stop, failure and critical alerts |

Do not rely on color alone to communicate status. Pair status colors with text and an icon or shape.

### Typography and layout

- Use a clean sans-serif family such as Inter or the system UI stack.
- Use sentence case for labels and headings.
- Use a spacing scale based on 4 px increments.
- Use 8–12 px corner radii for cards and controls.
- Keep body text comfortable to read; avoid tiny telemetry labels.
- Use restrained shadows and clear surface contrast.
- Give the field viewport the largest area, with rover/mission status and evidence panels alongside it.

### Component states

Interactive components should define default, hover, focus-visible, active, disabled, loading and error states where relevant. Use a clear focus ring. Safety-relevant actions must be visually distinct and require deliberate interaction.

## 4. Core user journeys

### Journey A — Start a field mission

1. Farmer opens Overview and sees whether the system is ready.
2. Farmer selects **Start demo mission**.
3. System explains that this is a simulated mission.
4. Field & Rover shows the rover moving through the field.
5. Farmer can pause or stop at any time.
6. Mission timeline records start, movement, observations and completion.

### Journey B — Assess a plant

1. Farmer selects a plant marker or asks the assistant to inspect a plant.
2. System shows the observation being used, such as an example image or fixture.
3. Assessment panel presents the result, supporting evidence and limitations.
4. If evidence is insufficient, system requests another observation instead of guessing.
5. Assessment is saved to mission history when persistence is available.

### Journey C — Review and confirm irrigation

1. System identifies a low-moisture demo scenario.
2. It explains why irrigation is suggested and identifies the target plant or zone.
3. Farmer reviews the proposed action.
4. Irrigation remains simulated and does not run until explicit confirmation.
5. Timeline records whether the action was confirmed or cancelled.

## 5. Accessibility and usability

- All actions must be keyboard reachable and have visible focus.
- Use semantic headings, buttons, labels and status announcements.
- Provide text input and text responses as alternatives to voice.
- Respect reduced-motion preferences.
- Maintain readable contrast and do not encode meaning using color alone.
- Provide descriptive labels for field markers and controls.
- Keep pause and stop controls visible during a mission.
- Show helpful empty, loading, disconnected, denied and service-unavailable states.

## 6. Asset governance

Before adding an image, icon, 3D model, font or sound:

1. Prefer original team-created assets, CSS/SVG shapes or clearly licensed libraries.
2. Check the specific asset license and attribution requirements.
3. Record asset name, creator, source URL, license, required attribution and date checked in `docs/ASSET-REGISTER.md`.
4. Keep required attribution with the project.
5. Do not commit paid, scraped, unlicensed or personally identifying imagery.
6. Prefer simple, optimized assets that do not obscure field telemetry.

No third-party asset is approved by this specification alone. Review and register each asset before use.

## 7. Demo presentation narrative

Recommended story:

**Problem → Field view → Rover mission → Evidence-based assessment → Farmer decision → Mission history → Limitations and next steps.**

Explain that the first release is a browser-based simulation. Label every virtual sensor reading and rover state as **SIMULATED**. Do not describe the project as a deployed physical robot, validated digital twin or validated crop diagnosis.

## 8. Design handoff

- Laxmi owns application pages, responsive layout, controls and accessibility implementation.
- Shreyas owns simulation engine and viewport internals.
- Jeeva owns API contracts, authentication and persisted records.
- Chirag owns this design proposal, scenario definitions, asset register and demo acceptance review.

Discuss changes with the relevant owner before modifying their implementation files.