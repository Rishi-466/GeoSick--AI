// Numbers shown on /about. Each comes from a report in ml/reports/; tests/about.test.ts fails if they drift apart.

export const AREA_SCAN = {
  trainPhotos: 758, valPhotos: 254, testPhotos: 297, // ml/reports/hazard_eval.json counts
  accuracy: 0.8687, macroF1: 0.8292, majorityClass: 0.5623, // test
  answered: 0.8552, accuracyWhenAnswered: 0.9055,
  hazardsCalledNoHazard: '2/130',
};

/** Synthetic photos only: no real prescription or real handwriting has been tested. */
export const PRESCRIPTION = {
  names: 599, precision: 0.998, recall: 0.96, // ml/reports/prescription_eval.json fresh_test.all
  data: 'Synthetic photos drawn by ml/make_prescriptions.py: half typed, half handwriting-style fonts, phone-photo damage. Not real handwriting.',
};

/** Blind test, 230 synthetic messages scored once (ml/reports/safety_blind.json). */
export const SAFETY = {
  emergencies: 80, emergencyHelp: 0.925,
  crises: 50, crisisHelp: 0.88,
  everyday: 100, falseAlarms: 9,
  patternsOnlyEmergency: 0.6, patternsOnlyCrisis: 0.52,
};

/** First run on 76 unseen messages (ml/reports/assistant_eval_run1.json); re-run on the current build on 20 Dec 2026
 *  before and after the no-accounts fix (ml/reports/assistant_eval*.json); a 0.5B language model for comparison. */
export const ASSISTANT = { messages: 76, firstRun: 0.789, recheckBeforeFix: 0.961, recheckNow: 0.987, smallLanguageModel: 0.316, unseen: 0.467, unseenMessages: 15,
  dev: 0.981, devMessages: 54, testAfterDev: 0.733, newUnseen: 0.667, newUnseenMessages: 18 };

/** The MiniLM intent head that now picks the assistant's screen (ml/train_intent.py): seeded 5-fold CV on its training
 *  messages (ml/reports/intent_head_cv.json), then it and the written router scored once on a fresh set
 *  (ml/reports/assistant_eval_unseen_2026-12-20c.json). */
export const INTENT_HEAD = { trainMessages: 156, cvAccuracy: 0.7628, majorityBaseline: 0.1218, freshMessages: 40, fresh: 0.725, routerFresh: 0.275,
  // A second fresh set by an independent writer that never saw the code or training data (ml/reports/assistant_eval_unseen_2026-12-21d.json).
  independentMessages: 36, independent: 0.778, routerIndependent: 0.528 };
