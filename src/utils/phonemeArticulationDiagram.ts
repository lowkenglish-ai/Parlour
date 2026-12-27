import type { PhonemeEntry } from '../types/language';

export type JawOpenLevel = 'closed' | 'narrow' | 'medium' | 'wide';
export type LipShape = 'neutral' | 'spread' | 'rounded' | 'tight-round' | 'closed' | 'labiodental';
export type AirflowType = 'vowel' | 'plosive' | 'fricative' | 'affricate' | 'nasal' | 'approximant';

export interface ArticulationPoint {
  x: number;
  y: number;
}

export interface ArticulationSpec {
  /** SVG cubic-bezier path for the main (or final, for diphthongs) tongue silhouette */
  tonguePath: string;
  /** Optional starting tongue path for diphthongs so the learner sees the glide */
  glideStartPath?: string;
  /** Optional curved arrow showing tongue movement in diphthongs or retroflexes */
  glideArrow?: {
    from: ArticulationPoint;
    control: ArticulationPoint;
    to: ArticulationPoint;
  };
  /** Highlighted focus spot (point of contact or highest tongue arch) */
  focusPoint: ArticulationPoint;
  jawOpen: JawOpenLevel;
  lipShape: LipShape;
  airflow: AirflowType;
  velumLowered?: boolean;
  /** Compact Spanish visual summary labels shown beside the diagram */
  tongueLabel: string;
  lipsLabel: string;
  airflowLabel: string;
}

/**
 * Reusable anatomical tongue contour builders inside viewBox 0 0 240 156:
 * - Upper teeth end around x=58, y=76
 * - Alveolar ridge around x=72, y=60
 * - Hard palate arch around x=112, y=46
 * - Soft palate / velum around x=144, y=52 -> uvula (158, 66)
 * - Mouth floor around y=132, throat root around x=164, y=138
 */
const TONGUE_PATHS = {
  // Vowels
  highFrontTense:
    'M 68 128 C 66 106, 70 76, 86 66 C 102 58, 126 68, 146 92 C 156 106, 160 122, 160 138 L 76 138 Z',
  highFrontRelaxed:
    'M 68 128 C 68 108, 74 84, 92 75 C 108 68, 130 76, 148 96 C 156 108, 160 124, 160 138 L 76 138 Z',
  midFront:
    'M 68 128 C 68 112, 74 92, 92 85 C 110 78, 132 86, 148 102 C 156 112, 160 125, 160 138 L 76 138 Z',
  lowFrontOpen:
    'M 65 130 C 64 118, 68 104, 86 100 C 108 96, 132 102, 150 112 C 157 118, 160 128, 160 138 L 76 138 Z',
  midCentral:
    'M 70 128 C 72 112, 82 96, 108 92 C 128 89, 144 96, 154 110 C 158 118, 160 128, 160 138 L 76 138 Z',
  midCentralRelaxed:
    'M 70 128 C 72 110, 84 92, 110 88 C 130 85, 144 94, 154 108 C 158 118, 160 128, 160 138 L 76 138 Z',
  lowBackOpen:
    'M 74 130 C 78 120, 92 110, 118 104 C 138 99, 152 100, 158 114 C 160 122, 160 130, 160 138 L 76 138 Z',
  lowBackRounded:
    'M 74 130 C 78 118, 94 106, 120 98 C 140 92, 154 96, 158 112 C 160 120, 160 130, 160 138 L 76 138 Z',
  midBackRounded:
    'M 74 128 C 80 114, 96 98, 122 86 C 140 78, 154 86, 158 106 C 160 118, 160 128, 160 138 L 76 138 Z',
  highBackRelaxed:
    'M 74 128 C 80 114, 96 94, 124 78 C 140 70, 154 80, 158 102 C 160 116, 160 128, 160 138 L 76 138 Z',
  highBackTense:
    'M 76 128 C 82 112, 98 88, 126 70 C 142 62, 154 74, 158 98 C 160 114, 160 128, 160 138 L 76 138 Z',
  centralRetroflex:
    'M 72 128 C 76 110, 88 94, 96 80 C 102 70, 90 72, 98 68 C 114 62, 138 76, 152 98 C 158 110, 160 124, 160 138 L 76 138 Z',

  // Consonants
  neutralRest:
    'M 70 128 C 72 112, 84 96, 108 92 C 128 89, 144 96, 154 110 C 158 118, 160 128, 160 138 L 76 138 Z',
  alveolarStop:
    'M 68 128 C 68 102, 66 74, 73 61 C 80 58, 94 74, 114 82 C 134 88, 148 98, 158 114 L 160 138 L 76 138 Z',
  alveolarFricative:
    'M 68 128 C 68 104, 68 78, 75 67 C 82 65, 96 76, 116 83 C 136 89, 148 98, 158 114 L 160 138 L 76 138 Z',
  dentalInterdental:
    'M 68 128 C 62 110, 48 86, 51 80 C 56 76, 76 80, 102 84 C 128 88, 146 98, 158 114 L 160 138 L 76 138 Z',
  postalveolarFricative:
    'M 70 128 C 70 104, 76 76, 89 63 C 102 58, 120 68, 138 84 C 150 96, 158 112, 160 138 L 76 138 Z',
  postalveolarAffricate:
    'M 70 128 C 70 102, 74 72, 86 57 C 98 54, 118 66, 138 84 C 150 96, 158 112, 160 138 L 76 138 Z',
  velarStop:
    'M 74 128 C 80 112, 98 92, 124 68 C 136 55, 146 53, 154 72 C 158 92, 160 114, 160 138 L 76 138 Z',
  lateralAlveolar:
    'M 68 128 C 68 102, 66 74, 73 61 C 80 62, 92 84, 114 90 C 134 94, 148 92, 158 108 L 160 138 L 76 138 Z',
  retroflexApproximant:
    'M 72 128 C 78 112, 90 96, 98 78 C 104 66, 90 66, 96 62 C 110 56, 134 72, 150 96 C 158 110, 160 124, 160 138 L 76 138 Z',
  palatalApproximant:
    'M 70 128 C 70 104, 78 76, 102 58 C 118 50, 136 66, 150 92 C 157 106, 160 122, 160 138 L 76 138 Z',
};

