const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { canTransition, nextStatuses } = require('../src/utils/transitions');
const { ROLES, STATUS } = require('../src/utils/constants');

describe('Finite State Machine Transitions', () => {
  test('Admin can transition pending to assigned', () => {
    const result = canTransition(STATUS.PENDING, STATUS.ASSIGNED, ROLES.ADMIN);
    assert.equal(result.ok, true);
  });

  test('Admin can transition pending to rejected', () => {
    const result = canTransition(STATUS.PENDING, STATUS.REJECTED, ROLES.ADMIN);
    assert.equal(result.ok, true);
  });

  test('Staff cannot reject complaints', () => {
    const result = canTransition(STATUS.PENDING, STATUS.REJECTED, ROLES.STAFF);
    assert.equal(result.ok, false);
  });

  test('Staff can start assigned work (assigned -> in_progress)', () => {
    const result = canTransition(STATUS.ASSIGNED, STATUS.IN_PROGRESS, ROLES.STAFF);
    assert.equal(result.ok, true);
  });

  test('Staff can mark in_progress as resolved', () => {
    const result = canTransition(STATUS.IN_PROGRESS, STATUS.RESOLVED, ROLES.STAFF);
    assert.equal(result.ok, true);
  });

  test('User can confirm resolution and close complaint (resolved -> closed)', () => {
    const result = canTransition(STATUS.RESOLVED, STATUS.CLOSED, ROLES.USER);
    assert.equal(result.ok, true);
  });

  test('User can reopen unresolved complaint (resolved -> in_progress)', () => {
    const result = canTransition(STATUS.RESOLVED, STATUS.IN_PROGRESS, ROLES.USER);
    assert.equal(result.ok, true);
  });

  test('Closed complaint cannot transition directly to resolved', () => {
    const result = canTransition(STATUS.CLOSED, STATUS.RESOLVED, ROLES.USER);
    assert.equal(result.ok, false);
  });

  test('nextStatuses returns valid target options for admin from pending', () => {
    const targets = nextStatuses(STATUS.PENDING, ROLES.ADMIN);
    assert.ok(targets.includes(STATUS.ASSIGNED));
    assert.ok(targets.includes(STATUS.REJECTED));
  });
});
