import { CHARACTERS } from '../data/characters';
import { DIALOGUE_SCENES } from '../data/dialogues';
import { AudioManager } from '../systems/AudioManager';
import { EventManager } from '../systems/EventManager';
import { fillPlayerName } from './playerName';
import type {
  CharacterId,
  DialogueChoice,
  DialogueHistoryEntry,
  DialogueLine,
  DialogueSceneData,
  DistrictId,
  ExpressionType,
  MouthFrame,
} from '../types/game';
import {
  completeTypewriterImmediately,
  createMouthAnimState,
  createTypewriterState,
  setMouthAnimActive,
  stepMouthAnim,
  stepTypewriter,
  type MouthAnimState,
  type TextSpeed,
  type TypewriterState,
} from './typewriterEngine';

export interface DialogueSnapshot {
  isActive: boolean;
  sceneId: string | null;
  title: string;
  background: DistrictId;
  leftSpeaker: CharacterId;
  rightSpeaker: CharacterId;
  activeSpeaker: CharacterId;
  leftExpression: ExpressionType;
  rightExpression: ExpressionType;
  leftMouthFrame: MouthFrame;
  rightMouthFrame: MouthFrame;
  visibleText: string;
  fullText: string;
  isTyping: boolean;
  isHistoricalReconstruction: boolean;
  choices: DialogueChoice[];
  lineIndex: number;
  totalLines: number;
  autoMode: boolean;
  customNpcProfile?: DialogueSceneData['customNpcProfile'];
  history: DialogueHistoryEntry[];
}

class DialogueManagerImpl {
  private registry: Record<string, DialogueSceneData> = { ...DIALOGUE_SCENES };
  private activeScene: DialogueSceneData | null = null;
  private lineIndex = 0;
  private playerName = 'Penjelajah';

  private activeSpeaker: CharacterId = 'al_khawarizmi';
  private leftSpeaker: CharacterId = 'player';
  private rightSpeaker: CharacterId = 'al_khawarizmi';
  private leftExpression: ExpressionType = 'normal';
  private rightExpression: ExpressionType = 'normal';

  private typewriter: TypewriterState = createTypewriterState('');
  private leftMouth: MouthAnimState = createMouthAnimState();
  private rightMouth: MouthAnimState = createMouthAnimState();

  private autoMode = false;
  private autoCooldownMs = 0;
  private textSpeed: TextSpeed = 'normal';
  private history: DialogueHistoryEntry[] = [];
  private historyRecordedLineKeys = new Set<string>();

  private subscribers = new Set<(snap: DialogueSnapshot) => void>();
  private rafId: number | null = null;
  private lastTickMs = 0;
  private sfxTickCounter = 0;

  /** The student's chosen name: replaces `{name}` in every dialogue line, choice and history entry. */
  public setPlayerName(name: string): void {
    this.playerName = name.trim() || 'Penjelajah';
  }

  public setTextSpeed(speed: TextSpeed): void {
    this.textSpeed = speed;
  }

  public loadDialogue(
    sceneOrRecord: DialogueSceneData | Record<string, DialogueSceneData>
  ): void {
    if ('scene_id' in sceneOrRecord && typeof sceneOrRecord.scene_id === 'string') {
      const scene = sceneOrRecord as DialogueSceneData;
      this.registry[scene.scene_id] = scene;
    } else {
      Object.assign(this.registry, sceneOrRecord);
    }
  }

  public startDialogue(sceneId: string): boolean {
    const scene = this.registry[sceneId];
    if (!scene || scene.dialogues.length === 0) return false;
    return this.startScene(scene);
  }

  public startAdhocDialogue(scene: DialogueSceneData): boolean {
    if (!scene || scene.dialogues.length === 0) return false;
    this.registry[scene.scene_id] = scene;
    return this.startScene(scene);
  }

