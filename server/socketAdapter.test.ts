import test from 'node:test';
import assert from 'node:assert/strict';
import { attachClassroom, type MinimalServer, type MinimalSocket } from './socketAdapter';

class FakeSocket implements MinimalSocket {
  handlers = new Map<string, (...a: any[]) => void>();
  received: Array<{ ev: string; args: any[] }> = [];
  constructor(public id: string) {}
  on(ev: string, h: (...a: any[]) => void) { this.handlers.set(ev, h); }
  emit(ev: string, ...args: any[]) { this.received.push({ ev, args }); }
  /** simulate client emit with ack */
  call(ev: string, ...args: any[]) {
    let out: any;
    this.handlers.get(ev)!(...args, (r: any) => { out = r; });
    return out;
  }
}
class FakeServer implements MinimalServer {
  h!: (s: MinimalSocket) => void;
  on(_e: 'connection', h: (s: MinimalSocket) => void) { this.h = h; }
  connect(id: string) { const s = new FakeSocket(id); this.h(s); return s; }
}

test('adapter wires events to the core and routes outputs to the right sockets', () => {
  const io = new FakeServer();
  const { core, stop } = attachClassroom(io, { autoTick: false });
  const teacher = io.connect('T'); const stu = io.connect('S');
  const c = teacher.call('room:create', { teacherName: 'Guru' });
  assert.ok(c.ok); const code = c.data.code;
  assert.match(code, /^\d{6}$/);
  const j = stu.call('room:join', { code, name: 'Ani', avatar: 'Student_Female_Hijab' });
  assert.ok(j.ok);
  assert.equal(stu.call('room:join', { code: 'abc', name: 'x', avatar: 'Student_Male' }).ok, false);
  const st = teacher.call('teacher:start');
  assert.ok(st.ok);
  assert.ok(stu.received.some((m) => m.ev === 'session:cutscene'));
  assert.equal(stu.call('teacher:start').ok, false, 'student cannot start');
  const ping = stu.call('clock:ping', 123);
  assert.equal(typeof ping, 'number');
  stu.handlers.get('student:telemetry')!({ x: 'bad' }); // must not throw
  stu.handlers.get('student:telemetry')!(null);
  stu.handlers.get('disconnect')!();
  assert.equal(core.snapshotOf(code)!.players[0].connected, false);
  stop();
});

test('handlers without ack callback do not crash', () => {
  const io = new FakeServer();
  const { stop } = attachClassroom(io, { autoTick: false });
  const s = io.connect('X');
  assert.doesNotThrow(() => s.handlers.get('room:create')!({ teacherName: 'G' }));
  assert.doesNotThrow(() => s.handlers.get('room:join')!(undefined));
  stop();
});
