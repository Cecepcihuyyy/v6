import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLevelFromXp,
  computeCompassDirection,
  computeQuestStatuses,
  evaluateQuizAttempt,
  getDistrictAtTile,
} from './rules';
import type { QuestDef, QuizQuestion } from '../types/game';

test('XP level progression scales deterministically', () => {
  const lvl1 = calculateLevelFromXp(0);
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.currentLevelXp, 0);

  const lvl2 = calculateLevelFromXp(120);
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.currentLevelXp, 0);

  const mid = calculateLevelFromXp(180);
  assert.equal(mid.level, 2);
  assert.equal(mid.currentLevelXp, 60);
});

test('Quiz evaluation computes mastery label and topic breakdown', () => {
  const questions: QuizQuestion[] = [
    {
      id: 'q1',
      chapter: 1,
      difficulty: 'dasar',
      topic: 'Pendirian',
      question: 'Kapan Dinasti Abbasiyah berdiri?',
      options: ['661 M', '750 M', '1258 M', '1453 M'],
      correctIndex: 1,
      explanation: 'Dinasti Abbasiyah berdiri pada 750 M / 132 H.',
    },
    {
      id: 'q2',
      chapter: 1,
      difficulty: 'menengah',
      topic: 'Tokoh',
      question: 'Siapa khalifah pertama Abbasiyah?',
      options: ['Abu al-Abbas as-Saffah', 'Al-Mansur', 'Harun ar-Rasyid', 'Al-Mamun'],
      correctIndex: 0,
      explanation: 'Abu al-Abbas as-Saffah adalah khalifah pertama.',
    },
  ];

  const perfect = evaluateQuizAttempt(questions, { q1: 1, q2: 0 });
  assert.equal(perfect.correctCount, 2);
  assert.equal(perfect.percentage, 100);
  assert.equal(perfect.passed, true);
  assert.equal(perfect.masteryLabel, 'Sangat Menguasai');

  const partial = evaluateQuizAttempt(questions, { q1: 1, q2: 2 });
  assert.equal(partial.correctCount, 1);
  assert.equal(partial.percentage, 50);
  assert.equal(partial.passed, false);
  assert.equal(partial.masteryLabel, 'Perlu Pendalaman');
});

test('Quest status unlocks dependent chapters when prerequisites complete', () => {
  const quests: QuestDef[] = [
    {
      id: 'q1',
      chapter: 1,
      type: 'main',
      title: 'Quest 1',
      description: 'Desc 1',
      giverNpcId: 'al_yaqubi',
      district: 'kota_baghdad',
      objectives: [
        {
          id: 'obj1',
          description: 'Talk',
          targetType: 'talk',
          targetId: 'al_yaqubi',
          district: 'kota_baghdad',
          targetX: 20,
          targetY: 20,
          completed: false,
        },
      ],
      rewards: { xp: 100, coins: 20 },
    },
    {
      id: 'q2',
      chapter: 2,
      type: 'main',
      title: 'Quest 2',
      description: 'Desc 2',
      giverNpcId: 'wazir_fadl',
      district: 'istana_khalifah',
      prerequisiteQuestId: 'q1',
      objectives: [],
      rewards: { xp: 150, coins: 30 },
    },
  ];

  const afterObj = computeQuestStatuses(
    quests,
    { q1: 'active', q2: 'locked' },
    ['obj1']
  );
  assert.equal(afterObj.q1, 'completed');
  assert.equal(afterObj.q2, 'available');
});

test('Compass bearing and district boundaries map accurately', () => {
  const north = computeCompassDirection(20, 20, 20, 10);
  assert.equal(north.cardinal, 'Utara');
  assert.equal(north.distanceTiles, 10);

  const east = computeCompassDirection(20, 20, 35, 20);
  assert.equal(east.cardinal, 'Timur');

  assert.equal(getDistrictAtTile(24, 6), 'istana_khalifah');
  assert.equal(getDistrictAtTile(38, 16), 'baitul_hikmah');
  assert.equal(getDistrictAtTile(8, 16), 'pasar_baghdad');
  assert.equal(getDistrictAtTile(34, 28), 'pusat_pendidikan');
  assert.equal(getDistrictAtTile(24, 18), 'kota_baghdad');
});
