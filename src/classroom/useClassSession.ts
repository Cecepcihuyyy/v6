/**
 * useClassSession: React lifecycle for a class session (connection, bridge, roster, leaderboard).
 * App.tsx supplies the game-side callbacks through `callbacks`; the hook exposes plain state to the UI.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameEngineApi } from '../game3d/core/GameEngine';
import { ClassClient, connectClassServer } from '../multiplayer/ClassClient';
import { buildResultsCsv } from '../shared/resultsCsv';
import { ClassNetworkBridge } from '../multiplayer/ClassNetworkBridge';
import type {
  AvatarId, ClassConfig, ClassRole, LeaderboardEntry, RoomSnapshot, ScoreBreakdown, SpaceId,
} from '../multiplayer/protocol';

export interface ClassCallbacks {
  onCutsceneStart(): void;
  isBusy(): boolean;
  onToast(msg: string): void;
}

export interface ClassSessionState {
  status: 'idle' | 'connecting' | 'active';
  role: ClassRole | null;
  playerId: string | null;
  snapshot: RoomSnapshot | null;
  space: SpaceId;
  connected: boolean;
  leaderboard: LeaderboardEntry[];
  exam: { startedAt: number; endsAt: number } | null;
  result: { breakdown: ScoreBreakdown; rank: number } | null;
  portalFlash: number; // increments each time the portal effect starts
  ended: boolean;
  error: string | null;
  viewSpace: SpaceId;
}

const initial: ClassSessionState = {
  status: 'idle', role: null, playerId: null, snapshot: null, space: 'LOBBY', connected: false,
  leaderboard: [], exam: null, result: null, portalFlash: 0, ended: false, error: null, viewSpace: 'LOBBY',
};

export function useClassSession(callbacks: ClassCallbacks) {
  const [state, setState] = useState<ClassSessionState>(initial);
  const clientRef = useRef<ClassClient | null>(null);
  const bridgeRef = useRef<ClassNetworkBridge | null>(null);
  const engineRef = useRef<GameEngineApi | null>(null);
  const cbRef = useRef(callbacks);
  cbRef.current = callbacks;
  const patch = useCallback((p: Partial<ClassSessionState>) => setState((s) => ({ ...s, ...p })), []);

  const teardown = useCallback(() => {
    bridgeRef.current?.dispose();
    bridgeRef.current = null;
    clientRef.current?.leave();
    clientRef.current = null;
  }, []);

  useEffect(() => teardown, [teardown]);

  const open = useCallback(async (role: ClassRole, join: (c: ClassClient) => Promise<{ playerId: string }>) => {
    teardown();
    setState({ ...initial, status: 'connecting', role });
    try {
      const client = await connectClassServer();
      clientRef.current = client;
      let autoSwitched = false;
      client.on('state', (snapshot) => {
        setState((s) => ({
          ...s, snapshot, leaderboard: snapshot.leaderboard, ended: snapshot.phase === 'ENDED' || s.ended,
        }));
        // Teacher: once the adventure starts, follow the class into Baghdad (once; the teacher may switch freely afterwards).
        if (role === 'TEACHER' && !autoSwitched && (snapshot.phase === 'CUTSCENE' || snapshot.phase === 'ADVENTURE')) {
          autoSwitched = true;
          bridgeRef.current?.setTeacherViewSpace('BAGHDAD');
          setState((s) => ({ ...s, viewSpace: 'BAGHDAD' }));
        }
      });
      client.on('leaderboard', (leaderboard) => patch({ leaderboard }));
      client.on('ended', () => patch({ ended: true }));
      client.on('closed', (r) => patch({ error: r, status: 'idle' }));
      client.on('connection', ({ connected }) => patch({ connected }));
      const bridge = new ClassNetworkBridge(client, role, {
        onCutsceneStart: () => { patch({ space: 'CUTSCENE' }); cbRef.current.onCutsceneStart(); },
        onExamEntered: (exam) => patch({ exam, space: 'EXAM' }),
        onPortalStart: () => setState((s) => ({ ...s, portalFlash: s.portalFlash + 1 })),
        onError: (m) => cbRef.current.onToast(m),
        isBusy: () => cbRef.current.isBusy(),
      });
      bridgeRef.current = bridge;
      if (engineRef.current) bridge.attachEngine(engineRef.current);
      const { playerId } = await join(client);
      setState((s) => ({ ...s, status: 'active', playerId, connected: true, snapshot: client.snapshot ?? s.snapshot }));
      return null;
    } catch (e) {
      teardown();
      const msg = e instanceof Error ? e.message : 'Gagal terhubung.';
      setState({ ...initial, error: msg });
      return msg;
    }
  }, [patch, teardown]);

  const joinAsStudent = useCallback(
    (code: string, name: string, avatar: AvatarId) => open('STUDENT', (c) => c.join(code, name, avatar)),
    [open]
  );
  const createAsTeacher = useCallback(
    (name: string, config?: Partial<ClassConfig>) => open('TEACHER', (c) => c.createRoom(name, config)),
    [open]
  );

  const guard = useCallback(async <T,>(fn: (c: ClassClient) => Promise<T>): Promise<T | null> => {
    const c = clientRef.current;
    if (!c) return null;
    try { return await fn(c); } catch (e) {
      cbRef.current.onToast(e instanceof Error ? e.message : 'Terjadi kesalahan.');
      return null;
    }
  }, []);

  const startAdventure = useCallback(() => guard((c) => c.start()), [guard]);
  const endSession = useCallback(() => guard((c) => c.end()), [guard]);
  const configure = useCallback((cfg: Partial<ClassConfig>) => guard((c) => c.configure(cfg)), [guard]);
  const setFrozen = useCallback((frozen: boolean) => guard((c) => c.freeze(frozen)), [guard]);
  const forceExam = useCallback(async (studentId?: string) => {
    const r = await guard((c) => c.forceExam(studentId));
    if (r) cbRef.current.onToast(`${r.count} siswa diarahkan ke ruang ujian.`);
    return r;
  }, [guard]);
  /** Downloads the class results as a UTF-8 CSV (Excel-friendly). */
  const exportResultsCsv = useCallback(async () => {
    const rows = await guard((c) => c.results());
    if (!rows) return false;
    const blob = new Blob([buildResultsCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nilai-kelas-${clientRef.current?.code ?? 'kelas'}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }, [guard]);
  const submitExam = useCallback(async (answers: Array<number | null>, tabSwitches: number) => {
    const r = await guard((c) => c.submitExam(answers, tabSwitches));
    if (r) patch({ result: r });
    return r;
  }, [guard, patch]);

  const attachEngine = useCallback((api: GameEngineApi | null) => {
    engineRef.current = api;
    bridgeRef.current?.attachEngine(api);
  }, []);

  const setTeacherViewSpace = useCallback((space: SpaceId) => {
    bridgeRef.current?.setTeacherViewSpace(space);
    patch({ viewSpace: space });
  }, [patch]);

  const leave = useCallback(() => { teardown(); setState(initial); }, [teardown]);

  return {
    state, bridge: bridgeRef, engine: engineRef, client: clientRef,
    joinAsStudent, createAsTeacher, startAdventure, endSession, configure, submitExam, setFrozen, forceExam, exportResultsCsv,
    attachEngine, setTeacherViewSpace, leave, setSpace: (space: SpaceId) => patch({ space }), clearError: () => patch({ error: null }),
  };
}
export type ClassSession = ReturnType<typeof useClassSession>;
