import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { QUESTS } from '../data/quests';
import { NAME_MAX, isValidRoomCode, type AvatarId, type ClassConfig } from '../multiplayer/protocol';

interface Props {
  mode: 'student' | 'teacher';
  busy: boolean;
  error: string | null;
  onJoin: (code: string, name: string, avatar: AvatarId) => void;
  onCreate: (name: string, config: Partial<ClassConfig>) => void;
  onCancel: () => void;
}

const MAIN = QUESTS.filter((q) => q.type === 'main');
const field = 'w-full rounded-lg bg-[#0B101B] border border-[#2a3750] px-3 py-2 text-[#F5ECD7] outline-none text-base focus:border-[#D4A853]';

export function ClassEntryModal({ mode, busy, error, onJoin, onCreate, onCancel }: Props) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarId>('Student_Male');
  const [required, setRequired] = useState<string[]>(MAIN.map((q) => q.id));
  const [minutes, setMinutes] = useState(15);
  const student = mode === 'student';
  const valid = student ? isValidRoomCode(code) && name.trim().length > 0 : name.trim().length > 0 && required.length > 0;

  const submit = () => {
    if (!valid || busy) return;
    if (student) onJoin(code, name.trim(), avatar);
    else onCreate(name.trim(), { requiredQuestIds: required, examSeconds: minutes * 60 });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/70 p-3 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <form
        onSubmit={(e) => { e.preventDefault(); submit(); }}
        className="my-auto w-full max-w-md space-y-3 rounded-2xl border border-[#D4A853]/60 bg-[#111a2b] p-4 text-[#F5ECD7] shadow-2xl sm:p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#FDE68A]">{student ? 'Masuk Kelas' : 'Buat Kelas (Guru)'}</h2>
          <button type="button" onClick={onCancel} aria-label="Tutup"><X className="h-5 w-5" /></button>
        </div>

        {student && (
          <label className="block text-sm">Kode kelas (6 digit)
            <input
              className={`${field} mt-1 text-center text-2xl tracking-[0.5em] font-mono`}
              inputMode="numeric" autoFocus maxLength={6} value={code} placeholder="000000"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
        )}

        <label className="block text-sm">{student ? 'Nama kamu' : 'Nama guru'}
          <input className={`${field} mt-1`} maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />
        </label>

        {student && (
          <fieldset className="grid grid-cols-2 gap-2 text-sm">
            <legend className="mb-1">Pilih avatar</legend>
            {([['Student_Male', 'Siswa Laki-laki'], ['Student_Female_Hijab', 'Siswi Berhijab']] as const).map(([id, label]) => (
              <button
                key={id} type="button" onClick={() => setAvatar(id)} aria-pressed={avatar === id}
                className={`rounded-lg border px-3 py-3 ${avatar === id ? 'border-[#D4A853] bg-[#D4A853]/15' : 'border-[#2a3750]'}`}
              >{label}</button>
            ))}
          </fieldset>
        )}

        {!student && (
          <>
            <fieldset className="space-y-1 text-sm">
              <legend className="mb-1">Quest wajib sebelum ujian</legend>
              {MAIN.map((q) => (
                <label key={q.id} className="flex items-center gap-2">
                  <input
                    type="checkbox" checked={required.includes(q.id)}
                    onChange={(e) => setRequired((r) => e.target.checked ? [...r, q.id] : r.filter((x) => x !== q.id))}
                  />
                  <span>{q.title}</span>
                </label>
              ))}
            </fieldset>
            <label className="block text-sm">Durasi ujian HOTS: {minutes} menit
              <input type="range" min={5} max={60} step={5} value={minutes} className="w-full"
                onChange={(e) => setMinutes(Number(e.target.value))} />
            </label>
          </>
        )}

        {error && <p role="alert" className="rounded bg-red-900/40 px-3 py-2 text-sm text-red-200">{error}</p>}

        <button
          type="submit" disabled={!valid || busy}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4A853] py-2.5 font-bold text-[#0B101B] disabled:opacity-40"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {student ? 'Gabung' : 'Buat Kelas'}
        </button>
      </form>
    </div>
  );
}
