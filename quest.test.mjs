import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, initial } from './quest.js';

test('the quest requires ordered bells and a meeting before combat', () => {
  let state = initial();
  assert.equal(state.phase, 'talk');
  assert.equal(state.notes, 0);

  function step(event, phase, notes) {
    const message = `${event} during ${state.phase} with ${state.notes} notes and ${state.hits} hits`;
    state = advance(Object.freeze(state), event);
    assert.equal(state.phase, phase, message);
    assert.equal(state.notes, notes, message);
  }

  function ignored(...events) {
    for (const event of events) {
      const before = state;
      step(event, state.phase, state.notes);
      assert.deepEqual(state, before);
    }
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
  ignored('hit', 'miss', 'talk', 'rose');
});
