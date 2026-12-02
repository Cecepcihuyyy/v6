import test from 'node:test';
import assert from 'node:assert/strict';
import { buildResultsCsv, csvCell, type ResultRow } from './resultsCsv';
import { STATUS_COLORS, STATUS_LEGEND } from '../multiplayer/statusColors';

const row = (o: Partial<ResultRow> = {}): ResultRow => ({
  rank: 1, name: 'Ani', avatar: 'Student_Male', questsDone: 5, questsRequired: 5, quest: 100, hots: 75, speed: 60,
  total: 82, tabSwitches: 0, submittedAtIso: '2026-12-01T00:00:00.000Z', status: 'Selesai ujian', ...o,
});

test('csv escaping and formula-injection guard', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell('+1'), "'+1");
  assert.equal(csvCell(null), '');
  assert.equal(csvCell(0), '0');
});

test('csv layout: BOM, header, CRLF, unsubmitted rows keep empty cells', () => {
  const csv = buildResultsCsv([row(), row({ rank: null, name: 'Budi, S.', quest: null, hots: null, speed: null, total: null, tabSwitches: null, submittedAtIso: null, status: 'Sedang ujian' })]);
  assert.ok(csv.startsWith('﻿Peringkat,Nama'));
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[1], '1,Ani,Student_Male,5/5,100,75,60,82,0,2026-12-01T00:00:00.000Z,Selesai ujian');
  assert.equal(lines[2], ',"Budi, S.",Student_Male,5/5,,,,,,,Sedang ujian');
});

test('status palette matches the brief: green/yellow/blue/purple', () => {
  assert.equal(STATUS_COLORS.online, '#22c55e');
  assert.equal(STATUS_COLORS.in_dialogue, '#facc15');
  assert.equal(STATUS_COLORS.in_exam, '#3b82f6');
  assert.equal(STATUS_COLORS.finished, '#a855f7');
  assert.deepEqual(STATUS_LEGEND.map((l) => l.label), ['Eksplorasi', 'Dialog / NPC', 'Ujian HOTS', 'Selesai']);
});
