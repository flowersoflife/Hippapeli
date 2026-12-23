// The phones keep a copy of the game by the list in sw.js. If the list is old, they never get the new files.
import test from 'node:test'; import assert from 'node:assert/strict'; import { state, fresh } from '../tools/release.mjs';
test('the list of files in sw.js is up to date', () => assert.ok(fresh(state()), 'run: node tools/release.mjs'));
