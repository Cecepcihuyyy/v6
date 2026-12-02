import test from 'node:test';
import assert from 'node:assert/strict';
import { fillPlayerName } from './playerName';
import { DIALOGUE_SCENES } from '../data/dialogues';

test('fillPlayerName replaces every placeholder and falls back when empty', () => {
  assert.equal(fillPlayerName('Halo {name}, selamat datang {name}!', 'Aisyah'), 'Halo Aisyah, selamat datang Aisyah!');
  assert.equal(fillPlayerName('Halo {name}', '   '), 'Halo Penjelajah');
});

test('no dialogue hardcodes a default player name', () => {
  const all = JSON.stringify(DIALOGUE_SCENES);
  assert.ok(!/Tariq|Aisyah/.test(all));
  assert.ok(all.includes('{name}'));
});
