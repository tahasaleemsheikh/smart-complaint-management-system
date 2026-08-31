const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { scopeFor, canView } = require('../src/utils/scope');
const { ROLES } = require('../src/utils/constants');

describe('Role Scoping and Access Authorization', () => {
  const userId = '507f1f77bcf86cd799439011';
  const otherUserId = '507f1f77bcf86cd799439012';

  test('Admin scope matches all records without filter', () => {
    const adminUser = { _id: userId, role: ROLES.ADMIN };
    const scope = scopeFor(adminUser);
    assert.deepEqual(scope, {});
  });

  test('Staff scope filters by assignedTo', () => {
    const staffUser = { _id: userId, role: ROLES.STAFF };
    const scope = scopeFor(staffUser);
    assert.deepEqual(scope, { assignedTo: userId });
  });

  test('Resident/User scope filters by createdBy', () => {
    const regularUser = { _id: userId, role: ROLES.USER };
    const scope = scopeFor(regularUser);
    assert.deepEqual(scope, { createdBy: userId });
  });

  test('Admin can view any complaint', () => {
    const adminUser = { _id: userId, role: ROLES.ADMIN };
    const complaint = { createdBy: otherUserId, assignedTo: otherUserId };
    assert.equal(canView(complaint, adminUser), true);
  });

  test('Staff can only view complaint assigned to them', () => {
    const staffUser = { _id: userId, role: ROLES.STAFF };
    const assignedComplaint = { createdBy: otherUserId, assignedTo: userId };
    const unassignedComplaint = { createdBy: otherUserId, assignedTo: otherUserId };

    assert.equal(canView(assignedComplaint, staffUser), true);
    assert.equal(canView(unassignedComplaint, staffUser), false);
  });

  test('User can only view complaint created by them', () => {
    const regularUser = { _id: userId, role: ROLES.USER };
    const ownComplaint = { createdBy: userId, assignedTo: null };
    const otherComplaint = { createdBy: otherUserId, assignedTo: null };

    assert.equal(canView(ownComplaint, regularUser), true);
    assert.equal(canView(otherComplaint, regularUser), false);
  });
});
