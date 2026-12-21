import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, initial } from './quest.js';

test('the quest requires ordered bells, a meeting, three hits and a final talk', () => {
  let state = initial();
  assert.deepEqual(state, { phase: 'talk', notes: 0, hits: 0 });

  function step(event, phase, notes, hits = 0) {
    const message = `${event} during ${state.phase} with ${state.notes} notes and ${state.hits} hits`;
    state = advance(Object.freeze(state), event);
    assert.deepEqual(state, { phase, notes, hits }, message);
  }

  function ignored(...events) {
    for (const event of events) step(event, state.phase, state.notes, state.hits);
  }

  ignored('rose', 'sun', 'sky', 'meet', 'hit', 'miss');
  step('talk', 'bells', 0);
  step('rose', 'bells', 1);
  step('sky', 'bells', 0);
  step('rose', 'bells', 1);
  step('sun', 'bells', 2);
  step('rose', 'bells', 0);

  step('rose', 'bells', 1);
  step('sun', 'bells', 2);
  ignored('meet', 'hit', 'miss', 'talk');
  step('sky', 'meet', 3);
  ignored('hit', 'miss', 'talk');
  step('meet', 'calm', 3);
  step('hit', 'calm', 3, 1);
  step('hit', 'calm', 3, 2);
  ignored('miss', 'talk');
  step('hit', 'home', 3, 3);
  step('talk', 'done', 3, 3);
});
