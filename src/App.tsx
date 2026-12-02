import { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { DialogueOverlay } from './components/dialogue/DialogueOverlay';
import { ActivityModal } from './components/education/ActivityModal';
import { QuizModal } from './components/education/QuizModal';
import { CharacterSelectModal } from './components/hud/CharacterSelectModal';
import { GameHUD } from './components/hud/GameHUD';
import { TitleScreen } from './components/hud/TitleScreen';
import { AchievementsModal } from './components/modals/AchievementsModal';
import { EncyclopediaModal } from './components/modals/EncyclopediaModal';
import { QuestJournalModal } from './components/modals/QuestJournalModal';
import {
  PauseModal,
  SettingsModal,
  VictoryModal,
} from './components/modals/SystemModals';
import { ClassEntryModal } from './classroom/ClassEntryModal';
import { HotsExamModal } from './classroom/HotsExamModal';
import { StudentTouchJoystick, useTouchViewport } from './classroom/ClassTouchControls';
import { CollapsibleLeaderboard, LeaderboardPanel } from './classroom/LeaderboardPanel';
import { LobbyPanel } from './classroom/LobbyPanel';
import { PortalFlash } from './classroom/PortalFlash';
import { TeacherDashboard } from './classroom/TeacherDashboard';
import { useClassSession } from './classroom/useClassSession';
import { avatarToGender, type AvatarId, type ClassConfig } from './multiplayer/protocol';
import { QUESTS } from './data/quests';
import { DialogueManager } from './dialogue/DialogueManager';
import { ThreeGameCanvas } from './game3d/ThreeGameCanvas';
import { computeQuestStatuses, evaluateEarnedBadges } from './shared/rules';
import { AudioManager } from './systems/AudioManager';
import { EventManager } from './systems/EventManager';
import { createInitialSave, SaveManager } from './systems/SaveManager';
import type {
  AudioSettings,
  DistrictId,
  GameScreenState,
  PlayerAvatarGender,
  PlayerSaveData,
} from './types/game';

type ActiveModal =
  | { type: 'none' }
  | { type: 'character_select'; mode: 'new' | 'edit' }
  | { type: 'journal' }
  | { type: 'encyclopedia' }
  | { type: 'achievements' }
  | { type: 'settings' }
  | { type: 'activity'; activityId: string }
  | { type: 'quiz'; chapter: number };

export default function App() {
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialAutostart = searchParams?.get('autostart') === '1';
  const initialCutsceneParam = searchParams?.get('cutscene') === '1';

  const [hasExistingSave, setHasExistingSave] = useState<boolean>(() =>
    SaveManager.hasSavedGame()
  );
  const [save, setSave] = useState<PlayerSaveData>(
    () => SaveManager.load() ?? createInitialSave()
  );
  const [screenState, setScreenState] = useState<GameScreenState>(
    initialAutostart ? 'playing' : 'title'
  );
  const [cutsceneActive, setCutsceneActive] = useState<boolean>(
    initialAutostart && initialCutsceneParam
  );
  const [activeModal, setActiveModal] = useState<ActiveModal>({ type: 'none' });
  const [isDialogueActive, setIsDialogueActive] = useState(false);

  const [playerTile, setPlayerTile] = useState({ x: save.playerX, y: save.playerY });
  const [currentDistrict, setCurrentDistrict] = useState<DistrictId>('kota_baghdad');
  const [currentInterior, setCurrentInterior] = useState<{
    buildingId: string | null;
    buildingName: string | null;
  }>({ buildingId: null, buildingName: null });
  const [nearbyTarget, setNearbyTarget] = useState<{
    type: 'npc' | 'relic' | 'enter_building' | 'exit_building' | null;
    id: string | null;
    label: string | null;
  }>({ type: null, id: null, label: null });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3400);
  }, []);

  // ---- Multiplayer Kelas -------------------------------------------------------------------
  const [classEntry, setClassEntry] = useState<null | 'student' | 'teacher'>(null);
  const [examOpen, setExamOpen] = useState(false);
  const busyRef = useRef(false);
  const cls = useClassSession({
    onCutsceneStart: () => setCutsceneActive(true),
    isBusy: () => busyRef.current,
    onToast: showToast,
  });
  const classRole = cls.state.role;
  const classMode = classRole !== null;
  const classModeRef = useRef(false);
  classModeRef.current = classMode;
  const classSpace = cls.state.space;
  const isTeacher = classRole === 'TEACHER';
  const touchViewport = useTouchViewport();
  const classFrozen = classRole === 'STUDENT' && cls.state.snapshot?.frozenAt != null;
  const myExamEndsAt =
    cls.state.snapshot?.players.find((p) => p.id === cls.state.playerId)?.examEndsAt ?? cls.state.exam?.endsAt ?? 0;

  // Dialogues address the student by the name they chose (replaces {name}).
  useEffect(() => {
    DialogueManager.setPlayerName(save.playerName);
  }, [save.playerName]);

  // Sync document.body.dataset.state & AudioManager settings
  useEffect(() => {
    document.body.dataset.state = screenState;
    if (screenState !== 'playing') {
      AudioManager.stopBgm();
    }
  }, [screenState]);

  useEffect(() => {
    AudioManager.updateSettings(save.settings);
    DialogueManager.setTextSpeed(save.settings.textSpeed);
  }, [save.settings]);

  // Freeze 3D movement whenever modal, pause, title, cutscene, or dialogue is open
  useEffect(() => {
    const frozen =
      screenState !== 'playing' ||
      cutsceneActive ||
      activeModal.type !== 'none' ||
      isDialogueActive ||
      examOpen ||
      classFrozen;
    busyRef.current = isDialogueActive || activeModal.type !== 'none' || examOpen;
    EventManager.emit('world:setInputFrozen', { frozen });
  }, [screenState, cutsceneActive, activeModal.type, isDialogueActive, examOpen, classFrozen]);

  // Persist save changes
  const updateSave = useCallback(
    (updater: (prev: PlayerSaveData) => PlayerSaveData) => {
      setSave((prev) => {
        const draft = updater(prev);
        const nextStatuses = computeQuestStatuses(
          QUESTS,
          draft.questStatuses,
          draft.completedObjectiveIds
        );

        let bonusXp = 0;
        let bonusCoins = 0;
        const unlockedEnc = new Set(draft.unlockedEncyclopediaIds);

        for (const q of QUESTS) {
          if (
            prev.questStatuses[q.id] !== 'completed' &&
            nextStatuses[q.id] === 'completed'
          ) {
            bonusXp += q.rewards.xp;
            bonusCoins += q.rewards.coins;
            q.rewards.unlockEncyclopediaIds?.forEach((id) => unlockedEnc.add(id));
            AudioManager.playQuestComplete();
            showToast(`Misi Selesai: ${q.title} (+${q.rewards.xp} XP)`);
          }
        }

        const withRewards: PlayerSaveData = {
          ...draft,
          xp: draft.xp + bonusXp,
          coins: draft.coins + bonusCoins,
          questStatuses: nextStatuses,
          unlockedEncyclopediaIds: Array.from(unlockedEnc),
        };

        const nextBadges = evaluateEarnedBadges(withRewards, QUESTS);
        if (nextBadges.length > prev.earnedBadgeIds.length) {
          showToast('Lencana Prestasi Baru Diraih!');
        }

        const finalSave: PlayerSaveData = {
          ...withRewards,
          earnedBadgeIds: nextBadges,
        };

        // Class mode never touches the solo save slot.
        if (!classModeRef.current) {
          SaveManager.save(finalSave);
          setHasExistingSave(true);
        }
        return finalSave;
      });
    },
    [showToast]
  );

  // Subscribe to 3D world & Dialogue events
  useEffect(() => {
    const unsubs = [
      EventManager.on('world:playerMoved', ({ tileX, tileY, district }) => {
        setPlayerTile({ x: tileX, y: tileY });
        setCurrentDistrict(district);
        updateSave((prev) => {
          const visited = prev.visitedDistricts.includes(district)
            ? prev.visitedDistricts
            : [...prev.visitedDistricts, district];
          return {
            ...prev,
            playerX: tileX,
            playerY: tileY,
            visitedDistricts: visited,
          };
        });
      }),

      EventManager.on('world:nearbyTarget', (target) => {
        setNearbyTarget(target);
      }),

      EventManager.on('world:interiorChanged', (interior) => {
        setCurrentInterior(interior);
      }),

      EventManager.on('dialogue:started', () => {
        setIsDialogueActive(true);
      }),

      EventManager.on('dialogue:ended', () => {
        setIsDialogueActive(false);
      }),

      EventManager.on('quest:completeObjective', ({ objectiveId }) => {
        updateSave((prev) => {
          const nextObjs = prev.completedObjectiveIds.includes(objectiveId)
            ? prev.completedObjectiveIds
            : [...prev.completedObjectiveIds, objectiveId];

          const relicMatch = QUESTS.flatMap((q) => q.objectives).find(
            (o) => o.id === objectiveId && o.targetType === 'collect'
          );
          const nextRelics =
            relicMatch && !prev.collectedRelicIds.includes(relicMatch.targetId)
              ? [...prev.collectedRelicIds, relicMatch.targetId]
              : prev.collectedRelicIds;

          return {
            ...prev,
            completedObjectiveIds: nextObjs,
            collectedRelicIds: nextRelics,
          };
        });
      }),

      EventManager.on('quest:activate', ({ questId }) => {
        updateSave((prev) => {
          if (
            prev.questStatuses[questId] === 'active' ||
            prev.questStatuses[questId] === 'completed'
          ) {
            return prev;
          }
          return {
            ...prev,
            questStatuses: {
              ...prev.questStatuses,
              [questId]: 'active',
            },
          };
        });
      }),

      EventManager.on('reward:grant', ({ xp, coins, unlockEncyclopediaId, reason }) => {
        updateSave((prev) => {
          const nextEnc =
            unlockEncyclopediaId &&
            !prev.unlockedEncyclopediaIds.includes(unlockEncyclopediaId)
              ? [...prev.unlockedEncyclopediaIds, unlockEncyclopediaId]
              : prev.unlockedEncyclopediaIds;

          return {
            ...prev,
            xp: prev.xp + (xp ?? 0),
            coins: prev.coins + (coins ?? 0),
            unlockedEncyclopediaIds: nextEnc,
          };
        });
        if (reason && (xp || coins)) {
          showToast(`${reason} (+${xp ?? 0} XP)`);
        }
      }),

      EventManager.on('ui:openActivity', ({ activityId }) => {
        setActiveModal({ type: 'activity', activityId });
      }),

      EventManager.on('ui:openQuiz', ({ chapter }) => {
        setActiveModal({ type: 'quiz', chapter });
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [updateSave, showToast]);

  // Global ESC key for Pause / Modal close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (activeModal.type !== 'none') {
        e.preventDefault();
        setActiveModal({ type: 'none' });
        return;
      }
      if (isDialogueActive || cutsceneActive) return;

      if (screenState === 'playing') {
        e.preventDefault();
        setScreenState('paused');
      } else if (screenState === 'paused') {
        e.preventDefault();
        setScreenState('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal.type, isDialogueActive, cutsceneActive, screenState]);

  const continueExistingGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setCutsceneActive(false);
    document.body.dataset.state = 'playing';
    setScreenState('playing');
    setActiveModal({ type: 'none' });
    AudioManager.startBgm();
  }, []);

  const openNewGameCharacterSelect = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveModal({ type: 'character_select', mode: 'new' });
  }, []);

  const openEditCharacterSelect = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveModal({ type: 'character_select', mode: 'edit' });
  }, []);

  const startNewAdventureAfterCharacterSelect = useCallback(
    (gender: PlayerAvatarGender, playerName: string) => {
      const fresh = createInitialSave(playerName, gender);
      SaveManager.save(fresh);
      setSave(fresh);
      setPlayerTile({ x: fresh.playerX, y: fresh.playerY });
      setCurrentDistrict('kota_baghdad');
      setCurrentInterior({ buildingId: null, buildingName: null });
      setHasExistingSave(true);
      setActiveModal({ type: 'none' });
      setCutsceneActive(true);
      document.body.dataset.state = 'playing';
      setScreenState('playing');
      AudioManager.startBgm();
    },
    []
  );

  const handleUpdateCharacterAndName = useCallback(
    (gender: PlayerAvatarGender, playerName: string) => {
      updateSave((prev) => ({
        ...prev,
        playerGender: gender,
        playerName,
      }));
      setActiveModal({ type: 'none' });
      setScreenState('playing');
      AudioManager.startBgm();
      showToast(`Karakter diperbarui: ${playerName}`);
    },
    [updateSave, showToast]
  );

  const enterClassAsStudent = useCallback(
    async (code: string, name: string, avatar: AvatarId) => {
      const err = await cls.joinAsStudent(code, name, avatar);
      if (err) return;
      // The server may add a suffix when two students pick the same nickname ("Ani (2)"): use what it assigned,
      // so dialogues, HUD and leaderboard all show the same name.
      const c = cls.client.current;
      const assigned = c?.snapshot?.players.find((p) => p.id === c.playerId)?.name ?? name;
      // In-memory progress only: the solo save slot is never overwritten in class mode.
      setSave(createInitialSave(assigned, avatarToGender(avatar)));
      setCutsceneActive(false);
      setClassEntry(null);
      setActiveModal({ type: 'none' });
      document.body.dataset.state = 'playing';
      setScreenState('playing');
      AudioManager.startBgm();
    },
    [cls]
  );

  const enterClassAsTeacher = useCallback(
    async (name: string, config: Partial<ClassConfig>) => {
      const err = await cls.createAsTeacher(name, config);
      if (err) return;
      setCutsceneActive(false);
      setClassEntry(null);
      document.body.dataset.state = 'playing';
      setScreenState('playing');
    },
    [cls]
  );

  const leaveClass = useCallback(() => {
    cls.leave();
    setExamOpen(false);
    setCutsceneActive(false);
    setSave(SaveManager.load() ?? createInitialSave());
    setScreenState('title');
  }, [cls]);

  // Report finished required quests to the server (it decides when the exam portal opens).
  const sentQuestsRef = useRef(new Set<string>());
  const requiredQuestIds = cls.state.snapshot?.config.requiredQuestIds;
  useEffect(() => {
    if (!classMode || classRole !== 'STUDENT' || !requiredQuestIds) return;
    for (const id of requiredQuestIds) {
      if (save.questStatuses[id] === 'completed' && !sentQuestsRef.current.has(id)) {
        sentQuestsRef.current.add(id);
        cls.bridge.current?.questCompleted(id);
      }
    }
  }, [save.questStatuses, requiredQuestIds, classMode, classRole, cls.bridge]);
  useEffect(() => { if (!classMode) sentQuestsRef.current.clear(); }, [classMode]);

  // Activity / district telemetry
  useEffect(() => { cls.bridge.current?.setActivity(isDialogueActive ? 'DIALOGUE' : 'EXPLORING'); }, [isDialogueActive, cls.bridge]);
  useEffect(() => { cls.bridge.current?.setDistrict(currentDistrict); }, [currentDistrict, cls.bridge]);

  // Exam UI opens as soon as the portal delivered the student to the exam hall.
  useEffect(() => { if (cls.state.exam) setExamOpen(true); }, [cls.state.exam]);

  const handleCutsceneFinished = useCallback(() => {
    setCutsceneActive(false);
    if (classModeRef.current) {
      cls.bridge.current?.cutsceneFinished();
      cls.setSpace('BAGHDAD');
    }
    showToast('Selamat datang di Kota Bundar Baghdad, 762 M!');
    window.setTimeout(() => {
      DialogueManager.startDialogue('intro_baghdad');
    }, 350);
  }, [showToast, cls]);

  const handleActivityComplete = (
    activityId: string,
    xp: number,
    coins: number
  ) => {
    const objectiveMap: Record<string, string> = {
      act_ch1_timeline: 'obj_ch1_activity',
      act_ch2_khalifah: 'obj_ch2_activity',
      act_ch3_scientists: 'obj_ch3_activity',
      act_ch4_civilization: 'obj_ch4_activity',
      act_ch5_fall: 'obj_ch5_activity',
    };
    const objId = objectiveMap[activityId];

    updateSave((prev) => ({
      ...prev,
      xp: prev.xp + xp,
      coins: prev.coins + coins,
      completedActivityIds: prev.completedActivityIds.includes(activityId)
        ? prev.completedActivityIds
        : [...prev.completedActivityIds, activityId],
      completedObjectiveIds:
        objId && !prev.completedObjectiveIds.includes(objId)
          ? [...prev.completedObjectiveIds, objId]
          : prev.completedObjectiveIds,
    }));
    showToast(`Tantangan Selesai! (+${xp} XP)`);
  };

  const handleQuizComplete = (
    chapter: number,
    score: number,
    total: number,
    masteryLabel: string
  ) => {
    const passed = total > 0 && score / total >= 0.6;
    const objId = chapter > 0 ? `obj_ch${chapter}_quiz` : null;
    const xpGain = passed ? 75 : 20;
    const coinGain = passed ? 25 : 5;

    updateSave((prev) => ({
      ...prev,
      xp: prev.xp + xpGain,
      coins: prev.coins + coinGain,
      quizScores: {
        ...prev.quizScores,
        [`chapter_${chapter}`]: { score, total, masteryLabel },
      },
      completedObjectiveIds:
        passed && objId && !prev.completedObjectiveIds.includes(objId)
          ? [...prev.completedObjectiveIds, objId]
          : prev.completedObjectiveIds,
    }));

    if (chapter === 0 && passed) {
      window.setTimeout(() => {
        setActiveModal({ type: 'none' });
        setScreenState('gameover');
      }, 650);
    }
  };

  const handleUpdateSettings = (next: AudioSettings) => {
    updateSave((prev) => ({ ...prev, settings: next }));
  };

  const handleToggleMute = () => {
    handleUpdateSettings({ ...save.settings, muted: !save.settings.muted });
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0B101B]">
      {/* Live Three.js 3D Classroom & Baghdad Open World Canvas */}
      {screenState !== 'title' && (
        <ThreeGameCanvas
          initialTileX={save.playerX}
          initialTileY={save.playerY}
          playerGender={save.playerGender}
          playerName={save.playerName}
          collectedRelics={save.collectedRelicIds}
          cutsceneActive={cutsceneActive}
          onCutsceneFinished={handleCutsceneFinished}
          role={isTeacher ? 'teacher' : 'student'}
          onEngineReady={cls.attachEngine}
        />
      )}

      {/* Title Screen */}
      {screenState === 'title' && (
        <TitleScreen
          hasSave={hasExistingSave}
          modalOpen={activeModal.type !== 'none' || classEntry !== null}
          onContinue={continueExistingGame}
          onNewGame={openNewGameCharacterSelect}
          onOpenSettings={() => setActiveModal({ type: 'settings' })}
          onJoinClass={() => { cls.clearError(); setClassEntry('student'); }}
          onTeacherMode={() => { cls.clearError(); setClassEntry('teacher'); }}
        />
      )}

      {classEntry && (
        <ClassEntryModal
          mode={classEntry}
          busy={cls.state.status === 'connecting'}
          error={cls.state.error}
          onJoin={enterClassAsStudent}
          onCreate={enterClassAsTeacher}
          onCancel={() => setClassEntry(null)}
        />
      )}

      {/* Character Selection & Naming Modal */}
      {activeModal.type === 'character_select' && (
        <CharacterSelectModal
          initialGender={save.playerGender}
          initialName={activeModal.mode === 'edit' ? save.playerName : undefined}
          mode={activeModal.mode}
          onConfirm={
            activeModal.mode === 'edit'
              ? handleUpdateCharacterAndName
              : startNewAdventureAfterCharacterSelect
          }
          onCancel={() => setActiveModal({ type: 'none' })}
        />
      )}

      {/* Active Playing HUD */}
      {screenState === 'playing' && !cutsceneActive && !isDialogueActive &&
        (!classMode || (classRole === 'STUDENT' && classSpace === 'BAGHDAD')) && (
        <GameHUD
          save={save}
          playerTile={playerTile}
          currentDistrict={currentDistrict}
          currentInterior={currentInterior}
          nearbyTarget={nearbyTarget}
          onOpenJournal={() => setActiveModal({ type: 'journal' })}
          onOpenEncyclopedia={() => setActiveModal({ type: 'encyclopedia' })}
          onOpenAchievements={() => setActiveModal({ type: 'achievements' })}
          onOpenPause={() => setScreenState('paused')}
          onToggleMute={handleToggleMute}
          onOpenActivity={(activityId) =>
            setActiveModal({ type: 'activity', activityId })
          }
          onOpenQuiz={(chapter) => setActiveModal({ type: 'quiz', chapter })}
        />
      )}

      {/* 2D Visual Novel Dialogue Overlay */}
      {screenState === 'playing' && !cutsceneActive && !isTeacher && (
        <DialogueOverlay
          playerGender={save.playerGender}
          playerName={save.playerName}
        />
      )}

      {/* Educational Modals */}
      {activeModal.type === 'activity' && (
        <ActivityModal
          activityId={activeModal.activityId}
          alreadyCompleted={save.completedActivityIds.includes(
            activeModal.activityId
          )}
          onComplete={handleActivityComplete}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'quiz' && (
        <QuizModal
          chapter={activeModal.chapter}
          onComplete={handleQuizComplete}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'journal' && (
        <QuestJournalModal
          save={save}
          onClose={() => setActiveModal({ type: 'none' })}
          onOpenActivity={(activityId) =>
            setActiveModal({ type: 'activity', activityId })
          }
          onOpenQuiz={(chapter) => setActiveModal({ type: 'quiz', chapter })}
        />
      )}

      {activeModal.type === 'encyclopedia' && (
        <EncyclopediaModal
          unlockedIds={save.unlockedEncyclopediaIds}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {activeModal.type === 'achievements' && (
        <AchievementsModal
          save={save}
          onClose={() => setActiveModal({ type: 'none' })}
          onStartFinalExam={() => setActiveModal({ type: 'quiz', chapter: 0 })}
        />
      )}

      {activeModal.type === 'settings' && (
        <SettingsModal
          settings={save.settings}
          onUpdate={handleUpdateSettings}
          onClose={() => setActiveModal({ type: 'none' })}
        />
      )}

      {/* Pause Modal */}
      {screenState === 'paused' && activeModal.type === 'none' && (
        <PauseModal
          onResume={() => {
            setScreenState('playing');
            AudioManager.startBgm();
          }}
          onEditCharacter={openEditCharacterSelect}
          onOpenSettings={() => setActiveModal({ type: 'settings' })}
          onReturnToTitle={() => {
            setActiveModal({ type: 'none' });
            if (classMode) leaveClass();
            else setScreenState('title');
          }}
        />
      )}

      {/* Victory / Course Completion Modal */}
      {screenState === 'gameover' && (
        <VictoryModal
          save={save}
          onContinueExploring={() => setScreenState('playing')}
          onPlayAgain={openNewGameCharacterSelect}
        />
      )}

      {/* ---- Multiplayer Kelas overlays ---- */}
      {classMode && screenState !== 'title' && (
        <>
          <PortalFlash trigger={cls.state.portalFlash} />
          {isTeacher && (
            <TeacherDashboard
              state={cls.state}
              getEngine={() => cls.engine.current}
              onStart={() => void cls.startAdventure()}
              onEnd={() => void cls.endSession()}
              onFreeze={(f) => void cls.setFrozen(f)}
              onForceExam={(id) => void cls.forceExam(id)}
              onExportCsv={() => void cls.exportResultsCsv()}
              onViewSpace={cls.setTeacherViewSpace}
              onLeave={leaveClass}
            />
          )}
          {classRole === 'STUDENT' && classSpace === 'LOBBY' && !cutsceneActive && (
            <LobbyPanel snapshot={cls.state.snapshot} meId={cls.state.playerId} connected={cls.state.connected} />
          )}
          {classRole === 'STUDENT' && touchViewport && (classSpace === 'LOBBY' || classSpace === 'EXAM') &&
            !cutsceneActive && !examOpen && !classFrozen && !cls.state.ended && activeModal.type === 'none' && (
              <StudentTouchJoystick />
          )}
          {classRole === 'STUDENT' && classSpace === 'EXAM' && (
            <div className="fixed right-3 top-3 z-40 flex flex-col items-end gap-2">
              <CollapsibleLeaderboard entries={cls.state.leaderboard} meId={cls.state.playerId} />
              {!examOpen && !cls.state.result && (
                <button onClick={() => setExamOpen(true)} className="rounded-lg bg-[#D4A853] px-3 py-2 text-sm font-bold text-[#0B101B]">
                  Buka Soal Ujian
                </button>
              )}
            </div>
          )}
          {classRole === 'STUDENT' && classSpace === 'BAGHDAD' && !cutsceneActive && cls.state.leaderboard.length > 0 && (
            <LeaderboardPanel compact entries={cls.state.leaderboard} meId={cls.state.playerId} className="fixed left-3 top-1/2 z-30 hidden w-56 -translate-y-1/2 md:block" />
          )}
          {examOpen && cls.state.exam && cls.state.snapshot && classRole === 'STUDENT' && (
            <HotsExamModal
              questionIds={cls.state.snapshot.config.hotsQuestionIds}
              endsAt={myExamEndsAt}
              frozenAt={cls.state.snapshot.frozenAt}
              serverNow={() => cls.client.current?.serverNow() ?? Date.now()}
              result={cls.state.result}
              onSubmit={cls.submitExam}
              onClose={() => setExamOpen(false)}
            />
          )}
          {classFrozen && !cls.state.ended && (
            <div role="status" className="fixed inset-0 z-[56] flex items-center justify-center bg-[#0B101B]/70 backdrop-blur-sm">
              <p className="rounded-2xl border border-amber-400/70 bg-[#111a2b] px-8 py-6 text-center text-lg font-bold text-amber-100">
                Kelas dijeda oleh guru<br /><span className="text-sm font-normal text-[#9fb3c8]">Mohon tunggu, permainan akan dilanjutkan.</span>
              </p>
            </div>
          )}
          {cls.state.ended && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4">
              <div className="space-y-3 rounded-2xl border border-[#D4A853]/60 bg-[#111a2b] p-6 text-center text-[#F5ECD7]">
                <h2 className="text-xl font-bold text-[#FDE68A]">Sesi kelas telah berakhir</h2>
                <LeaderboardPanel entries={cls.state.leaderboard} meId={cls.state.playerId} />
                <button onClick={leaveClass} className="rounded-lg bg-[#D4A853] px-4 py-2 font-bold text-[#0B101B]">Kembali ke Judul</button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Subtle Toast Banner for Rewards & Quest Updates */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B101B]/95 border border-[#D4A853] text-xs sm:text-sm font-semibold text-[#FDE68A] shadow-xl">
            <Sparkles className="w-4 h-4 text-[#FBBF24] shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </main>
  );
}