export const PHONEME_ARTICULATION_MAP: Record<string, ArticulationSpec> = {
  // =========================================================================
  // VOCALES (12)
  // =========================================================================
  'v-i-long': {
    tonguePath: TONGUE_PATHS.highFrontTense,
    focusPoint: { x: 92, y: 64 },
    jawOpen: 'narrow',
    lipShape: 'spread',
    airflow: 'vowel',
    tongueLabel: 'Alta al frente y tensa',
    lipsLabel: 'Sonrisa suave',
    airflowLabel: 'Vocal sonora larga',
  },
  'v-i-short': {
    tonguePath: TONGUE_PATHS.highFrontRelaxed,
    focusPoint: { x: 98, y: 74 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'vowel',
    tongueLabel: 'Alta-media relajada',
    lipsLabel: 'Labios neutros',
    airflowLabel: 'Vocal sonora breve',
  },
  'v-e': {
    tonguePath: TONGUE_PATHS.midFront,
    focusPoint: { x: 96, y: 84 },
    jawOpen: 'medium',
    lipShape: 'neutral',
    airflow: 'vowel',
    tongueLabel: 'Media al frente',
    lipsLabel: 'Apertura moderada',
    airflowLabel: 'Vocal sonora breve',
  },
  'v-ae': {
    tonguePath: TONGUE_PATHS.lowFrontOpen,
    focusPoint: { x: 88, y: 100 },
    jawOpen: 'wide',
    lipShape: 'spread',
    airflow: 'vowel',
    tongueLabel: 'Baja, plana y adelante',
    lipsLabel: 'Mandíbula bien abierta',
    airflowLabel: 'Vocal sonora abierta',
  },
  'v-wedge': {
    tonguePath: TONGUE_PATHS.midCentral,
    focusPoint: { x: 112, y: 91 },
    jawOpen: 'medium',
    lipShape: 'neutral',
    airflow: 'vowel',
    tongueLabel: 'Centro relajado',
    lipsLabel: 'Labios en reposo',
    airflowLabel: 'Golpe breve sonoro',
  },
  'v-a-long': {
    tonguePath: TONGUE_PATHS.lowBackOpen,
    focusPoint: { x: 128, y: 102 },
    jawOpen: 'wide',
    lipShape: 'neutral',
    airflow: 'vowel',
    tongueLabel: 'Baja y retraída atrás',
    lipsLabel: 'Boca muy abierta',
    airflowLabel: 'Vocal profunda larga',
  },
  'v-o-short': {
    tonguePath: TONGUE_PATHS.lowBackRounded,
    focusPoint: { x: 128, y: 97 },
    jawOpen: 'wide',
    lipShape: 'rounded',
    airflow: 'vowel',
    tongueLabel: 'Baja atrás',
    lipsLabel: 'Abierta y algo redonda',
    airflowLabel: 'Vocal sonora breve',
  },
  'v-o-long': {
    tonguePath: TONGUE_PATHS.midBackRounded,
    focusPoint: { x: 128, y: 85 },
    jawOpen: 'medium',
    lipShape: 'rounded',
    airflow: 'vowel',
    tongueLabel: 'Media-baja atrás',
    lipsLabel: 'Labios redondeados',
    airflowLabel: 'Vocal sonora larga',
  },
  'v-u-short': {
    tonguePath: TONGUE_PATHS.highBackRelaxed,
    focusPoint: { x: 130, y: 77 },
    jawOpen: 'narrow',
    lipShape: 'rounded',
    airflow: 'vowel',
    tongueLabel: 'Atrás relajada',
    lipsLabel: 'Redondeo suave',
    airflowLabel: 'Vocal sonora breve',
  },
  'v-u-long': {
    tonguePath: TONGUE_PATHS.highBackTense,
    focusPoint: { x: 132, y: 69 },
    jawOpen: 'narrow',
    lipShape: 'tight-round',
    airflow: 'vowel',
    tongueLabel: 'Alta atrás y tensa',
    lipsLabel: 'Círculo firme',
    airflowLabel: 'Vocal sonora larga',
  },
  'v-er-long': {
    tonguePath: TONGUE_PATHS.centralRetroflex,
    focusPoint: { x: 96, y: 68 },
    jawOpen: 'narrow',
    lipShape: 'rounded',
    airflow: 'approximant',
    tongueLabel: 'Centro + punta curvada',
    lipsLabel: 'Labios apenas redondos',
    airflowLabel: 'Sin tocar el paladar',
  },
  'v-schwa': {
    tonguePath: TONGUE_PATHS.midCentralRelaxed,
    focusPoint: { x: 112, y: 88 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'vowel',
    tongueLabel: 'Neutra sin tensión',
    lipsLabel: 'Completamente relajados',
    airflowLabel: 'Vocal átona mínima',
  },

  // =========================================================================
  // DIPTONGOS (8)
  // =========================================================================
  'd-ei': {
    glideStartPath: TONGUE_PATHS.midFront,
    tonguePath: TONGUE_PATHS.highFrontRelaxed,
    glideArrow: {
      from: { x: 98, y: 86 },
      control: { x: 94, y: 78 },
      to: { x: 90, y: 69 },
    },
    focusPoint: { x: 90, y: 69 },
    jawOpen: 'medium',
    lipShape: 'spread',
    airflow: 'vowel',
    tongueLabel: 'Desliza de media a alta',
    lipsLabel: 'Se estiran suave',
    airflowLabel: 'Diptongo ascendente',
  },
  'd-ai': {
    glideStartPath: TONGUE_PATHS.lowFrontOpen,
    tonguePath: TONGUE_PATHS.highFrontRelaxed,
    glideArrow: {
      from: { x: 96, y: 102 },
      control: { x: 94, y: 86 },
      to: { x: 92, y: 72 },
    },
    focusPoint: { x: 92, y: 72 },
    jawOpen: 'wide',
    lipShape: 'neutral',
    airflow: 'vowel',
    tongueLabel: 'Sube de baja a alta-frente',
    lipsLabel: 'De abierta a relajada',
    airflowLabel: 'Diptongo ascendente',
  },
  'd-oi': {
    glideStartPath: TONGUE_PATHS.midBackRounded,
    tonguePath: TONGUE_PATHS.highFrontRelaxed,
    glideArrow: {
      from: { x: 128, y: 86 },
      control: { x: 112, y: 76 },
      to: { x: 94, y: 72 },
    },
    focusPoint: { x: 94, y: 72 },
    jawOpen: 'medium',
    lipShape: 'rounded',
    airflow: 'vowel',
    tongueLabel: 'Cruza de atrás hacia arriba',
    lipsLabel: 'De redondos a estirados',
    airflowLabel: 'Diptongo ascendente',
  },
  'd-ou': {
    glideStartPath: TONGUE_PATHS.midBackRounded,
    tonguePath: TONGUE_PATHS.highBackRelaxed,
    glideArrow: {
      from: { x: 126, y: 90 },
      control: { x: 132, y: 82 },
      to: { x: 134, y: 72 },
    },
    focusPoint: { x: 134, y: 72 },
    jawOpen: 'medium',
    lipShape: 'tight-round',
    airflow: 'vowel',
    tongueLabel: 'Sube atrás hacia /ʊ/',
    lipsLabel: 'Se cierran en círculo',
    airflowLabel: 'Diptongo ascendente',
  },
  'd-au': {
    glideStartPath: TONGUE_PATHS.lowFrontOpen,
    tonguePath: TONGUE_PATHS.highBackRelaxed,
    glideArrow: {
      from: { x: 96, y: 102 },
      control: { x: 118, y: 90 },
      to: { x: 132, y: 74 },
    },
    focusPoint: { x: 132, y: 74 },
    jawOpen: 'wide',
    lipShape: 'rounded',
    airflow: 'vowel',
    tongueLabel: 'De baja central a alta atrás',
    lipsLabel: 'De abierta a redonda',
    airflowLabel: 'Diptongo ascendente',
  },
  'd-ier': {
    glideStartPath: TONGUE_PATHS.highFrontRelaxed,
    tonguePath: TONGUE_PATHS.centralRetroflex,
    glideArrow: {
      from: { x: 86, y: 76 },
      control: { x: 98, y: 74 },
      to: { x: 106, y: 69 },
    },
    focusPoint: { x: 102, y: 69 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'approximant',
    tongueLabel: 'De frente alta a curva /r/',
    lipsLabel: 'Neutros a leve redondeo',
    airflowLabel: 'Cierre con R sin tocar',
  },
  'd-eer': {
    glideStartPath: TONGUE_PATHS.midFront,
    tonguePath: TONGUE_PATHS.centralRetroflex,
    glideArrow: {
      from: { x: 88, y: 86 },
      control: { x: 100, y: 80 },
      to: { x: 106, y: 70 },
    },
    focusPoint: { x: 102, y: 70 },
    jawOpen: 'medium',
    lipShape: 'neutral',
    airflow: 'approximant',
    tongueLabel: 'De media frontal a curva /r/',
    lipsLabel: 'Apertura moderada',
    airflowLabel: 'Cierre con R sin tocar',
  },
  'd-uer': {
    glideStartPath: TONGUE_PATHS.highBackRelaxed,
    tonguePath: TONGUE_PATHS.centralRetroflex,
    glideArrow: {
      from: { x: 132, y: 78 },
      control: { x: 118, y: 74 },
      to: { x: 102, y: 69 },
    },
    focusPoint: { x: 102, y: 69 },
    jawOpen: 'narrow',
    lipShape: 'rounded',
    airflow: 'approximant',
    tongueLabel: 'De atrás /ʊ/ a curva /r/',
    lipsLabel: 'Redondeo suave',
    airflowLabel: 'Cierre con R sin tocar',
  },

  // =========================================================================
  // CONSONANTES — Oclusivas (6)
  // =========================================================================
  'c-p': {
    tonguePath: TONGUE_PATHS.neutralRest,
    focusPoint: { x: 47, y: 76 },
    jawOpen: 'closed',
    lipShape: 'closed',
    airflow: 'plosive',
    tongueLabel: 'Libre y relajada',
    lipsLabel: 'Cierre firme de labios',
    airflowLabel: 'Sorda con soplo de aire',
  },
  'c-b': {
    tonguePath: TONGUE_PATHS.neutralRest,
    focusPoint: { x: 47, y: 76 },
    jawOpen: 'closed',
    lipShape: 'closed',
    airflow: 'plosive',
    tongueLabel: 'Libre y relajada',
    lipsLabel: 'Cierre firme de labios',
    airflowLabel: 'Sonora (vibra al abrir)',
  },
  'c-t': {
    tonguePath: TONGUE_PATHS.alveolarStop,
    focusPoint: { x: 73, y: 61 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'plosive',
    tongueLabel: 'Punta en encía superior',
    lipsLabel: 'Labios relajados',
    airflowLabel: 'Sorda con soplo breve',
  },
  'c-d': {
    tonguePath: TONGUE_PATHS.alveolarStop,
    focusPoint: { x: 73, y: 61 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'plosive',
    tongueLabel: 'Punta firme en encía',
    lipsLabel: 'Labios relajados',
    airflowLabel: 'Sonora (vibra garganta)',
  },
  'c-k': {
    tonguePath: TONGUE_PATHS.velarStop,
    focusPoint: { x: 141, y: 55 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'plosive',
    tongueLabel: 'Dorso en paladar blando',
    lipsLabel: 'Labios neutros',
    airflowLabel: 'Sorda con soplo atrás',
  },
  'c-g': {
    tonguePath: TONGUE_PATHS.velarStop,
    focusPoint: { x: 141, y: 55 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'plosive',
    tongueLabel: 'Dorso en paladar blando',
    lipsLabel: 'Labios neutros',
    airflowLabel: 'Sonora (vibra garganta)',
  },

  // =========================================================================
  // CONSONANTES — Fricativas (9)
  // =========================================================================
  'c-f': {
    tonguePath: TONGUE_PATHS.neutralRest,
    focusPoint: { x: 54, y: 78 },
    jawOpen: 'narrow',
    lipShape: 'labiodental',
    airflow: 'fricative',
    tongueLabel: 'En reposo abajo',
    lipsLabel: 'Dientes sobre labio inf.',
    airflowLabel: 'Aire continuo sin voz',
  },
  'c-v': {
    tonguePath: TONGUE_PATHS.neutralRest,
    focusPoint: { x: 54, y: 78 },
    jawOpen: 'narrow',
    lipShape: 'labiodental',
    airflow: 'fricative',
    tongueLabel: 'En reposo abajo',
    lipsLabel: 'Dientes sobre labio inf.',
    airflowLabel: 'Aire continuo vibrante',
  },
  'c-theta': {
    tonguePath: TONGUE_PATHS.dentalInterdental,
    focusPoint: { x: 52, y: 80 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'fricative',
    tongueLabel: 'Punta entre los dientes',
    lipsLabel: 'Labios relajados',
    airflowLabel: 'Soplo continuo sin voz',
  },
  'c-eth': {
    tonguePath: TONGUE_PATHS.dentalInterdental,
    focusPoint: { x: 52, y: 80 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'fricative',
    tongueLabel: 'Punta entre los dientes',
    lipsLabel: 'Labios relajados',
    airflowLabel: 'Aire suave con vibración',
  },
  'c-s': {
    tonguePath: TONGUE_PATHS.alveolarFricative,
    focusPoint: { x: 75, y: 65 },
    jawOpen: 'narrow',
    lipShape: 'spread',
    airflow: 'fricative',
    tongueLabel: 'Punta cerca de la encía',
    lipsLabel: 'Comisuras algo estiradas',
    airflowLabel: 'Hilo fino de aire sordo',
  },
  'c-z': {
    tonguePath: TONGUE_PATHS.alveolarFricative,
    focusPoint: { x: 75, y: 65 },
    jawOpen: 'narrow',
    lipShape: 'spread',
    airflow: 'fricative',
    tongueLabel: 'Punta cerca de la encía',
    lipsLabel: 'Comisuras algo estiradas',
    airflowLabel: 'Zumbido continuo sonoro',
  },
  'c-sh': {
    tonguePath: TONGUE_PATHS.postalveolarFricative,
    focusPoint: { x: 89, y: 61 },
    jawOpen: 'narrow',
    lipShape: 'rounded',
    airflow: 'fricative',
    tongueLabel: 'Dorso tras la encía',
    lipsLabel: 'Redondeados hacia fuera',
    airflowLabel: 'Aire ancho sin vibración',
  },
  'c-zh': {
    tonguePath: TONGUE_PATHS.postalveolarFricative,
    focusPoint: { x: 89, y: 61 },
    jawOpen: 'narrow',
    lipShape: 'rounded',
    airflow: 'fricative',
    tongueLabel: 'Dorso tras la encía',
    lipsLabel: 'Redondeados hacia fuera',
    airflowLabel: 'Aire ancho con vibración',
  },
  'c-h': {
    tonguePath: TONGUE_PATHS.midCentralRelaxed,
    focusPoint: { x: 165, y: 112 },
    jawOpen: 'medium',
    lipShape: 'neutral',
    airflow: 'fricative',
    tongueLabel: 'Baja y sin obstruir',
    lipsLabel: 'Forma de la vocal sig.',
    airflowLabel: 'Exhalación suave glotal',
  },

  // =========================================================================
  // CONSONANTES — Africadas (2)
  // =========================================================================
  'c-ch': {
    tonguePath: TONGUE_PATHS.postalveolarAffricate,
    focusPoint: { x: 86, y: 57 },
    jawOpen: 'narrow',
    lipShape: 'rounded',
    airflow: 'affricate',
    tongueLabel: 'Toca tras encía y suelta',
    lipsLabel: 'Ligeramente redondeados',
    airflowLabel: 'Golpe + fricción sorda',
  },
  'c-dj': {
    tonguePath: TONGUE_PATHS.postalveolarAffricate,
    focusPoint: { x: 86, y: 57 },
    jawOpen: 'narrow',
    lipShape: 'rounded',
    airflow: 'affricate',
    tongueLabel: 'Toca tras encía y suelta',
    lipsLabel: 'Ligeramente redondeados',
    airflowLabel: 'Golpe + fricción sonora',
  },

  // =========================================================================
  // CONSONANTES — Nasales (3)
  // =========================================================================
  'c-m': {
    tonguePath: TONGUE_PATHS.neutralRest,
    focusPoint: { x: 47, y: 76 },
    jawOpen: 'closed',
    lipShape: 'closed',
    airflow: 'nasal',
    velumLowered: true,
    tongueLabel: 'Relajada en reposo',
    lipsLabel: 'Labios cerrados suaves',
    airflowLabel: 'Aire vibra por la nariz',
  },
  'c-n': {
    tonguePath: TONGUE_PATHS.alveolarStop,
    focusPoint: { x: 73, y: 61 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'nasal',
    velumLowered: true,
    tongueLabel: 'Punta apoya en encía',
    lipsLabel: 'Labios relajados',
    airflowLabel: 'Aire vibra por la nariz',
  },
  'c-ng': {
    tonguePath: TONGUE_PATHS.velarStop,
    focusPoint: { x: 141, y: 55 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'nasal',
    velumLowered: true,
    tongueLabel: 'Dorso atrás (punta abajo)',
    lipsLabel: 'Labios neutros',
    airflowLabel: 'Nasal trasera sin «g»',
  },

  // =========================================================================
  // CONSONANTES — Líquidas y aproximantes (4)
  // =========================================================================
  'c-l': {
    tonguePath: TONGUE_PATHS.lateralAlveolar,
    focusPoint: { x: 73, y: 61 },
    jawOpen: 'narrow',
    lipShape: 'neutral',
    airflow: 'approximant',
    tongueLabel: 'Punta en encía (lados libres)',
    lipsLabel: 'Labios neutros',
    airflowLabel: 'Aire sale por los costados',
  },
  'c-r': {
    tonguePath: TONGUE_PATHS.retroflexApproximant,
    focusPoint: { x: 96, y: 62 },
    jawOpen: 'narrow',
    lipShape: 'rounded',
    airflow: 'approximant',
    tongueLabel: 'Punta curvada sin tocar',
    lipsLabel: 'Redondeo leve',
    airflowLabel: 'Sin vibración ni toque',
  },
  'c-w': {
    tonguePath: TONGUE_PATHS.highBackTense,
    focusPoint: { x: 46, y: 74 },
    jawOpen: 'narrow',
    lipShape: 'tight-round',
    airflow: 'approximant',
    tongueLabel: 'Parte trasera alta',
    lipsLabel: 'Círculo pequeño móvil',
    airflowLabel: 'Deslizamiento sonoro',
  },
  'c-j': {
    tonguePath: TONGUE_PATHS.palatalApproximant,
    focusPoint: { x: 106, y: 55 },
    jawOpen: 'narrow',
    lipShape: 'spread',
    airflow: 'approximant',
    tongueLabel: 'Centro cerca del paladar',
    lipsLabel: 'Ligeramente estirados',
    airflowLabel: 'Paso suave sin fricción',
  },
};

/**
 * Resolves the sagittal mouth/tongue articulation spec for any phoneme entry.
 */
export function getArticulationSpec(phoneme: Pick<PhonemeEntry, 'id'>): ArticulationSpec {
  return PHONEME_ARTICULATION_MAP[phoneme.id] ?? PHONEME_ARTICULATION_MAP['v-schwa'];
}
