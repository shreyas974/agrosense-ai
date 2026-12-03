import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation, CAMP } from '../src/simulation/engine';
import {
  AWAITING_TELEMETRY,
  buildKanmaniReport,
  toTtsPlainText,
} from '../src/simulation/kanmani';
import type { LivePredictionResponse } from '../src/simulation/inferenceClient';

function runUntilIdleOrConfirm(s: Simulation) {
  let i = 0;
  while (s.active && s.phase !== 'awaiting_confirmation' && i++ < 30000) {
    s.tick(1 / 30);
  }
  assert.ok(i < 30000, 'simulation must reach confirmation or finish');
}

test('Stage 4 explicit confirmation gate pauses at Base Camp and respects confirm/withhold', () => {
  const s = new Simulation();
  s.requireConfirmation = true;
  s.start();
  runUntilIdleOrConfirm(s);

  assert.equal(s.phase, 'awaiting_confirmation');
  assert.deepEqual(s.position, CAMP);
  assert.equal(s.batch, 0);
  assert.equal(s.dose, 0);

  const reportBefore = s.getKanmaniReport();
  assert.equal(reportBefore.actionBlock.action, 'AWAIT_OPERATOR_CONFIRMATION');

  // Confirming proceeds through Stage 4 mixing and Stage 5 dispensing
  assert.equal(s.confirmTreatment(), true);
  assert.equal(s.phase, 'mixing');
  runUntilIdleOrConfirm(s);
  assert.equal(s.phase, 'complete');
  assert.equal(s.plant.treated, true);
  assert.equal(s.batch, 100);
  assert.equal(s.dose, 100);

  // Withholding aborts treatment cleanly with zero dose
  const s2 = new Simulation();
  s2.requireConfirmation = true;
  s2.start();
  runUntilIdleOrConfirm(s2);
  assert.equal(s2.withholdTreatment(), true);
  assert.equal(s2.phase, 'complete');
  assert.equal(s2.plant.treated, false);
  assert.equal(s2.dose, 0);
});

test('Live PlantVillage prediction drives multi-class diagnosis and uncertain withholding', () => {
  const uncertainPred: LivePredictionResponse = {
    schemaVersion: '1.0',
    requestId: 'req-1',
    observationId: 'obs-1',
    plantId: 'T-01',
    sampleId: 'PV-TOM-001',
    cropSpecies: 'Tomato',
    modelMode: 'trained-plantvillage',
    modelVersion: 'classical+quantum',
    predictedClass: 'uncertain',
    displayNameEn: 'Uncertain',
    displayNameKn: 'ಅನಿಶ್ಚಿತ',
    confidence: 0.51,
    scoreCalibration: 'uncalibrated',
    agreement: 'discrepancy',
    uncertaintyReason: 'Classical and Quantum disagreed with moderate confidence.',
    classical: {
      modelVersion: 'classical-resnet18-lr-v1',
      architecture: 'ResNet18 + LR',
      predictedClass: 'tomato_early_blight',
      displayNameEn: 'Tomato Early Blight',
      displayNameKn: 'ಟೊಮೆಟೊ ಆರಂಭಿಕ ಬ್ಲೈಟ್ ರೋಗ',
      confidence: 0.61,
      scoreCalibration: 'uncalibrated',
      probabilities: {},
      latencyMs: 22.5,
    },
    quantum: {
      modelVersion: 'quantum-vqc-4q-pennylane-v1',
      architecture: '4-qubit PennyLane VQC',
      predictedClass: 'tomato_late_blight',
      displayNameEn: 'Tomato Late Blight',
      displayNameKn: 'ಟೊಮೆಟೊ ತಡವಾದ ಬ್ಲೈಟ್ ರೋಗ',
      confidence: 0.58,
      scoreCalibration: 'uncalibrated',
      probabilities: {},
      latencyMs: 29.1,
    },
    imageQuality: { width: 256, height: 256, rgbStd: 45, sharpnessScore: 120, passed: true, reason: null },
    limitations: [],
    provenance: 'test',
    latencyMs: 52.0,
  };

  const s = new Simulation();
  s.requireConfirmation = true;
  s.queueLivePrediction(uncertainPred);
  s.start();
  runUntilIdleOrConfirm(s);

  assert.equal(s.phase, 'complete');
  assert.equal(s.plant.treated, false);
  assert.equal(s.diagnosis?.source, 'live-plantvillage');
  assert.equal(s.diagnosis?.agreement, 'discrepancy');
});

test('Kanmani report enforces EN/KN bilingual, Female/Male persona, TTS cleanup, and JSON action block', () => {
  const missing = buildKanmaniReport({
    stage: 'STAGE_1_FIELD_SCAN',
    lang: 'en',
    voice: 'MALE',
  });
  assert.ok(missing.displayText.includes(AWAITING_TELEMETRY));
  assert.equal(missing.actionBlock.voice, 'MALE');

  const both = buildKanmaniReport({
    stage: 'STAGE_3_RETURN_TO_CAMP',
    lang: 'both',
    voice: 'FEMALE',
    plantId: 'T-01',
    cropSpecies: 'Tomato',
    sampleId: 'PV-TOM-005',
    predictedClass: 'tomato_late_blight',
    classicalClass: 'tomato_late_blight',
    classicalConfidence: 0.94,
    classicalLatencyMs: 21.3,
    quantumClass: 'tomato_late_blight',
    quantumConfidence: 0.86,
    quantumLatencyMs: 26.8,
    agreement: 'agree',
    confirmationGranted: false,
  });

  assert.ok(both.displayText.includes('[ಕನ್ನಡ]'));
  assert.equal(both.spokenLangCode, 'kn-IN');
  assert.ok(!both.spokenText.includes('*'));
  assert.ok(!both.spokenText.includes('#'));
  assert.ok(!both.spokenText.includes('{'));

  const lastLine = both.displayText.trim().split('\n').at(-1)!;
  const parsed = JSON.parse(lastLine);
  assert.deepEqual(Object.keys(parsed).sort(), ['action', 'disease', 'lang', 'state', 'voice']);
  assert.equal(parsed.action, 'AWAIT_OPERATOR_CONFIRMATION');
  assert.equal(toTtsPlainText('**Alert** #2 _check_'), 'Alert 2 check');
});

