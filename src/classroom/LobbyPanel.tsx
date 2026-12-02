import { Users } from 'lucide-react';
import type { RoomSnapshot } from '../multiplayer/protocol';

/** Student view while waiting in the lobby classroom. */
export function LobbyPanel({ snapshot, meId, connected }: { snapshot: RoomSnapshot | null; meId: string | null; connected: boolean }) {
  const players = snapshot?.players.filter((p) => p.connected) ?? [];
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center p-3" data-testid="lobby-panel">
      <div className="pointer-events-auto max-h-[42dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#D4A853]/60 bg-[#0B101B]/92 p-3 text-[#F5ECD7] shadow-2xl sm:p-4">
        <p className="text-xs uppercase tracking-widest text-[#9fb3c8]">Kode Kelas</p>
        <p className="font-mono text-2xl font-bold tracking-[0.3em] sm:text-3xl text-[#FDE68A]">{snapshot?.code ?? '······'}</p>
        <p className="mt-2 flex items-center gap-2 text-sm"><Users className="h-4 w-4" /> {players.length} siswa di lobby</p>
        <ul className="mt-1 flex flex-wrap gap-1 text-xs">
          {players.map((p) => (
            <li key={p.id} className={`rounded-full px-2 py-0.5 ${p.id === meId ? 'bg-[#14B8A6]/30' : 'bg-white/10'}`}>{p.name}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-[#FDE68A]">
          {!connected ? 'Koneksi terputus… mencoba menyambung kembali.' :
            snapshot && !snapshot.teacherConnected ? 'Guru terputus. Menunggu guru kembali…' :
            'Berjalanlah di kelas dan temui temanmu. Menunggu guru menekan “Mulai Petualangan”…'}
        </p>
        <p className="mt-1 text-xs text-[#9fb3c8]">WASD / panah untuk berjalan (di HP: joystick di kiri bawah). Seret layar untuk memutar kamera.</p>
      </div>
    </div>
  );
}
