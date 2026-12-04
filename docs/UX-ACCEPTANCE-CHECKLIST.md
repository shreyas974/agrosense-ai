# AgroSense AI — UX and Demo Acceptance Checklist

**Owner:** Chirag  
**Branch:** `chirag/project-design`  
**Use:** Review the integrated application before a team demo. Mark an item complete only after testing the actual implementation.

## Visual consistency
- [ ] Typography, color tokens, spacing and card styles follow the agreed design system.
- [ ] Page hierarchy makes the current task and system status easy to identify.
- [ ] SIMULATED labels are visible wherever virtual readings or rover states appear.
- [ ] Text and controls remain readable at the target laptop/tablet viewport.
- [ ] Decorative visuals do not cover telemetry, markers or controls.

## Mission usability
- [ ] User can identify whether the rover is idle, moving, paused, stopped or completed.
- [ ] Start, pause, resume and stop controls have clear labels and states.
- [ ] Stop remains accessible while a mission is running.
- [ ] Selected plant/zone is visually distinct and named.
- [ ] Mission timeline explains important events chronologically.
- [ ] User receives feedback when an action succeeds or fails.

## Plant assessment and evidence
- [ ] Each assessment identifies the observation or fixture used.
- [ ] Result includes a plain-language explanation.
- [ ] Uncertain/insufficient evidence is represented honestly.
- [ ] No unsupported disease-free guarantee or treatment certainty is shown.
- [ ] Service errors and missing observations have recovery guidance.

## Farmer interaction
- [ ] Text interaction is available even if voice is unavailable.
- [ ] Voice controls have clear permission and listening states.
- [ ] User can review the interpreted request before a consequential action.
- [ ] Responses use plain language and explain technical terms.

## Simulated irrigation and safety
- [ ] Irrigation is explicitly marked as simulated.
- [ ] Proposed target and reason are shown before confirmation.
- [ ] No action occurs before the user confirms.
- [ ] Cancel is available and does not trigger the action.
- [ ] Confirmation/cancellation is recorded in mission history.

## Accessibility
- [ ] All controls are keyboard reachable.
- [ ] Focus is clearly visible.
- [ ] Controls have accessible names and form fields have labels.
- [ ] Status is not communicated by color alone.
- [ ] Reduced-motion preference is respected.
- [ ] Text alternatives exist for voice-only interactions.

## Reliability and presentation
- [ ] Loading, empty, disconnected, denied and unavailable states are reviewed.
- [ ] Demo scenarios can be repeated from a known starting state.
- [ ] Fixture data is not described as live sensor data.
- [ ] Illustrative metrics are not described as measured accuracy.
- [ ] Demo can be completed without relying on a network-dependent external asset.
- [ ] Known limitations and unfinished items are stated honestly.

## Review record

| Field | Value |
| --- | --- |
| Review date | |
| Reviewer | |
| Build/commit | |
| Browser and version | |
| Screen size | |
| Scenario tested | |
| Blocking issues | |
| Follow-up owner | |

## Sign-off

A scenario is ready to present only when its relevant checklist items have been tested against the integrated build. An unchecked item is not a pass.