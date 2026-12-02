import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completeTypewriterImmediately,
  createMouthAnimState,
  createTypewriterState,
  setMouthAnimActive,
  stepMouthAnim,
  stepTypewriter,
} from './typewriterEngine';

test('Typewriter progresses character by character and pauses cleanly on completion', () => {
  let state = createTypewriterState('Baghdad!', 'normal');
  assert.equal(state.isTyping, true);
  assert.equal(state.visibleCount, 0);

  state = stepTypewriter(state, 100, 'normal');
  assert.ok(state.visibleCount > 0 && state.visibleCount < 8);
  assert.equal(state.isTyping, true);

  state = completeTypewriterImmediately(state);
  assert.equal(state.visibleCount, 8);
  assert.equal(state.isTyping, false);
});

test('Mouth animation cycles talk1/talk2/idle when active and resets to idle when stopped', () => {
  let mouth = createMouthAnimState();
  assert.equal(mouth.active, false);
  assert.equal(mouth.frame, 'idle');

  mouth = setMouthAnimActive(mouth, true);
  assert.equal(mouth.active, true);
  assert.equal(mouth.frame, 'talk1');

  mouth = stepMouthAnim(mouth, 150);
  assert.equal(mouth.frame, 'talk2');

  mouth = stepMouthAnim(mouth, 150);
  assert.equal(mouth.frame, 'talk1');

  mouth = stepMouthAnim(mouth, 150);
  assert.equal(mouth.frame, 'idle');

  mouth = setMouthAnimActive(mouth, false);
  assert.equal(mouth.active, false);
  assert.equal(mouth.frame, 'idle');
});
