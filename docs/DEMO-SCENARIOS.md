# AgroSense AI — Demo Scenarios

**Owner:** Chirag  
**Branch:** `chirag/project-design`  
**Purpose:** Define three repeatable demonstration stories for the first simulation-first release.

These are scenario specifications, not evidence that the scenarios are already implemented. All field readings, rover movement, moisture values and treatment actions shown in the demo must be labelled **SIMULATED** unless replaced by verified real measurements.

## Scenario 1 — Healthy plant

**Goal:** Demonstrate a successful observation and a cautious positive assessment.

**Setup**
- One small demo field with a clearly labelled target plant.
- A sample observation fixture representing a healthy-looking plant.
- Rover begins in an idle/ready state.

**Steps**
1. Start the demo mission.
2. Select the target plant.
3. Run the observation/assessment flow.
4. Show the evidence used and the assessment explanation.
5. Save the observation to mission history, if persistence is connected.

**Expected result**
- A qualified assessment such as “No obvious issue in this sample.”
- Evidence panel identifies the sample or fixture used.
- UI states that image-based assessment is not a guarantee of plant health.
- Timeline records the observation.

**Pass conditions**
- Target plant is unambiguous.
- Result is linked to visible evidence.
- No unsupported disease-free guarantee is displayed.
- All simulated values are marked.

## Scenario 2 — Low moisture

**Goal:** Demonstrate a low-moisture fixture and a farmer-confirmed simulated action.

**Setup**
- One plant/zone configured with a low-moisture demo fixture.
- Irrigation action available only as a simulated action.

**Steps**
1. Start the demo mission and select the target.
2. Collect or load the low-moisture observation.
3. Show the reading, its simulated label and the threshold/rule used.
4. Present a recommendation with a short explanation.
5. Ask the farmer to confirm or cancel simulated irrigation.
6. Record the decision in the mission timeline.

**Expected result**
- System explains that the configured demo reading is below the demo threshold.
- The action is clearly described as simulated.
- No irrigation action occurs before explicit confirmation.
- Cancel leaves the action unexecuted and records cancellation.

**Pass conditions**
- Recommendation is traceable to the displayed fixture and rule.
- Confirm and cancel are both possible.
- No physical pump or real-world actuator is implied.
- Pause/stop remains available.

## Scenario 3 — Uncertain image

**Goal:** Demonstrate safe handling of weak or ambiguous evidence.

**Setup**
- A sample image/fixture that is blurred, poorly lit or otherwise insufficient.
- Assessment service may return an uncertainty/low-evidence result.

**Steps**
1. Select the target plant.
2. Submit the uncertain sample.
3. Show that the available evidence is insufficient.
4. Ask for a clearer image or another observation.
5. Keep the mission available for retry or end it safely.

**Expected result**
- System says it cannot make a reliable assessment from the current evidence.
- It explains the limitation in plain language.
- It does not invent a disease label or treatment recommendation.
- User can retry or return to the field.

**Pass conditions**
- Uncertainty is visible and understandable.
- No confident diagnosis is fabricated.
- Retry and safe exit paths work.
- Failure/unavailable service states are handled clearly.

## Common demo rules

- Use the same scenario inputs for repeated demonstrations.
- Distinguish fixture/demo data from live observations.
- Do not present illustrative confidence values as measured model accuracy.
- Do not claim a quantum model outperforms a classical model without controlled evaluation.
- Keep the mission timeline understandable and replayable where implemented.
- Demonstrate pause and stop controls during rover movement.
- If backend or inference is unavailable, show an explicit unavailable state rather than fabricated live results.

## Suggested 5–7 minute walkthrough

1. **0:00–0:45 — Context:** explain the farmer problem and simulation-first scope.
2. **0:45–1:30 — Field overview:** identify field, target plant and rover status.
3. **1:30–2:30 — Mission:** start, pause and resume/stop the simulated rover.
4. **2:30–3:30 — Healthy plant:** show evidence and qualified assessment.
5. **3:30–4:30 — Low moisture:** show recommendation and explicit confirmation.
6. **4:30–5:30 — Uncertain image:** show safe uncertainty handling.
7. **5:30–7:00 — Wrap-up:** review history, limitations and next development steps.