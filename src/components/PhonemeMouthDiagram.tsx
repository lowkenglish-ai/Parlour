import React, { useId } from 'react';
import type { PhonemeEntry } from '../types/language';
import { getArticulationSpec, type JawOpenLevel } from '../utils/phonemeArticulationDiagram';

interface PhonemeMouthDiagramProps {
  phoneme: PhonemeEntry;
}

const JAW_OFFSET_MAP: Record<JawOpenLevel, number> = {
  closed: 0,
  narrow: 5,
  medium: 11,
  wide: 18,
};

export const PhonemeMouthDiagram: React.FC<PhonemeMouthDiagramProps> = ({ phoneme }) => {
  const uid = useId().replace(/:/g, '');
  const spec = getArticulationSpec(phoneme);
  const isVoiced = phoneme.voicing === 'Sonora';
  const jawOffset = JAW_OFFSET_MAP[spec.jawOpen];

  // Upper lip geometry adapts for rounded vs neutral/spread vs closed
  const upperLipProtrude =
    spec.lipShape === 'tight-round' ? -6 : spec.lipShape === 'rounded' ? -4 : 0;
  const upperLipY = spec.lipShape === 'closed' ? 74 : 65;

  // Lower lip geometry adapts for closed, labiodental (tucked under upper teeth), rounded, or open jaw
  const lowerLipX =
    spec.lipShape === 'labiodental'
      ? 55
      : spec.lipShape === 'tight-round'
        ? 41
        : spec.lipShape === 'rounded'
          ? 43
          : 46;
  const lowerLipY =
    spec.lipShape === 'closed'
      ? 79
      : spec.lipShape === 'labiodental'
        ? 79
        : 84 + jawOffset;

  const lowerToothY = 82 + jawOffset;
  const chinY = 104 + Math.round(jawOffset * 0.85);

  // Soft palate / velum lowers slightly for nasal consonants (/m, n, ŋ/)
  const velumPath = spec.velumLowered
    ? 'M 122 44 C 138 44, 148 52, 152 67 C 154 73, 159 71, 160 64 C 161 52, 152 40, 134 38'
    : 'M 122 44 C 140 44, 155 48, 166 57 C 170 61, 174 56, 173 48 C 171 39, 156 36, 134 38';

  const arrowMarkerId = `arrow-${uid}`;
  const glideMarkerId = `glide-${uid}`;

  return (
    <figure
      aria-label={`Guía visual de boca y lengua para /${phoneme.symbol}/`}
      className="mt-2.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] p-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {/* Sagittal Vocal Tract SVG */}
        <div
          className="w-full max-w-[232px] sm:w-[204px] mx-auto sm:mx-0 shrink-0 rounded-lg px-1.5 py-1"
          style={{ backgroundColor: 'var(--diagram-surface)' }}
        >
          <svg
            viewBox="0 0 240 156"
            className="w-full h-auto block select-none"
            role="img"
            aria-label={`Perfil de boca y lengua para el sonido /${phoneme.symbol}/: ${spec.tongueLabel}`}
          >
            <defs>
              <marker
                id={arrowMarkerId}
                viewBox="0 0 8 8"
                refX="6"
                refY="4"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 1 1 L 7 4 L 1 7 z" fill="var(--diagram-accent)" />
              </marker>
              <marker
                id={glideMarkerId}
                viewBox="0 0 8 8"
                refX="6"
                refY="4"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto"
              >
                <path d="M 1 1.2 L 7 4 L 1 6.8 z" fill="var(--diagram-accent)" />
              </marker>
            </defs>

            {/* Subtle background oral/pharyngeal cavity */}
            <path
              d={`M 54 64 C 72 52, 102 42, 134 42 C 160 42, 178 52, 180 78 L 180 144 L 74 144 L 64 128 L 54 ${lowerToothY + 12} Z`}
              fill="var(--diagram-cavity)"
            />

            {/* Nasal cavity chamber */}
            <path
              d="M 42 46 C 58 24, 106 16, 152 24 C 170 28, 179 38, 180 54 C 172 44, 152 38, 130 38 C 98 38, 70 46, 52 54 Z"
              fill={spec.velumLowered ? 'var(--diagram-nasal-active)' : 'var(--diagram-nasal)'}
              stroke={
                spec.velumLowered
                  ? 'var(--diagram-nasal-stroke-active)'
                  : 'var(--diagram-nasal-stroke)'
              }
              strokeWidth="1.2"
            />

            {/* Face silhouette: nose + upper lip */}
            <path
              d={`M 36 12 C 34 24, 29 36, 23 45 C 20 49, 25 54, 38 54 C 41 58, ${44 + upperLipProtrude} 61, ${44 + upperLipProtrude} ${upperLipY} C ${44 + upperLipProtrude} ${upperLipY + 6}, 51 ${upperLipY + 6}, 56 64`}
              fill="none"
              stroke="var(--diagram-stroke)"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Roof of mouth: alveolar ridge + hard palate */}
            <path
              d="M 60 66 C 67 63, 73 56, 84 51 C 98 45, 112 43, 124 44"
              fill="none"
              stroke="var(--diagram-stroke)"
              strokeWidth="1.75"
              strokeLinecap="round"
            />

            {/* Soft palate / velum */}
            <path
              d={velumPath}
              fill="var(--diagram-velum)"
              stroke="var(--diagram-stroke)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Back pharyngeal wall */}
            <path
              d="M 181 32 C 183 62, 183 102, 182 146"
              fill="none"
              stroke="var(--diagram-stroke)"
              strokeWidth="1.75"
              strokeLinecap="round"
            />

            {/* Upper front tooth */}
            <path
              d="M 55 63 L 61 63 L 60 76 C 60 78, 55 78, 55 76 Z"
              fill="var(--diagram-tooth)"
              stroke="var(--diagram-tooth-stroke)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />

            {/* Lower lip + chin + front neck */}
            <path
              d={`M 58 ${lowerLipY + 4} C 52 ${lowerLipY + 2}, ${lowerLipX} ${lowerLipY - 3}, ${lowerLipX} ${lowerLipY + 3} C ${lowerLipX} ${lowerLipY + 10}, 44 ${chinY - 6}, 47 ${chinY} C 50 ${chinY + 8}, 60 ${chinY + 14}, 68 146`}
              fill="none"
              stroke="var(--diagram-stroke)"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Lower front tooth */}
            {spec.lipShape !== 'closed' && (
              <path
                d={`M 55 ${lowerToothY + 12} L 61 ${lowerToothY + 12} L 60 ${lowerToothY + 2} C 60 ${lowerToothY}, 55 ${lowerToothY}, 55 ${lowerToothY + 2} Z`}
                fill="var(--diagram-tooth)"
                stroke="var(--diagram-tooth-stroke)"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
            )}

            {/* Active tongue silhouette */}
            <path
              d={spec.tonguePath}
              fill="var(--diagram-tongue)"
              fillOpacity="0.92"
              stroke="var(--diagram-tongue-stroke)"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />

            {/* Diphthong starting tongue ridge overlay (dashed reference) */}
            {spec.glideStartPath && (
              <path
                d={spec.glideStartPath}
                fill="none"
                stroke="var(--diagram-glide-start)"
                strokeOpacity="0.65"
                strokeWidth="1.35"
                strokeDasharray="3.5 2.5"
                strokeLinejoin="round"
              />
            )}

            {/* Diphthong glide trajectory arrow */}
            {spec.glideArrow && (
              <path
                d={`M ${spec.glideArrow.from.x} ${spec.glideArrow.from.y} Q ${spec.glideArrow.control.x} ${spec.glideArrow.control.y} ${spec.glideArrow.to.x} ${spec.glideArrow.to.y}`}
                fill="none"
                stroke="var(--diagram-accent)"
                strokeWidth="2"
                strokeLinecap="round"
                markerEnd={`url(#${glideMarkerId})`}
              />
            )}

            {/* Airflow path: Nasal vs Oral */}
            {spec.airflow === 'nasal' ? (
              <path
                d="M 166 86 C 170 60, 166 38, 136 31 C 102 25, 68 31, 30 47"
                fill="none"
                stroke="var(--diagram-accent)"
                strokeWidth="1.7"
                strokeDasharray="3.5 2.5"
                strokeLinecap="round"
                markerEnd={`url(#${arrowMarkerId})`}
              />
            ) : spec.airflow === 'fricative' || spec.airflow === 'affricate' ? (
              <path
                d={`M 42 ${upperLipY + 11} C 35 ${upperLipY + 8}, 29 ${upperLipY + 14}, 22 ${upperLipY + 11} C 18 ${upperLipY + 9}, 14 ${upperLipY + 12}, 10 ${upperLipY + 11}`}
                fill="none"
                stroke="var(--diagram-accent)"
                strokeWidth="1.6"
                strokeLinecap="round"
                markerEnd={`url(#${arrowMarkerId})`}
              />
            ) : spec.airflow === 'plosive' ? (
              <g stroke="var(--diagram-accent)" strokeWidth="1.6" strokeLinecap="round">
                <line
                  x1="38"
                  y1={upperLipY + 7}
                  x2="16"
                  y2={upperLipY + 7}
                  markerEnd={`url(#${arrowMarkerId})`}
                />
                {!isVoiced && (
                  <>
                    <line x1="30" y1={upperLipY + 1} x2="22" y2={upperLipY - 3} />
                    <line x1="30" y1={upperLipY + 13} x2="22" y2={upperLipY + 17} />
                  </>
                )}
              </g>
            ) : (
              <line
                x1="38"
                y1={upperLipY + 11}
                x2="16"
                y2={upperLipY + 11}
                stroke="var(--diagram-accent)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeOpacity="0.85"
                markerEnd={`url(#${arrowMarkerId})`}
              />
            )}

            {/* Highlighted articulation focus spot */}
            <circle
              cx={spec.focusPoint.x}
              cy={spec.focusPoint.y}
              r="7"
              fill="var(--diagram-focus-halo)"
              fillOpacity="0.55"
            />
            <circle
              cx={spec.focusPoint.x}
              cy={spec.focusPoint.y}
              r="3.2"
              fill="var(--diagram-accent)"
              stroke="var(--diagram-focus-ring)"
              strokeWidth="1.2"
            />

            {/* Vocal cord / Larynx indicator (bottom right) */}
            <g transform="translate(170, 134)">
              {isVoiced ? (
                <>
                  <circle
                    cx="0"
                    cy="0"
                    r="8"
                    fill="var(--diagram-voiced-bg)"
                    stroke="var(--diagram-accent)"
                    strokeWidth="1.2"
                  />
                  <path
                    d="M -5 0 Q -2.5 -4, 0 0 T 5 0"
                    fill="none"
                    stroke="var(--diagram-accent)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <>
                  <circle
                    cx="0"
                    cy="0"
                    r="8"
                    fill="var(--diagram-unvoiced-bg)"
                    stroke="var(--diagram-unvoiced-stroke)"
                    strokeWidth="1.2"
                  />
                  <line
                    x1="-4"
                    y1="0"
                    x2="4"
                    y2="0"
                    stroke="var(--diagram-unvoiced-stroke)"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </>
              )}
            </g>

            {/* Clean anatomical micro-labels */}
            <text
              x="108"
              y={spec.velumLowered ? '14' : '33'}
              textAnchor="middle"
              fontSize="8"
              fontWeight="600"
              fill={spec.velumLowered ? 'var(--diagram-accent)' : 'var(--diagram-label-muted)'}
            >
              {spec.velumLowered ? 'Aire nasal' : 'Paladar'}
            </text>
            <text
              x="114"
              y="129"
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="600"
              fill="var(--diagram-tongue-label)"
            >
              Lengua
            </text>
            <text
              x="208"
              y="137"
              textAnchor="middle"
              fontSize="8"
              fontWeight="600"
              fill={isVoiced ? 'var(--diagram-accent)' : 'var(--diagram-label-muted)'}
            >
              {isVoiced ? 'Vibra' : 'Sin voz'}
            </text>
          </svg>
        </div>

        {/* Clean, Borderless Editorial Legend */}
        <figcaption className="min-w-0 flex-1 divide-y divide-[#E9E6DD]">
          <div className="pb-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B675E]">
              Lengua
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[#181816] leading-snug">
              {spec.tongueLabel}
            </p>
          </div>

          <div className="py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B675E]">
              Labios y boca
            </p>
            <p className="mt-0.5 text-xs text-[#3B3934] leading-snug">{spec.lipsLabel}</p>
          </div>

          <div className="pt-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B675E]">
              Aire y voz
            </p>
            <p
              className={`mt-0.5 text-xs font-medium leading-snug ${
                isVoiced ? 'text-[#0E4B2B]' : 'text-[#9A4319]'
              }`}
            >
              {spec.airflowLabel}
            </p>
            {spec.glideStartPath && (
              <p className="mt-1 text-[11px] text-[#6B675E] leading-snug">
                Flecha: del inicio (punteado) al final.
              </p>
            )}
          </div>
        </figcaption>
      </div>
    </figure>
  );
};
