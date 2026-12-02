import { useState } from 'react';
import { Check, Play, User, X } from 'lucide-react';
import type { PlayerAvatarGender } from '../../types/game';
import { CharacterPreview3D } from './CharacterPreview3D';

interface CharacterSelectModalProps {
  initialGender?: PlayerAvatarGender;
  initialName?: string;
  mode?: 'new' | 'edit';
  onConfirm: (gender: PlayerAvatarGender, playerName: string) => void;
  onCancel: () => void;
}

export function CharacterSelectModal({
  initialGender = 'boy',
  initialName,
  mode = 'new',
  onConfirm,
  onCancel,
}: CharacterSelectModalProps) {
  const [selectedGender, setSelectedGender] = useState<PlayerAvatarGender>(initialGender);
  const [customName, setCustomName] = useState(
    initialName?.trim() || (initialGender === 'girl' ? 'Aisyah' : 'Tariq')
  );
  const [nameError, setNameError] = useState<string | null>(null);

  const handleSelectGender = (gender: PlayerAvatarGender) => {
    setSelectedGender(gender);
    if (customName === 'Tariq' && gender === 'girl') {
      setCustomName('Aisyah');
    } else if (customName === 'Aisyah' && gender === 'boy') {
      setCustomName('Tariq');
    }
  };

  const handleSubmit = () => {
    const cleanName = customName.trim();
    if (cleanName.length < 2) {
      setNameError('Masukkan nama penjelajah minimal 2 huruf.');
      return;
    }
    setNameError(null);
    onConfirm(selectedGender, cleanName);
  };

  return (
    <div
      data-testid="character-select-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B14]/88 p-3 sm:p-4"
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0F172A] border border-[#D4A853]/55 shadow-2xl">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#D4A853]/25">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#FDE68A]">
              {mode === 'edit' ? 'Ubah Karakter & Nama Penjelajah' : 'Pilih Karakter & Nama Siswa'}
            </h2>
            <p className="text-xs sm:text-sm text-[#CBD5E1]">
              {mode === 'edit'
                ? 'Sesuaikan karakter 3D dan namamu tanpa menghapus progres petualangan'
                : 'Tentukan karakter siswa MTs yang akan belajar di kelas lalu berteleportasi ke Baghdad'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup pilihan karakter"
            onClick={onCancel}
            className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Live Interactive 3D Character Preview */}
          <div className="md:col-span-5 space-y-2.5">
            <CharacterPreview3D gender={selectedGender} />
            <div className="rounded-lg bg-[#11192A] border border-white/10 px-3.5 py-2.5 text-xs text-[#CBD5E1]">
              <span className="font-semibold text-[#FDE68A]">
                {selectedGender === 'boy' ? 'Siswa Laki-Laki' : 'Siswi Perempuan'}
              </span>
              <span className="text-[#94A3B8]"> · </span>
              <span>
                {selectedGender === 'boy'
                  ? 'Seragam putih berkerah dasi navy, emblem saku, celana 3/4 navy & tas ransel.'
                  : 'Seragam putih berkerah pita navy, rok lipit biru dongker, kuncir tinggi & tas ransel.'}
              </span>
            </div>
          </div>

          {/* Gender Cards, Name Input & Confirm Actions */}
          <div className="md:col-span-7 space-y-4">
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                data-testid="select-boy-btn"
                onClick={() => handleSelectGender('boy')}
                className={`group rounded-xl p-3.5 border text-left transition-all ${
                  selectedGender === 'boy'
                    ? 'bg-[#17253B] border-[#D4A853] ring-2 ring-[#D4A853]/35'
                    : 'bg-[#11192A] border-white/15 hover:border-[#D4A853]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-[#243456] border border-[#D4A853]/40 flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 64 64" className="w-10 h-10">
                        <circle cx="32" cy="21" r="10" fill="#E3B18D" />
                        <path d="M22 18 C22 10, 42 10, 42 18 L40 14 L24 14 Z" fill="#241D1A" />
                        <path d="M18 58 L21 34 L43 34 L46 58 Z" fill="#F4F5F8" />
                        <polygon points="30,34 34,34 33,52 31,52" fill="#243456" />
                        <rect x="37" y="40" width="5" height="6" fill="#9B6B3C" />
                      </svg>
                    </div>
                    <div>
                      <div className="font-display text-sm sm:text-base font-bold text-[#FAF6EE]">
                        Siswa Laki-Laki
                      </div>
                      <p className="text-xs text-[#94A3B8]">
                        Kemeja putih, dasi navy, celana 3/4 & ransel sekolah
                      </p>
                    </div>
                  </div>
                  {selectedGender === 'boy' && (
                    <span className="w-6 h-6 rounded-full bg-[#D4A853] text-[#0B101B] flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </span>
                  )}
                </div>
              </button>

              <button
                type="button"
                data-testid="select-girl-btn"
                onClick={() => handleSelectGender('girl')}
                className={`group rounded-xl p-3.5 border text-left transition-all ${
                  selectedGender === 'girl'
                    ? 'bg-[#17253B] border-[#D4A853] ring-2 ring-[#D4A853]/35'
                    : 'bg-[#11192A] border-white/15 hover:border-[#D4A853]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-[#243456] border border-[#D4A853]/40 flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 64 64" className="w-10 h-10">
                        <circle cx="43" cy="18" r="6" fill="#241D1A" />
                        <circle cx="32" cy="21" r="10" fill="#E3B18D" />
                        <path d="M22 19 C22 10, 42 10, 42 19 L39 14 L25 14 Z" fill="#241D1A" />
                        <path d="M18 58 L21 34 L43 34 L46 58 Z" fill="#F4F5F8" />
                        <polygon points="27,36 32,38 27,40" fill="#243456" />
                        <polygon points="37,36 32,38 37,40" fill="#243456" />
                      </svg>
                    </div>
                    <div>
                      <div className="font-display text-sm sm:text-base font-bold text-[#FAF6EE]">
                        Siswi Perempuan
                      </div>
                      <p className="text-xs text-[#94A3B8]">
                        Kemeja putih, pita kerah navy, rok lipit & kuncir tinggi
                      </p>
                    </div>
                  </div>
                  {selectedGender === 'girl' && (
                    <span className="w-6 h-6 rounded-full bg-[#D4A853] text-[#0B101B] flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </span>
                  )}
                </div>
              </button>
            </div>

            {/* Player Name Input */}
            <div>
              <label
                htmlFor="player-name-input"
                className="block text-xs font-semibold uppercase tracking-wider text-[#D4A853] mb-1.5"
              >
                Nama Penjelajah
              </label>
              <div className="flex items-center gap-2 rounded-lg bg-[#0B101B] border border-white/15 px-3 py-2.5 focus-within:border-[#D4A853]">
                <User className="w-4 h-4 text-[#94A3B8] shrink-0" />
                <input
                  id="player-name-input"
                  type="text"
                  maxLength={24}
                  value={customName}
                  onChange={(e) => {
                    setCustomName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmit();
                  }}
                  placeholder="Ketik namamu..."
                  className="w-full bg-transparent text-sm text-[#FAF6EE] outline-none"
                />
              </div>
              {nameError && (
                <p className="mt-1.5 text-xs text-rose-400" role="alert">
                  {nameError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 rounded-lg border border-white/15 text-sm font-medium text-[#CBD5E1] hover:bg-white/5 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="confirm-character-btn"
                onClick={handleSubmit}
                className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E4B865] text-[#0B101B] font-bold text-sm shadow-lg transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{mode === 'edit' ? 'Simpan Perubahan' : 'Masuk Kelas & Mulai'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