  private startScene(scene: DialogueSceneData): boolean {
    this.activeScene = scene;
    this.lineIndex = 0;
    this.leftSpeaker = scene.leftSpeaker || 'player';
    this.rightSpeaker = scene.rightSpeaker || 'al_khawarizmi';
    this.leftExpression = 'normal';
    this.rightExpression = 'normal';
    this.autoMode = false;
    this.autoCooldownMs = 0;

    EventManager.emit('world:setInputFrozen', { frozen: true });
    EventManager.emit('dialogue:started', { sceneId: scene.scene_id });

    this.loadCurrentLine();
    this.startLoop();
    this.notify();
    return true;
  }

  public endDialogue(): void {
    if (!this.activeScene) return;
    const finishedId = this.activeScene.scene_id;
    this.stopLoop();
    this.setMouthAnimation(false);
    this.activeScene = null;
    this.autoMode = false;
    EventManager.emit('world:setInputFrozen', { frozen: false });
    EventManager.emit('dialogue:ended', { sceneId: finishedId });
    this.notify();
  }

  public setSpeaker(speakerId: CharacterId): void {
    this.activeSpeaker = speakerId;
    if (speakerId !== this.leftSpeaker && speakerId !== this.rightSpeaker) {
      this.rightSpeaker = speakerId;
    }
    // Ensure non-speaking character stops moving mouth immediately
    if (speakerId === this.leftSpeaker) {
      this.rightMouth = setMouthAnimActive(this.rightMouth, false);
    } else {
      this.leftMouth = setMouthAnimActive(this.leftMouth, false);
    }
    this.notify();
  }

  public setExpression(expression: ExpressionType, targetSpeaker?: CharacterId): void {
    const speaker = targetSpeaker ?? this.activeSpeaker;
    if (speaker === this.leftSpeaker) {
      this.leftExpression = expression;
    } else {
      this.rightExpression = expression;
    }
    this.notify();
  }

  public setMouthAnimation(active: boolean): void {
    if (!active) {
      this.leftMouth = setMouthAnimActive(this.leftMouth, false);
      this.rightMouth = setMouthAnimActive(this.rightMouth, false);
    } else if (this.activeSpeaker === this.leftSpeaker) {
      this.leftMouth = setMouthAnimActive(this.leftMouth, true);
      this.rightMouth = setMouthAnimActive(this.rightMouth, false);
    } else {
      this.rightMouth = setMouthAnimActive(this.rightMouth, true);
      this.leftMouth = setMouthAnimActive(this.leftMouth, false);
    }
    this.notify();
  }

  public next(): void {
    if (!this.activeScene) return;
    const currentLine = this.activeScene.dialogues[this.lineIndex];
    if (!currentLine) {
      this.endDialogue();
      return;
    }

    if (this.typewriter.isTyping) {
      this.typewriter = completeTypewriterImmediately(this.typewriter);
      this.setMouthAnimation(false);
      this.recordHistory(currentLine);
      this.notify();
      return;
    }

    // If choices are present on this line, wait for explicit choice selection
    if (currentLine.choices && currentLine.choices.length > 0) {
      return;
    }

    this.triggerLineEvents(currentLine);

    if (this.lineIndex + 1 < this.activeScene.dialogues.length) {
      this.lineIndex += 1;
      this.loadCurrentLine();
      this.notify();
    } else {
      this.endDialogue();
    }
  }

  public skip(): void {
    if (!this.activeScene) return;
    // Process all remaining line events cleanly before closing
    for (let i = this.lineIndex; i < this.activeScene.dialogues.length; i += 1) {
      const line = this.activeScene.dialogues[i];
      this.recordHistory(line);
      this.triggerLineEvents(line);
    }
    this.endDialogue();
  }

  public toggleAuto(): void {
    this.autoMode = !this.autoMode;
    this.autoCooldownMs = 0;
    this.notify();
  }

