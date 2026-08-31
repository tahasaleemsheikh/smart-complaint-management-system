/**
 * Backend Smart Classifier & Hazard Detector
 */

const URGENT_HAZARD_KEYWORDS = [
  'spark', 'sparking', 'smoke', 'fire', 'shock', 'short circuit',
  'burning smell', 'flooding', 'burst pipe', 'overflow', 'ceiling leak',
  'gas leak', 'biohazard'
];

function detectUrgencyHazard(text = '') {
  const normalized = String(text).toLowerCase();
  for (const kw of URGENT_HAZARD_KEYWORDS) {
    if (normalized.includes(kw)) {
      return { isHazard: true, keyword: kw, recommendedPriority: 'urgent' };
    }
  }
  return { isHazard: false, keyword: null, recommendedPriority: null };
}

module.exports = { detectUrgencyHazard, URGENT_HAZARD_KEYWORDS };
