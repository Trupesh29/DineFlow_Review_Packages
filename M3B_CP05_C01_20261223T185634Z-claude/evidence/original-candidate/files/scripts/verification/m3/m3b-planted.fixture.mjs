/** Three checks for the gate's own negative controls (verify-m3b.mjs --plant=...). They test nothing of DineFlow. */
import assert from 'node:assert/strict';
import process from 'node:process';
import test from 'node:test';

const fault = process.env.M3B_PLANT;
test('planted check 1', () => {});
test('planted check 2', { skip: fault === 'skipped' }, () => assert.notEqual(fault, 'failed'));
if (fault !== 'missing') test('planted check 3', () => {});