  public selectChoice(choiceIndex: number): void {
    if (!this.activeScene) return;
    const currentLine = this.activeScene.dialogues[this.lineIndex];
    const choice = currentLine?.choices?.[choiceIndex];
    if (!choice) return;

    AudioManager.playClick();
    this.triggerLineEvents(currentLine);

    if (choice.xpReward || choice.coinReward || choice.unlockEncyclopediaId) {
      EventManager.emit('reward:grant', {
        xp: choice.xpReward,
        coins: choice.coinReward,
        unlockEncyclopediaId: choice.unlockEncyclopediaId,
        reason: 'Pilihan dialog',
      });
    }
    if (choice.triggerQuestId) {
      EventManager.emit('quest:activate', { questId: choice.triggerQuestId });
    }
    if (choice.openActivityId) {
      const actId = choice.openActivityId;
      this.endDialogue();
      EventManager.emit('ui:openActivity', { activityId: actId });
      return;
    }
    if (typeof choice.openQuizChapter === 'number') {
      const ch = choice.openQuizChapter;
      this.endDialogue();
      EventManager.emit('ui:openQuiz', { chapter: ch });
      return;
    }
    if (choice.nextSceneId && this.registry[choice.nextSceneId]) {
      this.startDialogue(choice.nextSceneId);
      return;
    }
    if (typeof choice.jumpToIndex === 'number') {
      this.lineIndex = Math.max(
        0,
        Math.min(choice.jumpToIndex, this.activeScene.dialogues.length - 1)
      );
      this.loadCurrentLine();
      this.notify();
      return;
    }
    this.endDialogue();
  }

  public getHistory(): DialogueHistoryEntry[] {
    return [...this.history];
  }

  public clearHistory(): void {
    this.history = [];
    this.historyRecordedLineKeys.clear();
    this.notify();
  }

