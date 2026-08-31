const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { detectUrgencyHazard } = require('../src/utils/smartClassifier');

describe('Smart Emergency Hazard Detector', () => {
  test('Detects sparking electrical hazard and recommends urgent priority', () => {
    const result = detectUrgencyHazard('The socket next to my desk is sparking and has a burning smell');
    assert.equal(result.isHazard, true);
    assert.equal(result.recommendedPriority, 'urgent');
  });

  test('Detects flooding plumbing hazard and recommends urgent priority', () => {
    const result = detectUrgencyHazard('Water is flooding the corridor from a burst pipe');
    assert.equal(result.isHazard, true);
    assert.equal(result.recommendedPriority, 'urgent');
  });

  test('Returns non-hazard for normal maintenance complaints', () => {
    const result = detectUrgencyHazard('Study chair has a loose screw');
    assert.equal(result.isHazard, false);
    assert.equal(result.recommendedPriority, null);
  });
});
