/**
 * Client copy of EMERGENCY_PATTERNS in backend/app/catalog.py (change both together),
 * so emergency guidance appears instantly and even when the API is down.
 */
const PATTERNS = [
  "chest (pain|pressure|tightness)",
  "(can'?t|cannot|can not|unable to|difficulty|trouble|struggling to) breath",
  'short(ness)? of breath',
  'not breathing|stopped breathing|choking',
  "unconscious|unresponsive|passed out|fainted|won'?t wake",
  "(severe|heavy|uncontrolled|a lot of) bleeding|bleeding (heavily|a lot|won'?t stop)",
  '(coughing|vomiting|throwing) (up )?blood',
  'stroke|face (is )?drooping|slurred speech',
  'seizure|convulsi',
  'heart attack|cardiac arrest',
  'suicid|kill (myself|himself|herself|themselves)|end my life|self[- ]harm',
  'overdose|poison(ed|ing)',
  'anaphyla|severe allergic|throat (is )?(swelling|closing)',
  '(severe|bad|major) (burn|head injury)|car (crash|accident)|serious accident',
  'nyeri dada|sakit dada',
  'sesak (napas|nafas)|(tidak|susah|sulit) (bisa )?(bernapas|bernafas)',
  'tidak sadar|pingsan',
  'pendarahan (hebat|banyak)',
  'kejang|serangan jantung|tersedak|keracunan|bunuh diri|kecelakaan',
];

const EMERGENCY = new RegExp(PATTERNS.map((p) => `(?:${p})`).join('|'), 'i');

export const isEmergencyText = (text: string) => EMERGENCY.test(text.replace(/’/g, "'"));