  public subscribe(listener: (snap: DialogueSnapshot) => void): () => void {
    this.subscribers.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.subscribers.delete(listener);
    };
  }

  public getSnapshot(): DialogueSnapshot {
    const currentLine = this.activeScene?.dialogues[this.lineIndex];
    const choices =
      !this.typewriter.isTyping && currentLine?.choices
        ? currentLine.choices.map((c) => ({ ...c, label: fillPlayerName(c.label, this.playerName) }))
        : [];

    return {
      isActive: Boolean(this.activeScene),
      sceneId: this.activeScene?.scene_id ?? null,
      title: this.activeScene?.title ?? '',
      background: this.activeScene?.background ?? 'kota_baghdad',
      leftSpeaker: this.leftSpeaker,
      rightSpeaker: this.rightSpeaker,
      activeSpeaker: this.activeSpeaker,
      leftExpression: this.leftExpression,
      rightExpression: this.rightExpression,
      leftMouthFrame: this.leftMouth.frame,
      rightMouthFrame: this.rightMouth.frame,
      visibleText: this.typewriter.fullText.slice(0, this.typewriter.visibleCount),
      fullText: this.typewriter.fullText,
      isTyping: this.typewriter.isTyping,
      isHistoricalReconstruction: currentLine?.isHistoricalReconstruction ?? true,
      choices,
      lineIndex: this.lineIndex,
      totalLines: this.activeScene?.dialogues.length ?? 0,
      autoMode: this.autoMode,
      customNpcProfile: this.activeScene?.customNpcProfile,
      history: this.history,
    };
  }

  private loadCurrentLine(): void {
    if (!this.activeScene) return;
    const line = this.activeScene.dialogues[this.lineIndex];
    if (!line) return;

    this.setSpeaker(line.speaker);
    this.setExpression(line.expression, line.speaker);
    this.typewriter = createTypewriterState(fillPlayerName(line.text, this.playerName), this.textSpeed);
    this.setMouthAnimation(this.typewriter.isTyping);
    this.autoCooldownMs = 0;

    if (!this.typewriter.isTyping) {
      this.recordHistory(line);
    }
  }

  private recordHistory(line: DialogueLine): void {
    if (!this.activeScene) return;
    const key = `${this.activeScene.scene_id}:${this.lineIndex}:${line.text.slice(0, 24)}`;
    if (this.historyRecordedLineKeys.has(key)) return;
    this.historyRecordedLineKeys.add(key);

    const charName =
      line.speaker === 'player'
        ? this.playerName
        : this.activeScene.customNpcProfile
          ? this.activeScene.customNpcProfile.name
          : CHARACTERS[line.speaker]?.name ?? line.speaker;
    this.history = [
      ...this.history.slice(-49),
      {
        id: `${Date.now()}_${this.lineIndex}`,
        speakerId: line.speaker,
        speakerName: charName,
        text: fillPlayerName(line.text, this.playerName),
        timestamp: Date.now(),
      },
    ];
  }

  private triggerLineEvents(line: DialogueLine): void {
    const evt = line.onCompleteEvent;
    if (!evt) return;

    if (evt.completeObjectiveId) {
      EventManager.emit('quest:completeObjective', {
        objectiveId: evt.completeObjectiveId,
      });
    }
    if (evt.triggerQuestId) {
      EventManager.emit('quest:activate', { questId: evt.triggerQuestId });
    }
    if (evt.xpReward || evt.coinReward || evt.unlockEncyclopediaId) {
      EventManager.emit('reward:grant', {
        xp: evt.xpReward,
        coins: evt.coinReward,
        unlockEncyclopediaId: evt.unlockEncyclopediaId,
        reason: 'Dialog sejarah',
      });
    }
  }

  private startLoop(): void {
    if (this.rafId !== null || typeof window === 'undefined') return;
    this.lastTickMs = performance.now();
    const tick = (now: number) => {
      if (!this.activeScene) {
        this.rafId = null;
        return;
      }
      const deltaMs = Math.min(now - this.lastTickMs, 60);
      this.lastTickMs = now;

      let changed = false;

      if (this.typewriter.isTyping) {
        const prevCount = this.typewriter.visibleCount;
        this.typewriter = stepTypewriter(this.typewriter, deltaMs, this.textSpeed);
        if (this.typewriter.visibleCount !== prevCount) {
          changed = true;
          this.sfxTickCounter += 1;
          if (this.sfxTickCounter % 3 === 0) {
            AudioManager.playTypewriterTick();
          }
        }
        if (!this.typewriter.isTyping) {
          this.leftMouth = setMouthAnimActive(this.leftMouth, false);
          this.rightMouth = setMouthAnimActive(this.rightMouth, false);
          const line = this.activeScene.dialogues[this.lineIndex];
          if (line) this.recordHistory(line);
          changed = true;
        }
      } else if (this.autoMode) {
        const line = this.activeScene.dialogues[this.lineIndex];
        if (!line?.choices?.length) {
          this.autoCooldownMs += deltaMs;
          if (this.autoCooldownMs >= 1800) {
            this.autoCooldownMs = 0;
            this.next();
            return;
          }
        }
      }

      if (this.leftMouth.active) {
        const prev = this.leftMouth.frame;
        this.leftMouth = stepMouthAnim(this.leftMouth, deltaMs);
        if (this.leftMouth.frame !== prev) changed = true;
      }
      if (this.rightMouth.active) {
        const prev = this.rightMouth.frame;
        this.rightMouth = stepMouthAnim(this.rightMouth, deltaMs);
        if (this.rightMouth.frame !== prev) changed = true;
      }

      if (changed) {
        this.notify();
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private notify(): void {
    const snap = this.getSnapshot();
    this.subscribers.forEach((cb) => cb(snap));
  }
}

export const DialogueManager = new DialogueManagerImpl();

if (typeof window !== 'undefined') {
  (window as unknown as { DialogueManager: DialogueManagerImpl }).DialogueManager =
    DialogueManager;
}
