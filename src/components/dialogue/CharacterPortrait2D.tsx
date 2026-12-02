import { useEffect, useState } from 'react';
import { CHARACTERS } from '../../data/characters';
import type {
  CharacterId,
  CustomNpcPortraitProfile,
  ExpressionType,
  MouthFrame,
  PlayerAvatarGender,
} from '../../types/game';

interface CharacterPortrait2DProps {
  characterId: CharacterId;
  side: 'left' | 'right';
  isSpeaking: boolean;
  expression: ExpressionType;
  mouthFrame: MouthFrame;
  playerGender?: PlayerAvatarGender;
  customProfile?: CustomNpcPortraitProfile;
}

export function CharacterPortrait2D({
  characterId,
  side,
  isSpeaking,
  expression,
  mouthFrame,
  playerGender = 'boy',
  customProfile,
}: CharacterPortrait2DProps) {
  const baseDef = CHARACTERS[characterId] ?? CHARACTERS.player;
  const charDef =
    characterId === 'player'
      ? {
          ...baseDef,
          primaryColor: '#F4F5F8',
          accentColor: '#243456',
          turbanColor: '#241D1A',
          skinTone: '#E3B18D',
          isFemale: playerGender === 'girl',
        }
      : customProfile
        ? {
            ...baseDef,
            ...customProfile,
          }
        : baseDef;
  const [isBlinking, setIsBlinking] = useState(false);

  // Subtle natural eye blink every ~3.5s
  useEffect(() => {
    let blinkTimeout: number | null = null;
    const interval = window.setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = window.setTimeout(() => setIsBlinking(false), 135);
    }, 3400 + (side === 'left' ? 0 : 700));

    return () => {
      window.clearInterval(interval);
      if (blinkTimeout !== null) window.clearTimeout(blinkTimeout);
    };
  }, [side]);

  // Eye brow angles by expression
  const leftBrowRotate =
    expression === 'angry'
      ? 14
      : expression === 'sad'
        ? -14
        : expression === 'surprised'
          ? -8
          : 0;
  const rightBrowRotate = -leftBrowRotate;
  const browYOffset = expression === 'surprised' ? -4 : expression === 'angry' ? 2 : 0;

  // Mouth SVG shapes centered at (110, 127) inside fixed face coordinates
  const renderMouth = () => {
    if (mouthFrame === 'talk2') {
      return (
        <g>
          <ellipse cx="110" cy="127" rx="9" ry="7.2" fill="#4A1D1F" />
          <path d="M103 123 Q110 124.5 117 123" stroke="#F5EFE6" strokeWidth="2.2" fill="none" />
          <ellipse cx="110" cy="131" rx="5.5" ry="2.5" fill="#C96A6E" />
        </g>
      );
    }
    if (mouthFrame === 'talk1') {
      return (
        <g>
          <ellipse cx="110" cy="127" rx="7.5" ry="4" fill="#4A1D1F" />
          <path d="M104 125.2 Q110 126.2 116 125.2" stroke="#F5EFE6" strokeWidth="1.6" fill="none" />
        </g>
      );
    }

    // Idle mouth depends on expression
    if (expression === 'happy') {
      return (
        <path
          d="M101 125 Q110 132 119 125"
          stroke="#5C2B29"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        />
      );
    }
    if (expression === 'sad') {
      return (
        <path
          d="M102 129 Q110 124 118 129"
          stroke="#5C2B29"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
      );
    }
    if (expression === 'surprised') {
      return <ellipse cx="110" cy="127" rx="4.5" ry="5" fill="#4A1D1F" />;
    }
    if (expression === 'angry') {
      return (
        <path
          d="M102 128 L118 126"
          stroke="#5C2B29"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      );
    }
    return (
      <path
        d="M103 126.5 Q110 128.5 117 126.5"
        stroke="#5C2B29"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    );
  };

  return (
    <div
      data-testid={`portrait-${side}`}
      data-speaker-active={isSpeaking ? 'true' : 'false'}
      data-mouth-frame={mouthFrame}
      data-expression={expression}
      className={`relative flex flex-col items-center transition-all duration-200 ease-out will-change-transform ${
        isSpeaking
          ? 'opacity-100 scale-[1.04] z-20 brightness-105'
          : 'opacity-65 scale-[0.95] z-10 brightness-90'
      }`}
    >
      <svg
        viewBox="0 0 220 280"
        className="w-40 h-52 sm:w-52 sm:h-64 md:w-64 md:h-80 drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]"
        aria-label={`Ilustrasi karakter ${charDef.name}`}
      >
        <defs>
          <linearGradient id={`robe_${characterId}_${side}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={charDef.primaryColor} />
            <stop offset="100%" stopColor="#0D131F" />
          </linearGradient>
          <linearGradient id={`turban_${characterId}_${side}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={charDef.turbanColor} />
            <stop offset="100%" stopColor="#C8BCA4" />
          </linearGradient>
        </defs>

        {/* Valid SVG horizontal mirror for right-side speaker */}
        <g transform={side === 'right' ? 'translate(220, 0) scale(-1, 1)' : undefined}>
          {/* Shoulders & Abbasid Outer Cloak */}
          <path
            d="M35 278 C38 205, 62 178, 110 178 C158 178, 182 205, 185 278 Z"
            fill={`url(#robe_${characterId}_${side})`}
            stroke={charDef.accentColor}
            strokeWidth="2.2"
          />
          {/* Inner Tunic Collar & Gold Embroidery */}
          <path
            d="M84 180 L110 232 L136 180 Z"
            fill="#1E293B"
            stroke={charDef.accentColor}
            strokeWidth="2"
          />
          <path
            d="M110 232 L110 278"
            stroke={charDef.accentColor}
            strokeWidth="3"
            strokeDasharray="6 4"
          />

          {/* Role-specific scholarly / historical prop silhouette */}
          {characterId === 'al_farghani' && (
            <g transform="translate(152, 210)">
              <circle cx="16" cy="18" r="15" fill="none" stroke="#FBBF24" strokeWidth="2.5" />
              <circle cx="16" cy="18" r="9" fill="none" stroke="#FBBF24" strokeWidth="1.5" />
              <line x1="16" y1="2" x2="16" y2="34" stroke="#FBBF24" strokeWidth="1.5" />
            </g>
          )}
          {(characterId === 'al_khawarizmi' ||
            characterId === 'ibnu_sina' ||
            characterId === 'al_yaqubi') && (
            <g transform="translate(38, 216) rotate(-10)">
              <rect x="0" y="0" width="28" height="36" rx="3" fill="#F5E6C8" stroke="#92400E" strokeWidth="2" />
              <line x1="6" y1="9" x2="22" y2="9" stroke="#78350F" strokeWidth="1.8" />
              <line x1="6" y1="16" x2="20" y2="16" stroke="#78350F" strokeWidth="1.8" />
              <line x1="6" y1="23" x2="18" y2="23" stroke="#78350F" strokeWidth="1.8" />
            </g>
          )}

          {/* Neck */}
          <rect x="96" y="148" width="28" height="36" rx="10" fill={charDef.skinTone} />
          <path d="M96 156 Q110 164 124 156" fill="rgba(0,0,0,0.14)" />

          {/* Hijab / Turban back folds for female NPC scholar (not student avatar) */}
          {charDef.isFemale && characterId !== 'player' && (
            <path
              d="M62 88 C55 140, 62 188, 78 205 L142 205 C158 188, 165 140, 158 88 Z"
              fill={charDef.primaryColor}
              stroke={charDef.accentColor}
              strokeWidth="2"
            />
          )}

          {/* Face Base (Static anchor so mouth never shifts) */}
          <path
            d="M72 95 C72 62, 148 62, 148 95 C148 134, 132 158, 110 158 C88 158, 72 134, 72 95 Z"
            fill={charDef.skinTone}
            stroke="rgba(60, 35, 20, 0.25)"
            strokeWidth="1.5"
          />

          {/* Subtle Cheek Warmth */}
          <ellipse cx="86" cy="116" rx="7" ry="4" fill="rgba(217, 100, 90, 0.22)" />
          <ellipse cx="134" cy="116" rx="7" ry="4" fill="rgba(217, 100, 90, 0.22)" />

          {/* Nose */}
          <path
            d="M110 98 L107 114 Q110 117 114 114"
            fill="none"
            stroke="rgba(90, 50, 30, 0.45)"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Eyes */}
          <g>
            {isBlinking ? (
              <>
                <path d="M84 102 Q91 105 98 102" stroke="#1E1B18" strokeWidth="2.6" fill="none" />
                <path d="M122 102 Q129 105 136 102" stroke="#1E1B18" strokeWidth="2.6" fill="none" />
              </>
            ) : (
              <>
                <ellipse
                  cx="91"
                  cy="101"
                  rx="6.5"
                  ry={expression === 'surprised' ? 7 : 5}
                  fill="#FAF7F2"
                />
                <circle cx="92" cy="101" r="3.4" fill="#1F1A17" />
                <circle cx="93.2" cy="99.5" r="1.2" fill="#FFFFFF" />

                <ellipse
                  cx="129"
                  cy="101"
                  rx="6.5"
                  ry={expression === 'surprised' ? 7 : 5}
                  fill="#FAF7F2"
                />
                <circle cx="128" cy="101" r="3.4" fill="#1F1A17" />
                <circle cx="129.2" cy="99.5" r="1.2" fill="#FFFFFF" />
              </>
            )}

            {/* Eyebrows */}
            <path
              d={`M82 ${92 + browYOffset} Q91 ${89 + browYOffset} 99 ${92 + browYOffset}`}
              stroke="#2C221E"
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
              transform={`rotate(${leftBrowRotate} 91 ${92 + browYOffset})`}
            />
            <path
              d={`M121 ${92 + browYOffset} Q129 ${89 + browYOffset} 138 ${92 + browYOffset}`}
              stroke="#2C221E"
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
              transform={`rotate(${rightBrowRotate} 129 ${92 + browYOffset})`}
            />
          </g>

          {/* Beard for senior male scholars */}
          {charDef.hasBeard && (
            <path
              d="M75 118 C78 148, 94 164, 110 166 C126 164, 142 148, 145 118 C139 132, 128 139, 110 139 C92 139, 81 132, 75 118 Z"
              fill={characterId === 'ibn_kathir' ? '#64748B' : '#332924'}
            />
          )}

          {/* Animated Mouth Layer (fixed coordinates 110, 127) */}
          <g data-testid={`mouth-${side}`}>{renderMouth()}</g>

          {/* Abbasid Turban / Headwear OR MTs Student Hair */}
          {characterId === 'player' ? (
            <g>
              {playerGender === 'boy' ? (
                <>
                  {/* Student tie */}
                  <polygon points="106,184 114,184 113,228 110,235 107,228" fill="#243456" />
                  {/* Dark hair cap */}
                  <path d="M66 96 C64 42, 156 42, 154 96 C144 74, 128 71, 110 71 C92 71, 76 74, 66 96 Z" fill="#241D1A" />
                </>
              ) : (
                <g data-testid="player-hijab">
                  {/* School hijab: drapes over head and shoulders, face opening cut out (even-odd) */}
                  <path
                    fillRule="evenodd"
                    d="M50 122 C44 38, 176 38, 170 122 C170 160, 178 198, 190 232 L30 232 C42 198, 50 160, 50 122 Z M70 118 A40 52 0 1 0 150 118 A40 52 0 1 0 70 118 Z"
                    fill="#F1F5F9"
                    stroke="#94A3B8"
                    strokeWidth="2"
                  />
                  {/* Soft fold lines */}
                  <path d="M58 150 C60 180, 52 205, 46 226" fill="none" stroke="#CBD5E1" strokeWidth="2" />
                  <path d="M162 150 C160 180, 168 205, 174 226" fill="none" stroke="#CBD5E1" strokeWidth="2" />
                </g>
              )}
            </g>
          ) : !charDef.isFemale ? (
            <g>
              <path
                d="M64 82 C62 42, 158 42, 156 82 C156 90, 146 93, 110 91 C74 93, 64 90, 64 82 Z"
                fill={`url(#turban_${characterId}_${side})`}
                stroke="#9A8A6E"
                strokeWidth="1.5"
              />
              <path
                d="M68 74 Q110 62 152 74"
                stroke="rgba(120, 95, 55, 0.35)"
                strokeWidth="2"
                fill="none"
              />
              <path
                d="M72 62 Q110 50 148 62"
                stroke="rgba(120, 95, 55, 0.3)"
                strokeWidth="2"
                fill="none"
              />
              {/* Gold Crest Band */}
              <rect
                x="96"
                y="65"
                width="28"
                height="7"
                rx="3"
                fill={charDef.accentColor}
              />
            </g>
          ) : (
            <g>
              <path
                d="M66 86 C68 48, 152 48, 154 86 Q110 74 66 86 Z"
                fill={charDef.turbanColor}
                stroke={charDef.accentColor}
                strokeWidth="2"
              />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
