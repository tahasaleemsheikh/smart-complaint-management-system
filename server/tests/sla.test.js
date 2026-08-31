const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { calculateSlaDueDate } = require('../src/utils/sla');

describe('SLA Due Date Calculations', () => {
  test('Calculates SLA due date based on category priority target hours', () => {
    const createdAt = new Date('2026-08-31T10:00:00Z');
    const complaint = { priority: 'high', createdAt };
    const category = {
      slaHours: { low: 48, medium: 24, high: 8, urgent: 2 },
    };

    const dueDate = calculateSlaDueDate(complaint, category);
    assert.ok(dueDate instanceof Date);

    const diffHours = (dueDate.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
    assert.equal(diffHours, 8);
  });

  test('Returns null when category does not have slaHours configured', () => {
    const complaint = { priority: 'high', createdAt: new Date() };
    const category = {};

    const dueDate = calculateSlaDueDate(complaint, category);
    assert.equal(dueDate, null);
  });

  test('Calculates urgent priority SLA accurately', () => {
    const createdAt = new Date('2026-08-31T12:00:00Z');
    const complaint = { priority: 'urgent', createdAt };
    const category = {
      slaHours: { low: 48, medium: 24, high: 6, urgent: 2 },
    };

    const dueDate = calculateSlaDueDate(complaint, category);
    const expected = new Date('2026-08-31T14:00:00Z');
    assert.equal(dueDate.toISOString(), expected.toISOString());
  });
});
