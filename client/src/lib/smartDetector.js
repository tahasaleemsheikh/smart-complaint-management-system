/**
 * Smart Keyword and Intent Detector for Campus Maintenance.
 * Analyzes title and description in real-time to suggest the most accurate
 * category and identify critical urgency hazards.
 */

const CATEGORY_RULES = [
  {
    slug: 'electricity',
    keywords: [
      'electric', 'power', 'spark', 'sparking', 'shock', 'breaker', 'tripped',
      'switch', 'socket', 'plug', 'short circuit', 'wire', 'wiring', 'light',
      'tube light', 'bulb', 'flicker', 'blackout', 'fan', 'ceiling fan', 'voltage'
    ],
    urgentKeywords: ['spark', 'sparking', 'smoke', 'fire', 'shock', 'short circuit', 'burning smell'],
  },
  {
    slug: 'water-plumbing',
    keywords: [
      'water', 'leak', 'leaking', 'pipe', 'drain', 'blocked', 'clogged',
      'geyser', 'tap', 'flush', 'toilet', 'shower', 'sink', 'basin', 'overflow',
      'sewage', 'drip', 'dripping', 'ceiling leak'
    ],
    urgentKeywords: ['flooding', 'burst pipe', 'overflow', 'ceiling leak', 'no water supply'],
  },
  {
    slug: 'internet-wi-fi',
    keywords: [
      'internet', 'wifi', 'wi-fi', 'network', 'router', 'lan', 'ethernet',
      'connection', 'disconnect', 'slow speed', 'portal', 'signal', 'access point'
    ],
    urgentKeywords: ['entire floor down', 'exam', 'lab offline'],
  },
  {
    slug: 'ac-heating',
    keywords: [
      'ac', 'air conditioner', 'heating', 'heater', 'cooling', 'cool',
      'compressor', 'thermostat', 'freezing', 'rattling', 'gas leak', 'vent'
    ],
    urgentKeywords: ['gas leak', 'burning smell', 'smoke'],
  },
  {
    slug: 'furniture',
    keywords: [
      'chair', 'table', 'bed', 'desk', 'cupboard', 'wardrobe', 'door',
      'window', 'hinge', 'broken leg', 'drawer', 'lock', 'handle'
    ],
    urgentKeywords: ['door broken cannot lock', 'window shattered', 'lock jammed'],
  },
  {
    slug: 'cleaning',
    keywords: [
      'clean', 'cleaning', 'dust', 'trash', 'garbage', 'dirty', 'washroom dirty',
      'smell', 'insects', 'pest', 'waste', 'stain', 'sweep', 'mop'
    ],
    urgentKeywords: ['biohazard', 'infestation'],
  },
  {
    slug: 'computer-lab-equipment',
    keywords: [
      'computer', 'pc', 'monitor', 'keyboard', 'mouse', 'projector',
      'printer', 'scanner', 'lab pc', 'display', 'screen', 'cpu'
    ],
    urgentKeywords: ['projector dead before class', 'lab down'],
  },
];

export function analyzeComplaintText(title = '', description = '', categories = []) {
  const text = `${title} ${description}`.toLowerCase();
  if (text.trim().length < 4) return null;

  let bestMatch = null;
  let highestScore = 0;
  let detectedUrgency = null;
  let urgentReason = null;

  for (const rule of CATEGORY_RULES) {
    let score = 0;

    // Keyword score
    for (const kw of rule.keywords) {
      if (text.includes(kw)) {
        score += kw.length > 5 ? 2 : 1;
      }
    }

    // Check urgency flags
    for (const ukw of rule.urgentKeywords) {
      if (text.includes(ukw)) {
        score += 3;
        detectedUrgency = 'urgent';
        urgentReason = `Safety hazard detected: "${ukw}"`;
      }
    }

    if (score > highestScore && score >= 2) {
      highestScore = score;
      bestMatch = rule.slug;
    }
  }

  if (!bestMatch && !detectedUrgency) return null;

  // Match with actual loaded categories
  let categoryObj = null;
  if (bestMatch && categories.length > 0) {
    categoryObj = categories.find(
      (c) =>
        c.slug === bestMatch ||
        c.name.toLowerCase().includes(bestMatch.replace(/-/g, ' ')) ||
        bestMatch.includes(c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'))
    );
  }

  return {
    category: categoryObj || null,
    suggestedPriority: detectedUrgency || (highestScore >= 4 ? 'high' : null),
    reason: urgentReason || (categoryObj ? `Matched keywords for ${categoryObj.name}` : null),
    confidence: highestScore,
  };
}
