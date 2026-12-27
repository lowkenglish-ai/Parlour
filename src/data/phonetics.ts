import type { PhonemeEntry } from '../types/language';

/**
 * Complete 44-phoneme English IPA reference chart explained in Spanish
 * for Spanish-speaking learners and English teachers:
 * - 12 monophthong vowels (Vocales)
 * - 8 diphthongs (Diptongos)
 * - 24 consonants (Consonantes)
 */
export const ENGLISH_PHONEMES: PhonemeEntry[] = [
  // =========================================================================
  // VOCALES (12 monoptongos)
  // =========================================================================
  {
    id: 'v-i-long',
    symbol: 'iː',
    category: 'vowels',
    subLabel: 'Vocal larga y tensa',
    voicing: 'Sonora',
    spanishGuide: '«i» larga y estirada',
    mouthPosition:
      'Estira ligeramente las comisuras de los labios como en una sonrisa suave, eleva la parte delantera de la lengua casi al paladar y mantén el sonido un poco más largo.',
    spanishSpeakerTip:
      'Se parece mucho a la «i» del español, pero más tensa y sostenida. Diferénciala bien de /ɪ/ para no confundir «sheep» (oveja) con «ship» (barco).',
    commonSpellings: 'ee, ea, ie, e, ey',
    examples: [
      {
        word: 'see',
        ipa: '/siː/',
        meaning: 'ver',
        tonguePosition:
          'Punta cerca de la encía superior para /s/; luego sube el frente de la lengua alto y tenso hacia el paladar duro para sostener /iː/.',
      },
      {
        word: 'sheep',
        ipa: '/ʃiːp/',
        meaning: 'oveja',
        tonguePosition:
          'Lleva el dorso de la lengua un poco atrás para «sh» (/ʃ/), deslízala alta y tensa al frente en /iː/ y relájala al cerrar los labios en /p/.',
      },
      {
        word: 'green',
        ipa: '/ɡriːn/',
        meaning: 'verde',
        tonguePosition:
          'Parte trasera arriba para /ɡ/, curva la punta atrás sin tocar en /r/, sube el frente tenso en /iː/ y apoya la punta en la encía superior en /n/.',
      },
    ],
    minimalPair: {
      wordA: 'sheep',
      ipaA: '/ʃiːp/',
      meaningA: 'oveja',
      tonguePositionA: 'Frente de la lengua bien alto y tenso hacia el paladar duro.',
      wordB: 'ship',
      ipaB: '/ʃɪp/',
      meaningB: 'barco',
      tonguePositionB: 'Lengua más baja, corta y relajada en el centro-frente.',
    },
    spokenDrill: 'see, sheep, green',
  },
  {
    id: 'v-i-short',
    symbol: 'ɪ',
    category: 'vowels',
    subLabel: 'Vocal corta y relajada',
    voicing: 'Sonora',
    spanishGuide: 'Entre «i» y «e» corta',
    mouthPosition:
      'Relaja los labios (sin sonreír) y deja la lengua un poco más baja y atrás que en /iː/. Suelta un sonido muy breve.',
    spanishSpeakerTip:
      'Uno de los sonidos más importantes para hispanohablantes: no la pronuncies como una «i» española tensa. Piensa en una «i» muy relajada que roza la «e».',
    commonSpellings: 'i, y, ui, e (átona)',
    examples: [
      {
        word: 'sit',
        ipa: '/sɪt/',
        meaning: 'sentarse',
        tonguePosition:
          'Punta próxima a la encía en /s/, baja y relaja el frente de la lengua en un golpe corto para /ɪ/ y toca la encía superior con la punta en /t/.',
      },
      {
        word: 'milk',
        ipa: '/mɪlk/',
        meaning: 'leche',
        tonguePosition:
          'Lengua relajada y baja tras /m/ para /ɪ/, luego eleva la parte posterior en la «l» oscura y toca el paladar blando atrás para /k/.',
      },
      {
        word: 'live',
        ipa: '/lɪv/',
        meaning: 'vivir',
        tonguePosition:
          'Apoya la punta en la encía superior para /l/, suéltala hacia una posición corta y relajada en /ɪ/ y déjala reposar mientras haces vibrar /v/.',
      },
    ],
    minimalPair: {
      wordA: 'live',
      ipaA: '/lɪv/',
      meaningA: 'vivir',
      tonguePositionA: 'Lengua relajada y algo más baja tras la /l/ inicial.',
      wordB: 'leave',
      ipaB: '/liːv/',
      meaningB: 'irse',
      tonguePositionB: 'Frente de la lengua alto, tenso y sostenido tras /l/.',
    },
    spokenDrill: 'sit, milk, live',
  },
  {
    id: 'v-e',
    symbol: 'e',
    category: 'vowels',
    subLabel: 'Vocal corta',
    voicing: 'Sonora',
    spanishGuide: '«e» corta y abierta',
    mouthPosition:
      'Abre la boca de forma moderada, mantén la lengua a media altura hacia adelante y pronuncia una «e» limpia y breve.',
    spanishSpeakerTip:
      'Es muy cercana a la «e» del español (también se escribe /ɛ/ en algunos diccionarios). Evita abrir demasiado la mandíbula para no mezclarla con /æ/.',
    commonSpellings: 'e, ea, ie, a',
    examples: [
      {
        word: 'bed',
        ipa: '/bed/',
        meaning: 'cama',
        tonguePosition:
          'Tras abrir los labios en /b/, deja la lengua plana a media altura al frente para /e/ y sube la punta firme a la encía superior en /d/.',
      },
      {
        word: 'pen',
        ipa: '/pen/',
        meaning: 'bolígrafo',
        tonguePosition:
          'Mantén la lengua a media altura y adelante en /e/ justo tras el soplo de /p/, y luego apoya la punta en la encía superior para la nasal /n/.',
      },
      {
        word: 'friend',
        ipa: '/frend/',
        meaning: 'amigo',
        tonguePosition:
          'Curva la punta atrás sin tocar en /r/, nivela la lengua a media altura en /e/ y lleva la punta a la encía superior para el cierre /nd/.',
      },
    ],
    minimalPair: {
      wordA: 'bed',
      ipaA: '/bed/',
      meaningA: 'cama',
      tonguePositionA: 'Lengua a media altura al frente, mandíbula moderada.',
      wordB: 'bad',
      ipaB: '/bæd/',
      meaningB: 'malo',
      tonguePositionB: 'Lengua mucho más baja y plana al abrir bien la mandíbula.',
    },
    spokenDrill: 'bed, pen, friend',
  },
  {
    id: 'v-ae',
    symbol: 'æ',
    category: 'vowels',
    subLabel: 'Vocal abierta frontal',
    voicing: 'Sonora',
    spanishGuide: 'Entre «a» y «e» abierta',
    mouthPosition:
      'Baja bastante la mandíbula como si fueras a decir «a», pero lleva la lengua hacia adelante y estira los labios ligeramente como para una «e».',
    spanishSpeakerTip:
      'Este sonido no existe en español. Si dices «a» normal, «cat» puede sonar como «cut»; si dices «e» normal, «man» sonará como «men».',
    commonSpellings: 'a (en sílaba cerrada)',
    examples: [
      {
        word: 'cat',
        ipa: '/kæt/',
        meaning: 'gato',
        tonguePosition:
          'Suelta el dorso trasero desde el paladar blando en /k/, baja y aplana la lengua hacia los dientes inferiores en /æ/ y sube la punta a la encía en /t/.',
      },
      {
        word: 'apple',
        ipa: '/ˈæp.əl/',
        meaning: 'manzana',
        tonguePosition:
          'Empieza con la lengua baja y adelantada rozando los dientes inferiores en /æ/; tras /p/, sube la punta a la encía y eleva atrás en /əl/.',
      },
      {
        word: 'map',
        ipa: '/mæp/',
        meaning: 'mapa',
        tonguePosition:
          'Al abrir los labios tras /m/, presiona suavemente la punta de la lengua detrás de los dientes inferiores con el cuerpo bajo y ancho en /æ/ antes de /p/.',
      },
    ],
    minimalPair: {
      wordA: 'man',
      ipaA: '/mæn/',
      meaningA: 'hombre',
      tonguePositionA: 'Lengua baja, plana y adelantada detrás de los dientes inferiores.',
      wordB: 'men',
      ipaB: '/men/',
      meaningB: 'hombres',
      tonguePositionB: 'Lengua a media altura y más cerrada, sin bajar tanto la mandíbula.',
    },
    spokenDrill: 'cat, apple, map',
  },
  {
    id: 'v-wedge',
    symbol: 'ʌ',
    category: 'vowels',
    subLabel: 'Vocal central corta',
    voicing: 'Sonora',
    spanishGuide: '«a» corta y relajada',
    mouthPosition:
      'Deja los labios y la lengua en posición neutra en el centro de la boca, abre apenas la mandíbula y emite un golpe breve de voz.',
    spanishSpeakerTip:
      'Es más corta y cerrada que la «a» española. Aparece muchísimo donde se escribe «u» u «o» (como en «cup», «sun» y «love»).',
    commonSpellings: 'u, o, ou, oo',
    examples: [
      {
        word: 'cup',
        ipa: '/kʌp/',
        meaning: 'taza',
        tonguePosition:
          'Parte trasera contra el paladar blando en /k/; luego deja caer la lengua relajada en el centro de la boca para un /ʌ/ breve antes de cerrar labios en /p/.',
      },
      {
        word: 'sun',
        ipa: '/sʌn/',
        meaning: 'sol',
        tonguePosition:
          'Punta cerca de la encía en /s/, relaja el centro de la lengua sin tensión en /ʌ/ y apoya la punta arriba en la encía para /n/.',
      },
      {
        word: 'love',
        ipa: '/lʌv/',
        meaning: 'amor',
        tonguePosition:
          'Punta en la encía superior para /l/, suelta la lengua al centro completamente relajada en /ʌ/ y déjala quieta al apoyar dientes sobre el labio en /v/.',
      },
    ],
    minimalPair: {
      wordA: 'cup',
      ipaA: '/kʌp/',
      meaningA: 'taza',
      tonguePositionA: 'Lengua neutra, centrada y relajada en el medio.',
      wordB: 'cap',
      ipaB: '/kæp/',
      meaningB: 'gorra',
      tonguePositionB: 'Lengua baja y empujada hacia adelante contra dientes inferiores.',
    },
    spokenDrill: 'cup, sun, love',
  },
  {
    id: 'v-a-long',
    symbol: 'ɑː',
    category: 'vowels',
    subLabel: 'Vocal abierta posterior',
    voicing: 'Sonora',
    spanishGuide: '«a» profunda y larga',
    mouthPosition:
      'Abre bien la boca sin redondear los labios y lleva la lengua baja hacia atrás, como cuando el médico te pide decir «aaa».',
    spanishSpeakerTip:
      'Suena más grave y profunda que la «a» española. En inglés estadounidense también se usa en muchas palabras con «o» corta como «hot» o «stop».',
    commonSpellings: 'a, ar, al, o (en EE. UU.)',
    examples: [
      {
        word: 'father',
        ipa: '/ˈfɑː.ðər/',
        meaning: 'padre',
        tonguePosition:
          'Tras /f/, baja y retrae la lengua hacia el fondo en /ɑː/, desliza la punta entre los dientes en /ð/ y cúrvala atrás sin tocar en /ər/.',
      },
      {
        word: 'car',
        ipa: '/kɑːr/',
        meaning: 'auto',
        tonguePosition:
          'Suelta el dorso trasero en /k/, mantén la lengua baja y retraída en /ɑː/ y luego curva la punta hacia arriba y atrás sin tocar el paladar para /r/.',
      },
      {
        word: 'calm',
        ipa: '/kɑːm/',
        meaning: 'calma',
        tonguePosition:
          'Tras soltar /k/ atrás, deja la lengua muy baja y profunda en /ɑː/ (sin levantarla para la «l», que es muda) y cierra los labios en /m/.',
      },
    ],
    minimalPair: {
      wordA: 'heart',
      ipaA: '/hɑːrt/',
      meaningA: 'corazón',
      tonguePositionA: 'Lengua baja y retraída hacia atrás antes de curvarla en /r/.',
      wordB: 'hat',
      ipaB: '/hæt/',
      meaningB: 'sombrero',
      tonguePositionB: 'Lengua baja pero proyectada hacia adelante tras /h/.',
    },
    spokenDrill: 'father, car, calm',
  },
  {
    id: 'v-o-short',
    symbol: 'ɒ',
    category: 'vowels',
    subLabel: 'Vocal corta abierta redondeada',
    voicing: 'Sonora',
    spanishGuide: '«o» muy abierta y breve',
    mouthPosition:
      'Abre la mandíbula hacia abajo (casi como para «a») y redondea ligeramente los labios en un sonido muy corto.',
    spanishSpeakerTip:
      'Es típica del inglés británico («lot», «clock», «hot»). En inglés americano suele pronunciarse más abierta y sin redondeo, como /ɑː/.',
    commonSpellings: 'o, a (tras w/qu)',
    examples: [
      {
        word: 'hot',
        ipa: '/hɒt/',
        meaning: 'caliente',
        tonguePosition:
          'Deja la lengua baja y retrasada desde la exhalación de /h/ para abrir /ɒ/, y sube rápido la punta a la encía superior para cerrar en /t/.',
      },
      {
        word: 'clock',
        ipa: '/klɒk/',
        meaning: 'reloj',
        tonguePosition:
          'Dorso atrás en /k/, toque rápido de la punta en la encía en /l/, lengua baja y posterior en /ɒ/ y cierre de nuevo con el dorso atrás en /k/.',
      },
      {
        word: 'stop',
        ipa: '/stɒp/',
        meaning: 'detener',
        tonguePosition:
          'Punta cerca y luego tocando la encía en /st/, deja caer la lengua hacia abajo y atrás en /ɒ/ y mantenla relajada al cerrar labios en /p/.',
      },
    ],
    minimalPair: {
      wordA: 'cot',
      ipaA: '/kɒt/',
      meaningA: 'catre',
      tonguePositionA: 'Lengua bien baja atrás y mandíbula más abierta en un toque breve.',
      wordB: 'caught',
      ipaB: '/kɔːt/',
      meaningB: 'atrapado',
      tonguePositionB: 'Parte trasera ligeramente más elevada y sostenida con labios más redondos.',
    },
    spokenDrill: 'hot, clock, stop',
  },
  {
    id: 'v-o-long',
    symbol: 'ɔː',
    category: 'vowels',
    subLabel: 'Vocal larga redondeada',
    voicing: 'Sonora',
    spanishGuide: '«o» larga y profunda',
    mouthPosition:
      'Redondea los labios hacia adelante, baja un poco la mandíbula y lleva la lengua atrás sosteniendo el sonido.',
    spanishSpeakerTip:
      'Evita pronunciar la «l» en palabras como «walk» (/wɔːk/) o «talk» (/tɔːk/): la «l» es silenciosa y solo alarga la vocal.',
    commonSpellings: 'aw, au, al, or, oor, ough',
    examples: [
      {
        word: 'law',
        ipa: '/lɔː/',
        meaning: 'ley',
        tonguePosition:
          'Apoya la punta en la encía superior para /l/ y luego retrae el cuerpo de la lengua hacia atrás y abajo-medio sosteniendo /ɔː/.',
      },
      {
        word: 'call',
        ipa: '/kɔːl/',
        meaning: 'llamar',
        tonguePosition:
          'Suelta el dorso desde el paladar blando en /k/, mantén la lengua retraída en /ɔː/ y al final eleva la punta a la encía con el dorso alto en la «l» oscura.',
      },
      {
        word: 'door',
        ipa: '/dɔːr/',
        meaning: 'puerta',
        tonguePosition:
          'Punta firme en la encía superior para /d/, lleva la lengua atrás en /ɔː/ y termina curvando la punta atrás en el aire sin tocar para /r/.',
      },
    ],
    minimalPair: {
      wordA: 'walk',
      ipaA: '/wɔːk/',
      meaningA: 'caminar',
      tonguePositionA: 'Lengua retraída atrás y abajo-medio (sin tocar paladar).',
      wordB: 'work',
      ipaB: '/wɜːrk/',
      meaningB: 'trabajar',
      tonguePositionB: 'Lengua en el centro con la punta curvada hacia atrás para /ɜːr/.',
    },
    spokenDrill: 'law, call, door',
  },
  {
    id: 'v-u-short',
    symbol: 'ʊ',
    category: 'vowels',
    subLabel: 'Vocal corta relajada posterior',
    voicing: 'Sonora',
    spanishGuide: '«u» corta y relajada',
    mouthPosition:
      'Redondea los labios apenas (sin empujarlos hacia afuera) y mantén la lengua relajada atrás en un sonido muy breve.',
    spanishSpeakerTip:
      'No la estires como una «u» española. Compara «book» (/bʊk/, corta y relajada) con «food» (/fuːd/, larga y tensa).',
    commonSpellings: 'oo, u, oul',
    examples: [
      {
        word: 'book',
        ipa: '/bʊk/',
        meaning: 'libro',
        tonguePosition:
          'Tras /b/, eleva suavemente y sin tensión la parte medio-trasera de la lengua en /ʊ/ y sube el dorso al paladar blando para cerrar en /k/.',
      },
      {
        word: 'good',
        ipa: '/ɡʊd/',
        meaning: 'bueno',
        tonguePosition:
          'Suelta el dorso trasero desde /ɡ/ hacia una posición corta y relajada atrás en /ʊ/, y termina apoyando la punta en la encía superior en /d/.',
      },
      {
        word: 'put',
        ipa: '/pʊt/',
        meaning: 'poner',
        tonguePosition:
          'Tras el soplo de /p/, mantén la lengua relajada y un poco atrás en /ʊ/ y sube rápidamente la punta a la encía superior para /t/.',
      },
    ],
    minimalPair: {
      wordA: 'full',
      ipaA: '/fʊl/',
      meaningA: 'lleno',
      tonguePositionA: 'Parte trasera relajada y más baja antes de la «l» oscura.',
      wordB: 'fool',
      ipaB: '/fuːl/',
      meaningB: 'tonto',
      tonguePositionB: 'Parte trasera más alta, tensa y sostenida con labios bien redondos.',
    },
    spokenDrill: 'book, good, put',
  },
  {
    id: 'v-u-long',
    symbol: 'uː',
    category: 'vowels',
    subLabel: 'Vocal larga tensa posterior',
    voicing: 'Sonora',
    spanishGuide: '«u» larga y redondeada',
    mouthPosition:
      'Redondea firmemente los labios formando un círculo pequeño hacia adelante y eleva la parte trasera de la lengua.',
    spanishSpeakerTip:
      'Muy parecida a la «u» española, pero ligeramente más larga. Ojo: «oo» puede sonar /uː/ («food») o /ʊ/ («book»).',
    commonSpellings: 'oo, u, ue, ew, ou',
    examples: [
      {
        word: 'food',
        ipa: '/fuːd/',
        meaning: 'comida',
        tonguePosition:
          'Tras /f/, eleva alta y tensa la parte trasera de la lengua (punta retraída abajo) en /uː/ y lleva la punta firme a la encía superior en /d/.',
      },
      {
        word: 'blue',
        ipa: '/bluː/',
        meaning: 'azul',
        tonguePosition:
          'Apoya la punta en la encía para /l/ tras /b/, y luego desplaza la lengua hacia atrás y arriba sosteniendo /uː/ con labios en círculo.',
      },
      {
        word: 'moon',
        ipa: '/muːn/',
        meaning: 'luna',
        tonguePosition:
          'Tras abrir /m/, eleva la parte posterior de la lengua hacia el paladar blando en /uː/ y finaliza apoyando la punta en la encía superior en /n/.',
      },
    ],
    minimalPair: {
      wordA: 'pool',
      ipaA: '/puːl/',
      meaningA: 'piscina',
      tonguePositionA: 'Parte trasera alta y tensa en /uː/ antes de pasar a la «l» final.',
      wordB: 'pull',
      ipaB: '/pʊl/',
      meaningB: 'jalar',
      tonguePositionB: 'Parte trasera más baja, breve y relajada en /ʊ/.',
    },
    spokenDrill: 'food, blue, moon',
  },
  {
    id: 'v-er-long',
    symbol: 'ɜːr',
    category: 'vowels',
    subLabel: 'Vocal central larga (con R)',
    voicing: 'Sonora',
    spanishGuide: '«er» central larga',
    mouthPosition:
      'Coloca la lengua en el centro de la boca, relaja los labios y curva ligeramente la punta de la lengua hacia atrás sin tocar el paladar.',
    spanishSpeakerTip:
      'No pronuncies «i», «e» ni «u» literales en «bird», «her» o «nurse»: las tres comparten exactamente este mismo sonido central.',
    commonSpellings: 'ir, er, ur, wor, ear',
    examples: [
      {
        word: 'bird',
        ipa: '/bɜːrd/',
        meaning: 'pájaro',
        tonguePosition:
          'Tras /b/, eleva el cuerpo de la lengua en el centro y curva la punta atrás sin tocar el techo en /ɜːr/; luego golpea la encía superior en /d/.',
      },
      {
        word: 'work',
        ipa: '/wɜːrk/',
        meaning: 'trabajo',
        tonguePosition:
          'Desde labios redondos en /w/, recoge la lengua al centro con punta curvada atrás sin tocar en /ɜːr/ y cierra con el dorso atrás en /k/.',
      },
      {
        word: 'learn',
        ipa: '/lɜːrn/',
        meaning: 'aprender',
        tonguePosition:
          'Punta en la encía para /l/, despégala y cúrvala atrás en el centro para /ɜːr/, y vuelve a apoyar la punta en la encía superior en /n/.',
      },
    ],
    minimalPair: {
      wordA: 'work',
      ipaA: '/wɜːrk/',
      meaningA: 'trabajar',
      tonguePositionA: 'Lengua centrada con la punta curvada hacia atrás sin tocar.',
      wordB: 'walk',
      ipaB: '/wɔːk/',
      meaningB: 'caminar',
      tonguePositionB: 'Lengua baja y retraída atrás, sin curvar la punta.',
    },
    spokenDrill: 'bird, work, learn',
  },
  {
    id: 'v-schwa',
    symbol: 'ə',
    category: 'vowels',
    subLabel: 'Schwa (vocal neutra átona)',
    voicing: 'Sonora',
    spanishGuide: '«e/a» mínima y sin fuerza',
    mouthPosition:
      'Relaja por completo boca, labios y lengua, y deja escapar un sonido vocal brevísimo y suave sin acento.',
    spanishSpeakerTip:
      'Es el sonido más frecuente de todo el inglés. Cualquier vocal escrita (a, e, i, o, u) en sílaba sin acento suele reducirse a /ə/, dando el ritmo natural del idioma.',
    commonSpellings: 'a, e, i, o, u (en sílabas átonas)',
    examples: [
      {
        word: 'about',
        ipa: '/əˈbaʊt/',
        meaning: 'acerca de',
        tonguePosition:
          'Inicia con la lengua totalmente suelta en el centro para un /ə/ mínimo; tras /b/, bájala en /a/ y súbela atrás en /ʊ/ antes de tocar la encía en /t/.',
      },
      {
        word: 'sofa',
        ipa: '/ˈsoʊ.fə/',
        meaning: 'sofá',
        tonguePosition:
          'Punta cerca de la encía en /s/, lengua atrás subiendo en /oʊ/, y tras /f/ suelta la lengua completamente neutra y breve en el /ə/ final.',
      },
      {
        word: 'banana',
        ipa: '/bəˈnæn.ə/',
        meaning: 'plátano',
        tonguePosition:
          'Lengua neutra y breve en el primer /ə/, punta en la encía en /n/, baja y adelantada en /æ/, otra vez /n/ y cierre relajado en el /ə/ final.',
      },
    ],
    spokenDrill: 'about, sofa, banana',
  },

  // =========================================================================
  // DIPTONGOS (8 combinaciones vocálicas)
  // =========================================================================
  {
    id: 'd-ei',
    symbol: 'eɪ',
    category: 'diphthongs',
    subLabel: 'Diptongo ascendente',
    voicing: 'Sonora',
    spanishGuide: '«ei» suave y deslizada',
    mouthPosition:
      'Empieza con una «e» clara y desliza la lengua suavemente hacia arriba hasta terminar en una «i» breve.',
    spanishSpeakerTip:
      'No lo cortes en una sola «e» española: en inglés «late» (/leɪt/) tiene ese deslizamiento final hacia /ɪ/, diferente de «let» (/let/).',
    commonSpellings: 'a_e, ai, ay, ey, ei',
    examples: [
      {
        word: 'day',
        ipa: '/deɪ/',
        meaning: 'día',
        tonguePosition:
          'Despega la punta desde la encía superior en /d/, coloca el frente a media altura en /e/ y deslízalo suavemente hacia arriba y adelante en /ɪ/.',
      },
      {
        word: 'make',
        ipa: '/meɪk/',
        meaning: 'hacer',
        tonguePosition:
          'Tras /m/, desliza el frente de la lengua de media altura (/e/) hacia arriba (/ɪ/) y termina elevando el dorso posterior al paladar blando en /k/.',
      },
      {
        word: 'rain',
        ipa: '/reɪn/',
        meaning: 'lluvia',
        tonguePosition:
          'Curva la punta atrás sin tocar en /r/, extiende y sube el frente de la lengua de /e/ a /ɪ/ y apoya la punta en la encía superior para /n/.',
      },
    ],
    minimalPair: {
      wordA: 'late',
      ipaA: '/leɪt/',
      meaningA: 'tarde',
      tonguePositionA: 'La lengua sube del frente medio (/e/) hacia arriba (/ɪ/) antes de /t/.',
      wordB: 'let',
      ipaB: '/let/',
      meaningB: 'dejar',
      tonguePositionB: 'La lengua se queda fija a media altura en /e/ sin deslizarse.',
    },
    spokenDrill: 'day, make, rain',
  },
  {
    id: 'd-ai',
    symbol: 'aɪ',
    category: 'diphthongs',
    subLabel: 'Diptongo ascendente',
    voicing: 'Sonora',
    spanishGuide: '«ai» continua',
    mouthPosition:
      'Comienza con la boca bien abierta en una «a» clara y sube suavemente hacia una «i» relajada.',
    spanishSpeakerTip:
      'Muy similar a «ai» en «aire». Recuerda que la letra «i» sola (el pronombre «I») se pronuncia exactamente /aɪ/.',
    commonSpellings: 'i_e, igh, y, ie, uy',
    examples: [
      {
        word: 'time',
        ipa: '/taɪm/',
        meaning: 'tiempo',
        tonguePosition:
          'Suelta la punta desde la encía con soplo en /t/, baja la lengua abierta en /a/, súbela hacia el frente alto en /ɪ/ y cierra los labios en /m/.',
      },
      {
        word: 'light',
        ipa: '/laɪt/',
        meaning: 'luz',
        tonguePosition:
          'Punta clara en la encía para /l/, baja el cuerpo de la lengua en /a/, deslízalo arriba hacia /ɪ/ y apoya de nuevo la punta en la encía en /t/.',
      },
      {
        word: 'sky',
        ipa: '/skaɪ/',
        meaning: 'cielo',
        tonguePosition:
          'Punta cerca de la encía en /s/, dorso atrás en /k/, y luego desplaza la lengua desde abajo abierta (/a/) hasta el frente alto (/ɪ/).',
      },
    ],
    spokenDrill: 'time, light, sky',
  },
  {
    id: 'd-oi',
    symbol: 'ɔɪ',
    category: 'diphthongs',
    subLabel: 'Diptongo ascendente',
    voicing: 'Sonora',
    spanishGuide: '«oi» redondeada',
    mouthPosition:
      'Empieza con labios redondeados en /ɔ/ y abre suavemente hacia una sonrisa ligera al cerrar en /ɪ/.',
    spanishSpeakerTip:
      'Muy parecido al español «hoy». Es uno de los sonidos más consistentes del inglés: casi siempre se escribe «oi» u «oy».',
    commonSpellings: 'oi, oy',
    examples: [
      {
        word: 'boy',
        ipa: '/bɔɪ/',
        meaning: 'chico',
        tonguePosition:
          'Tras abrir /b/, lleva la lengua atrás y abajo-medio en /ɔ/ y desplázala en un arco continuo hacia adelante y arriba hasta /ɪ/.',
      },
      {
        word: 'voice',
        ipa: '/vɔɪs/',
        meaning: 'voz',
        tonguePosition:
          'Mientras sueltas /v/, retrae la lengua en /ɔ/, adelántala hacia arriba en /ɪ/ y acerca la punta a la encía superior sin vibrar para /s/.',
      },
      {
        word: 'coin',
        ipa: '/kɔɪn/',
        meaning: 'moneda',
        tonguePosition:
          'Suelta el dorso trasero en /k/, mueve la lengua de atrás (/ɔ/) hacia arriba y adelante (/ɪ/) y apoya la punta en la encía superior para /n/.',
      },
    ],
    spokenDrill: 'boy, voice, coin',
  },
  {
    id: 'd-ou',
    symbol: 'oʊ',
    category: 'diphthongs',
    subLabel: 'Diptongo ascendente',
    voicing: 'Sonora',
    spanishGuide: '«ou» cerrada al final',
    mouthPosition:
      'Inicia con «o» relajada y ve cerrando más los labios hacia una «u» breve al final del sonido.',
    spanishSpeakerTip:
      'En español la «o» es fija; en inglés se mueve hacia /ʊ/ (en británico se transcribe /əʊ/). Escucha ese cierre en «go» y «home».',
    commonSpellings: 'o, o_e, oa, ow, oe',
    examples: [
      {
        word: 'go',
        ipa: '/ɡoʊ/',
        meaning: 'ir',
        tonguePosition:
          'Suelta la parte posterior en /ɡ/, mantén la lengua a media altura atrás en /o/ y elévala ligeramente más hacia el fondo al cerrar en /ʊ/.',
      },
      {
        word: 'home',
        ipa: '/hoʊm/',
        meaning: 'hogar',
        tonguePosition:
          'Deja la lengua retraída a media altura desde la /h/ en /o/, súbela un poco más atrás en /ʊ/ y cierra los labios con la lengua relajada en /m/.',
      },
      {
        word: 'snow',
        ipa: '/snoʊ/',
        meaning: 'nieve',
        tonguePosition:
          'Punta cerca y luego apoyada en la encía en /sn/; después retrae el cuerpo de la lengua a media altura (/o/) y súbelo suave atrás en /ʊ/.',
      },
    ],
    minimalPair: {
      wordA: 'coat',
      ipaA: '/koʊt/',
      meaningA: 'abrigo',
      tonguePositionA: 'La parte trasera sube de /o/ hacia /ʊ/ antes de tocar la encía en /t/.',
      wordB: 'caught',
      ipaB: '/kɔːt/',
      meaningB: 'atrapado',
      tonguePositionB: 'La lengua queda más baja y fija atrás sin deslizarse hacia /ʊ/.',
    },
    spokenDrill: 'go, home, snow',
  },
  {
    id: 'd-au',
    symbol: 'aʊ',
    category: 'diphthongs',
    subLabel: 'Diptongo ascendente',
    voicing: 'Sonora',
    spanishGuide: '«au» fluida',
    mouthPosition:
      'Abre la boca en una «a» clara y luego redondea los labios rápidamente hacia una «u» suave.',
    spanishSpeakerTip:
      'Muy similar a «au» en «auto». Fíjate que «ow» puede sonar /aʊ/ («now») o /oʊ/ («snow»), por eso ayuda aprenderla por palabra.',
    commonSpellings: 'ou, ow',
    examples: [
      {
        word: 'now',
        ipa: '/naʊ/',
        meaning: 'ahora',
        tonguePosition:
          'Apoya la punta en la encía superior para /n/, baja la lengua abierta en el centro en /a/ y retrae su parte posterior hacia arriba en /ʊ/.',
      },
      {
        word: 'house',
        ipa: '/haʊs/',
        meaning: 'casa',
        tonguePosition:
          'Tras /h/, baja la lengua en /a/, elévala hacia atrás en /ʊ/ y lleva la punta hacia la encía superior sin tocarla para la /s/ final.',
      },
      {
        word: 'sound',
        ipa: '/saʊnd/',
        meaning: 'sonido',
        tonguePosition:
          'Punta cerca de la encía en /s/, baja la lengua en /a/, deslízala atrás arriba en /ʊ/ y apoya la punta firme en la encía para /nd/.',
      },
    ],
    spokenDrill: 'now, house, sound',
  },
  {
    id: 'd-ier',
    symbol: 'ɪər',
    category: 'diphthongs',
    subLabel: 'Diptongo central (con R)',
    voicing: 'Sonora',
    spanishGuide: '«i-er» suave',
    mouthPosition:
      'Inicia en /ɪ/ (cerca de «i») y relaja rápidamente hacia el centro /ə/ mientras curvas la lengua para la «r» inglesa.',
    spanishSpeakerTip:
      'No pronuncies la «r» final vibrante como en español. En inglés británico la «r» final se omite y suena /ɪə/.',
    commonSpellings: 'ear, eer, ere, ier',
    examples: [
      {
        word: 'here',
        ipa: '/hɪər/',
        meaning: 'aquí',
        tonguePosition:
          'Desde el aire de /h/, eleva el frente relajado en /ɪ/, recoge la lengua al centro en /ə/ y curva la punta atrás sin tocar el paladar en /r/.',
      },
      {
        word: 'ear',
        ipa: '/ɪər/',
        meaning: 'oído',
        tonguePosition:
          'Comienza con la parte delantera elevada y suave en /ɪ/ y deslízala hacia atrás en el centro curvando la punta en el aire para /r/.',
      },
      {
        word: 'clear',
        ipa: '/klɪər/',
        meaning: 'claro',
        tonguePosition:
          'Dorso atrás en /k/, punta en la encía en /l/, frente relajado alto en /ɪ/ y retroceso al centro con punta curvada sin tocar en /r/.',
      },
    ],
    spokenDrill: 'here, ear, clear',
  },
  {
    id: 'd-eer',
    symbol: 'eər',
    category: 'diphthongs',
    subLabel: 'Diptongo central (con R)',
    voicing: 'Sonora',
    spanishGuide: '«e-er» abierta',
    mouthPosition:
      'Empieza con una «e» abierta y desliza hacia el centro /ə/ terminando con la «r» inglesa suave.',
    spanishSpeakerTip:
      'Palabras escritas diferente como «there», «their» y «they’re» comparten este mismo sonido vocálico en inglés.',
    commonSpellings: 'air, are, ear, ere',
    examples: [
      {
        word: 'care',
        ipa: '/keər/',
        meaning: 'cuidado',
        tonguePosition:
          'Suelta el dorso trasero en /k/, nivela la lengua a media altura al frente en /e/ y retráela al centro curvando la punta atrás en /r/.',
      },
      {
        word: 'hair',
        ipa: '/heər/',
        meaning: 'cabello',
        tonguePosition:
          'Con la lengua ya lista a media altura en /e/ durante la /h/, recógela hacia el centro y curva la punta en el aire sin vibrar para /r/.',
      },
      {
        word: 'there',
        ipa: '/ðeər/',
        meaning: 'allí',
        tonguePosition:
          'Punta suave entre los dientes vibrando en /ð/, retírala a media altura para /e/ y cúrvala atrás en el centro sin tocar el techo en /r/.',
      },
    ],
    spokenDrill: 'care, hair, there',
  },
  {
    id: 'd-uer',
    symbol: 'ʊər',
    category: 'diphthongs',
    subLabel: 'Diptongo central (con R)',
    voicing: 'Sonora',
    spanishGuide: '«u-er» suave',
    mouthPosition:
      'Comienza con labios redondeados en /ʊ/ y relaja hacia el centro /ə/ añadiendo la «r» inglesa suave.',
    spanishSpeakerTip:
      'En el habla cotidiana moderna muchas palabras con /ʊər/ (como «sure» o «tour») también se oyen cercanas a /ɔːr/ o /ɜːr/.',
    commonSpellings: 'our, ure, oor',
    examples: [
      {
        word: 'tour',
        ipa: '/tʊər/',
        meaning: 'recorrido',
        tonguePosition:
          'Punta en la encía con soplo en /t/, lleva la parte trasera arriba relajada en /ʊ/ y recoge la lengua al centro curvando la punta en /r/.',
      },
      {
        word: 'pure',
        ipa: '/pjʊər/',
        meaning: 'puro',
        tonguePosition:
          'Tras /p/, sube el medio de la lengua al paladar en /j/, deslízala atrás en /ʊ/ y termina curvando la punta hacia atrás sin tocar en /r/.',
      },
      {
        word: 'sure',
        ipa: '/ʃʊər/',
        meaning: 'seguro',
        tonguePosition:
          'Eleva el dorso detrás de la encía en «sh» (/ʃ/), pasa atrás relajado en /ʊ/ y curva la punta hacia el centro-atrás en el aire para /r/.',
      },
    ],
    spokenDrill: 'tour, pure, sure',
  },

  // =========================================================================
  // CONSONANTES (24 sonidos)
  // =========================================================================
  // --- Oclusivas (6) ---
  {
    id: 'c-p',
    symbol: 'p',
    category: 'consonants',
    subLabel: 'Oclusiva bilabial',
    voicing: 'Sorda',
    spanishGuide: '«p» con soplo de aire',
    mouthPosition:
      'Junta ambos labios cerrando el paso del aire y ábrelos de golpe soltando un pequeño soplo (aspiración), sin vibrar la garganta.',
    spanishSpeakerTip:
      'Al inicio de palabra acentuada («pen», «paper»), la /p/ inglesa lleva una pequeña ráfaga de aire que la /p/ española no tiene. Pon tu mano frente a la boca para sentir el aire.',
    commonSpellings: 'p, pp',
    examples: [
      {
        word: 'pen',
        ipa: '/pen/',
        meaning: 'bolígrafo',
        tonguePosition:
          'Lengua baja y neutral mientras los labios cierran para /p/; al soltar el soplo sube a media altura en /e/ y toca la encía superior en /n/.',
      },
      {
        word: 'open',
        ipa: '/ˈoʊ.pən/',
        meaning: 'abrir',
        tonguePosition:
          'Lengua atrás subiendo en /oʊ/, queda libre y relajada durante el cierre labial de /p/ y /ə/, y apoya la punta en la encía superior en /n/.',
      },
      {
        word: 'cup',
        ipa: '/kʌp/',
        meaning: 'taza',
        tonguePosition:
          'Dorso atrás en /k/, lengua relajada en el centro en /ʌ/ y totalmente quieta en reposo mientras los labios cierran el sonido en /p/.',
      },
    ],
    minimalPair: {
      wordA: 'pen',
      ipaA: '/pen/',
      meaningA: 'bolígrafo',
      tonguePositionA: 'Lengua libre esperando /e/ mientras /p/ suelta un soplo sordo.',
      wordB: 'ben',
      ipaB: '/ben/',
      meaningB: 'Ben',
      tonguePositionB: 'Lengua igual de libre al inicio, pero la garganta vibra desde /b/.',
    },
    spokenDrill: 'pen, open, cup',
  },
  {
    id: 'c-b',
    symbol: 'b',
    category: 'consonants',
    subLabel: 'Oclusiva bilabial',
    voicing: 'Sonora',
    spanishGuide: '«b» firme con labios juntos',
    mouthPosition:
      'Cierra por completo ambos labios y ábrelos haciendo vibrar las cuerdas vocales desde el primer instante.',
    spanishSpeakerTip:
      'A diferencia del español, la /b/ inglesa siempre se pronuncia juntando los labios con firmeza, nunca suavizada entre vocales, y siempre se distingue de /v/.',
    commonSpellings: 'b, bb',
    examples: [
      {
        word: 'book',
        ipa: '/bʊk/',
        meaning: 'libro',
        tonguePosition:
          'Mientras los labios cierran firmes en /b/, la parte trasera ya se acomoda relajada atrás para /ʊ/ y sube al paladar blando en /k/.',
      },
      {
        word: 'table',
        ipa: '/ˈteɪ.bəl/',
        meaning: 'mesa',
        tonguePosition:
          'Punta en la encía en /t/, frente subiendo en /eɪ/, lengua relajada en el cierre labial de /b/ y punta a la encía con dorso atrás en /əl/.',
      },
      {
        word: 'job',
        ipa: '/dʒɑːb/',
        meaning: 'trabajo',
        tonguePosition:
          'Dorso contra el paladar en /dʒ/, lengua baja y retraída en /ɑː/ y completamente suelta atrás mientras cierras los labios firmes en /b/.',
      },
    ],
    minimalPair: {
      wordA: 'berry',
      ipaA: '/ˈber.i/',
      meaningA: 'baya',
      tonguePositionA: 'Lengua relajada detrás de labios cerrados en /b/ antes de pasar a /e/.',
      wordB: 'very',
      ipaB: '/ˈver.i/',
      meaningB: 'muy',
      tonguePositionB: 'Lengua libre mientras los dientes superiores rozan el labio inferior en /v/.',
    },
    spokenDrill: 'book, table, job',
  },
  {
    id: 'c-t',
    symbol: 't',
    category: 'consonants',
    subLabel: 'Oclusiva alveolar',
    voicing: 'Sorda',
    spanishGuide: '«t» detrás de los dientes con aire',
    mouthPosition:
      'Apoya la punta de la lengua en la encía superior (un poco más atrás que la «t» española) y suelta el aire con una leve explosión.',
    spanishSpeakerTip:
      'Al inicio de palabra suena con soplo («time»). En inglés americano, entre vocales (como en «water» o «better»), suele suavizarse casi como una «r» suave española.',
    commonSpellings: 't, tt, ed (tras sorda)',
    examples: [
      {
        word: 'time',
        ipa: '/taɪm/',
        meaning: 'tiempo',
        tonguePosition:
          'Apoya la punta de la lengua en la encía superior (no contra los dientes) y suéltala con aire en /t/; luego baja en /a/ y sube al frente en /ɪ/.',
      },
      {
        word: 'tea',
        ipa: '/tiː/',
        meaning: 'té',
        tonguePosition:
          'Presiona la punta firme en la encía superior para el soplo de /t/ y enseguida eleva el frente alto y tenso hacia el paladar duro en /iː/.',
      },
      {
        word: 'cat',
        ipa: '/kæt/',
        meaning: 'gato',
        tonguePosition:
          'Tras soltar /k/ atrás y aplanar la lengua baja al frente en /æ/, lleva la punta arriba contra la encía superior para detener el aire en /t/.',
      },
    ],
    minimalPair: {
      wordA: 'time',
      ipaA: '/taɪm/',
      meaningA: 'tiempo',
      tonguePositionA: 'Punta en la encía superior soltando un soplo sordo y explosivo.',
      wordB: 'dime',
      ipaB: '/daɪm/',
      meaningB: 'moneda de 10¢',
      tonguePositionB: 'Misma punta en la encía superior, pero con vibración inmediata sin soplo.',
    },
    spokenDrill: 'time, tea, cat',
  },
  {
    id: 'c-d',
    symbol: 'd',
    category: 'consonants',
    subLabel: 'Oclusiva alveolar',
    voicing: 'Sonora',
    spanishGuide: '«d» firme en la encía superior',
    mouthPosition:
      'Coloca la punta de la lengua en la encía detrás de los dientes superiores y suelta el sonido haciendo vibrar la garganta.',
    spanishSpeakerTip:
      'En español la «d» entre vocales («nada») roza los dientes; en inglés la /d/ es más firme y detrás de los dientes para no confundirla con /ð/ («they»).',
    commonSpellings: 'd, dd, ed (tras sonora)',
    examples: [
      {
        word: 'day',
        ipa: '/deɪ/',
        meaning: 'día',
        tonguePosition:
          'Apoya la punta firme en la encía superior (sin asomarla a los dientes) vibrando en /d/ y desliza el frente de /e/ hacia /ɪ/.',
      },
      {
        word: 'door',
        ipa: '/dɔːr/',
        meaning: 'puerta',
        tonguePosition:
          'Despega la punta con firmeza desde la encía superior en /d/, retrae la lengua atrás en /ɔː/ y curva la punta en el aire en /r/.',
      },
      {
        word: 'good',
        ipa: '/ɡʊd/',
        meaning: 'bueno',
        tonguePosition:
          'Suelta el dorso atrás en /ɡ/, relaja atrás en /ʊ/ y cierra tocando con firmeza la encía superior con la punta de la lengua en /d/.',
      },
    ],
    minimalPair: {
      wordA: 'day',
      ipaA: '/deɪ/',
      meaningA: 'día',
      tonguePositionA: 'Punta firme y cerrada en la encía detrás de los dientes superiores.',
      wordB: 'they',
      ipaB: '/ðeɪ/',
      meaningB: 'ellos',
      tonguePositionB: 'Punta suave asomada entre los dientes dejando escapar aire vibrante.',
    },
    spokenDrill: 'day, door, good',
  },
  {
    id: 'c-k',
    symbol: 'k',
    category: 'consonants',
    subLabel: 'Oclusiva velar',
    voicing: 'Sorda',
    spanishGuide: '«k» con soplo de aire',
    mouthPosition:
      'Eleva la parte posterior de la lengua contra el paladar blando y suelta el aire de golpe sin vibrar la garganta.',
    spanishSpeakerTip:
      'Igual que /p/ y /t/, al comienzo de palabra («key», «coffee») lleva un ligero soplo de aire. Recuerda que «kn» al inicio («know») tiene «k» muda.',
    commonSpellings: 'k, c, ck, ch, q',
    examples: [
      {
        word: 'key',
        ipa: '/kiː/',
        meaning: 'llave',
        tonguePosition:
          'Eleva la parte medio-trasera contra el paladar para el soplo de /k/ (algo adelantado por la «i») y estira el frente alto en /iː/.',
      },
      {
        word: 'coffee',
        ipa: '/ˈkɔː.fi/',
        meaning: 'café',
        tonguePosition:
          'Suelta el dorso posterior con aire desde el paladar blando en /k/, baja atrás en /ɔː/ y, tras /f/, sube el frente suave para la /i/ final.',
      },
      {
        word: 'back',
        ipa: '/bæk/',
        meaning: 'atrás',
        tonguePosition:
          'Tras /b/, baja y aplana la lengua al frente en /æ/ y luego eleva con rapidez la parte posterior contra el paladar blando para cerrar en /k/.',
      },
    ],
    spokenDrill: 'key, coffee, back',
  },
  {
    id: 'c-g',
    symbol: 'ɡ',
    category: 'consonants',
    subLabel: 'Oclusiva velar',
    voicing: 'Sonora',
    spanishGuide: '«g» dura (como en «gato»)',
    mouthPosition:
      'Igual que en /k/, eleva la parte posterior de la lengua contra el paladar blando, pero haciendo vibrar la garganta al soltarla.',
    spanishSpeakerTip:
      'Siempre suena como la «g» de «gato», nunca como «j». Si ves «g» sonando suave (como en «gym»), ese sonido es /dʒ/.',
    commonSpellings: 'g, gg, gu, gh',
    examples: [
      {
        word: 'go',
        ipa: '/ɡoʊ/',
        meaning: 'ir',
        tonguePosition:
          'Presiona la parte trasera contra el paladar blando vibrando en /ɡ/ y suéltala hacia atrás a media altura subiendo en /oʊ/.',
      },
      {
        word: 'green',
        ipa: '/ɡriːn/',
        meaning: 'verde',
        tonguePosition:
          'Dorso trasero firme en el paladar blando para /ɡ/, curva la punta atrás sin tocar en /r/, sube el frente en /iː/ y apoya la punta en /n/.',
      },
      {
        word: 'big',
        ipa: '/bɪɡ/',
        meaning: 'grande',
        tonguePosition:
          'Tras /b/, deja el frente corto y relajado en /ɪ/ y levanta la parte posterior firme contra el paladar blando vibrando en la /ɡ/ final.',
      },
    ],
    spokenDrill: 'go, green, big',
  },

  // --- Fricativas (9) ---
  {
    id: 'c-f',
    symbol: 'f',
    category: 'consonants',
    subLabel: 'Fricativa labiodental',
    voicing: 'Sorda',
    spanishGuide: '«f» igual al español',
    mouthPosition:
      'Apoya suavemente los dientes superiores sobre el labio inferior y sopla aire continuo sin vibrar la garganta.',
    spanishSpeakerTip:
      'Idéntica a la «f» del español. Ten en cuenta que en inglés también se escribe «ph» («phone») y a veces «gh» («laugh»).',
    commonSpellings: 'f, ff, ph, gh',
    examples: [
      {
        word: 'fish',
        ipa: '/fɪʃ/',
        meaning: 'pez',
        tonguePosition:
          'Lengua en reposo al soplar /f/, se acomoda relajada en el centro-frente para /ɪ/ y luego eleva el dorso detrás de la encía en «sh» (/ʃ/).',
      },
      {
        word: 'coffee',
        ipa: '/ˈkɔː.fi/',
        meaning: 'café',
        tonguePosition:
          'Dorso atrás en /k/, lengua baja atrás en /ɔː/, queda libre durante la /f/ con labio y dientes, y sube al frente al final en /i/.',
      },
      {
        word: 'phone',
        ipa: '/foʊn/',
        meaning: 'teléfono',
        tonguePosition:
          'Mientras soplas /f/, la lengua ya se retrae atrás para subir en /oʊ/ y termina apoyando la punta en la encía superior en /n/.',
      },
    ],
    spokenDrill: 'fish, coffee, phone',
  },
  {
    id: 'c-v',
    symbol: 'v',
    category: 'consonants',
    subLabel: 'Fricativa labiodental',
    voicing: 'Sonora',
    spanishGuide: '«f» vibrante (labio y dientes)',
    mouthPosition:
      'Pon exactamente la misma boca que para la «f» (dientes superiores tocando el labio inferior), pero haz vibrar la garganta mientras sale el aire.',
    spanishSpeakerTip:
      'Muy clave para hispanohablantes: en español «b» y «v» suenan igual, pero en inglés NO. Nunca juntes ambos labios en «very» o sonará como «berry».',
    commonSpellings: 'v, f (en «of»)',
    examples: [
      {
        word: 'very',
        ipa: '/ˈver.i/',
        meaning: 'muy',
        tonguePosition:
          'Lengua relajada detrás de los dientes en /v/, sube a media altura en /e/, se curva atrás sin tocar el paladar en /r/ y adelanta alto en /i/.',
      },
      {
        word: 'voice',
        ipa: '/vɔɪs/',
        meaning: 'voz',
        tonguePosition:
          'Lengua libre durante la vibración labiodental de /v/, viaja de atrás (/ɔ/) al frente alto (/ɪ/) y acerca la punta a la encía en /s/.',
      },
      {
        word: 'love',
        ipa: '/lʌv/',
        meaning: 'amor',
        tonguePosition:
          'Punta en la encía superior para /l/, baja completamente neutra al centro en /ʌ/ y queda en reposo mientras vibras el labio inferior en /v/.',
      },
    ],
    minimalPair: {
      wordA: 'very',
      ipaA: '/ˈver.i/',
      meaningA: 'muy',
      tonguePositionA: 'Lengua suelta tras dientes superiores sobre labio inferior vibrante.',
      wordB: 'berry',
      ipaB: '/ˈber.i/',
      meaningB: 'baya',
      tonguePositionB: 'Lengua en reposo tras ambos labios cerrados con fuerza en /b/.',
    },
    spokenDrill: 'very, voice, love',
  },
  {
    id: 'c-theta',
    symbol: 'θ',
    category: 'consonants',
    subLabel: 'Fricativa dental (TH sorda)',
    voicing: 'Sorda',
    spanishGuide: '«z» española / lengua entre dientes',
    mouthPosition:
      'Coloca la punta de la lengua suavemente entre los dientes superiores e inferiores y deja salir aire continuo sin vibrar la garganta.',
    spanishSpeakerTip:
      'Si hablas español de Latinoamérica, recuerda sacar apenas la punta de la lengua: si la cambias por «s» o «t», «think» se confunde con «sink» o «tink».',
    commonSpellings: 'th',
    examples: [
      {
        word: 'think',
        ipa: '/θɪŋk/',
        meaning: 'pensar',
        tonguePosition:
          'Asoma la punta suave entre los dientes sin vibrar en /θ/, retírala relajada para /ɪ/ y sube la parte posterior al paladar blando en /ŋk/.',
      },
      {
        word: 'three',
        ipa: '/θriː/',
        meaning: 'tres',
        tonguePosition:
          'Punta entre los dientes soplando /θ/, deslízala rápido hacia atrás curvándola en el aire para /r/ y estira el frente alto en /iː/.',
      },
      {
        word: 'thank',
        ipa: '/θæŋk/',
        meaning: 'agradecer',
        tonguePosition:
          'Punta suave entre los dientes en /θ/, bájala plana tras los dientes inferiores en /æ/ y eleva el dorso posterior al paladar blando en /ŋk/.',
      },
    ],
    minimalPair: {
      wordA: 'think',
      ipaA: '/θɪŋk/',
      meaningA: 'pensar',
      tonguePositionA: 'Punta suavemente entre los dientes superiores e inferiores en /θ/.',
      wordB: 'sink',
      ipaB: '/sɪŋk/',
      meaningB: 'hundirse / lavabo',
      tonguePositionB: 'Punta retraída detrás de la encía superior sin tocar los dientes en /s/.',
    },
    spokenDrill: 'think, three, thank',
  },
  {
    id: 'c-eth',
    symbol: 'ð',
    category: 'consonants',
    subLabel: 'Fricativa dental (TH sonora)',
    voicing: 'Sonora',
    spanishGuide: '«d» suave con lengua entre dientes',
    mouthPosition:
      'Misma posición que /θ/ (punta de la lengua entre los dientes), pero encendiendo la vibración en la garganta.',
    spanishSpeakerTip:
      'Aparece en las palabras más frecuentes del inglés («the», «this», «that», «they», «mother»). Se parece a la «d» suave en medio de «dedo».',
    commonSpellings: 'th',
    examples: [
      {
        word: 'this',
        ipa: '/ðɪs/',
        meaning: 'esto',
        tonguePosition:
          'Coloca la punta entre los dientes vibrando en /ð/, recógela relajada y corta para /ɪ/ y acércala detrás de la encía superior en /s/.',
      },
      {
        word: 'they',
        ipa: '/ðeɪ/',
        meaning: 'ellos',
        tonguePosition:
          'Punta suave entre los dientes con voz en /ð/; luego retírala a media altura en /e/ y deslízala hacia arriba y adelante en /ɪ/.',
      },
      {
        word: 'mother',
        ipa: '/ˈmʌð.ər/',
        meaning: 'madre',
        tonguePosition:
          'Lengua centrada y breve en /ʌ/, asoma la punta entre los dientes vibrando en /ð/ y luego cúrvala atrás en el centro sin tocar en /ər/.',
      },
    ],
    minimalPair: {
      wordA: 'they',
      ipaA: '/ðeɪ/',
      meaningA: 'ellos',
      tonguePositionA: 'Punta suave entre los dientes dejando vibrar el aire continuo.',
      wordB: 'day',
      ipaB: '/deɪ/',
      meaningB: 'día',
      tonguePositionB: 'Punta apoyada con firmeza detrás en la encía superior.',
    },
    spokenDrill: 'this, they, mother',
  },
  {
    id: 'c-s',
    symbol: 's',
    category: 'consonants',
    subLabel: 'Fricativa alveolar',
    voicing: 'Sorda',
    spanishGuide: '«s» silbada sin vibración',
    mouthPosition:
      'Acerca la punta de la lengua a la encía superior sin tocarla y deja salir un hilo fino de aire sordo.',
    spanishSpeakerTip:
      'Atención a la «s» inicial antes de consonante («speak», «school», «stop»): evita añadir una «e» delante («espeak»). Empieza directo con «sss...».',
    commonSpellings: 's, ss, c (ante e/i/y), sc',
    examples: [
      {
        word: 'sun',
        ipa: '/sʌn/',
        meaning: 'sol',
        tonguePosition:
          'Acerca la punta a la encía superior dejando un canal fino de aire en /s/, bájala relajada al centro en /ʌ/ y apóyala arriba en /n/.',
      },
      {
        word: 'speak',
        ipa: '/spiːk/',
        meaning: 'hablar',
        tonguePosition:
          'Empieza directo con la punta cerca de la encía en /s/ (sin vocal previa), pasa a /p/, sube el frente tenso en /iː/ y cierra atrás en /k/.',
      },
      {
        word: 'city',
        ipa: '/ˈsɪt.i/',
        meaning: 'ciudad',
        tonguePosition:
          'Punta próxima a la encía en /s/, relaja en /ɪ/, da un toque rapidísimo con la punta en la encía (flap /t/) y termina con el frente alto en /i/.',
      },
    ],
    minimalPair: {
      wordA: 'sip',
      ipaA: '/sɪp/',
      meaningA: 'sorbo',
      tonguePositionA: 'Punta cerca de la encía superior con hilo fino de aire sin vibración.',
      wordB: 'zip',
      ipaB: '/zɪp/',
      meaningB: 'cremallera',
      tonguePositionB: 'Exactamente la misma posición de lengua, pero zumbando la garganta.',
    },
    spokenDrill: 'sun, speak, city',
  },
  {
    id: 'c-z',
    symbol: 'z',
    category: 'consonants',
    subLabel: 'Fricativa alveolar',
    voicing: 'Sonora',
    spanishGuide: '«s» vibrante (zumbido de abeja)',
    mouthPosition:
      'Pon la boca exactamente igual que para /s/, pero haz vibrar la garganta creando un zumbido constante.',
    spanishSpeakerTip:
      'En inglés muchas «s» escritas suenan /z/ (como «is», «music», «dogs», «easy»). Toca tu cuello con los dedos: debes sentir la vibración.',
    commonSpellings: 'z, zz, s (entre vocales o plural sonoro)',
    examples: [
      {
        word: 'zoo',
        ipa: '/zuː/',
        meaning: 'zoológico',
        tonguePosition:
          'Punta muy cerca de la encía superior zumbando en /z/; luego retrae y eleva la parte trasera de la lengua para sostener /uː/.',
      },
      {
        word: 'music',
        ipa: '/ˈmjuː.zɪk/',
        meaning: 'música',
        tonguePosition:
          'Medio alto en /j/ y atrás en /uː/, acerca la punta a la encía vibrando en /z/, relaja en /ɪ/ y cierra con el dorso posterior en /k/.',
      },
      {
        word: 'easy',
        ipa: '/ˈiː.zi/',
        meaning: 'fácil',
        tonguePosition:
          'Frente alto y tenso en /iː/, acerca la punta a la encía superior manteniendo la vibración constante en /z/ y vuelve al frente alto en /i/.',
      },
    ],
    minimalPair: {
      wordA: 'eyes',
      ipaA: '/aɪz/',
      meaningA: 'ojos',
      tonguePositionA: 'Punta cerca de la encía superior vibrando al final tras /aɪ/.',
      wordB: 'ice',
      ipaB: '/aɪs/',
      meaningB: 'hielo',
      tonguePositionB: 'Punta en el mismo punto pero cortando la voz en un soplo sordo.',
    },
    spokenDrill: 'zoo, music, easy',
  },
  {
    id: 'c-sh',
    symbol: 'ʃ',
    category: 'consonants',
    subLabel: 'Fricativa postalveolar',
    voicing: 'Sorda',
    spanishGuide: '«sh» (como pedir silencio)',
    mouthPosition:
      'Redondea ligeramente los labios hacia afuera, lleva la lengua un poco más atrás que en /s/ y sopla aire suave sin vibrar la garganta.',
    spanishSpeakerTip:
      'Es exactamente el sonido «shhh» cuando pides silencio. No la confundas con «ch» (/tʃ/): en «she» el aire fluye continuo sin golpe inicial.',
    commonSpellings: 'sh, ti (en -tion), ci, ss, ch (en préstamos)',
    examples: [
      {
        word: 'she',
        ipa: '/ʃiː/',
        meaning: 'ella',
        tonguePosition:
          'Eleva el dorso delantero justo detrás de la encía superior dejando fluir aire ancho en /ʃ/, y luego desliza el frente alto y tenso en /iː/.',
      },
      {
        word: 'shoe',
        ipa: '/ʃuː/',
        meaning: 'zapato',
        tonguePosition:
          'Dorso elevado detrás de la encía sin tocar el paladar en /ʃ/; enseguida retrae la parte trasera alta para sostener /uː/.',
      },
      {
        word: 'nation',
        ipa: '/ˈneɪ.ʃən/',
        meaning: 'nación',
        tonguePosition:
          'Punta en la encía en /n/, sube en /eɪ/, eleva el dorso detrás de la encía en /ʃ/, relaja mínimo en /ə/ y apoya la punta arriba en /n/.',
      },
    ],
    minimalPair: {
      wordA: 'share',
      ipaA: '/ʃeər/',
      meaningA: 'compartir',
      tonguePositionA: 'Lengua cerca del paladar sin tocarlo, dejando salir aire continuo.',
      wordB: 'chair',
      ipaB: '/tʃeər/',
      meaningB: 'silla',
      tonguePositionB: 'Lengua presiona firme arriba primero y luego suelta el aire de golpe.',
    },
    spokenDrill: 'she, shoe, nation',
  },
  {
    id: 'c-zh',
    symbol: 'ʒ',
    category: 'consonants',
    subLabel: 'Fricativa postalveolar',
    voicing: 'Sonora',
    spanishGuide: '«sh» vibrante (como «ll» rioplatense suave)',
    mouthPosition:
      'Misma posición de labios y lengua que /ʃ/ («sh»), pero encendiendo la vibración en las cuerdas vocales.',
    spanishSpeakerTip:
      'Es un sonido suave y elegante que casi siempre aparece en medio de palabras terminadas en «-sion» o «-sure» («vision», «measure», «usually»).',
    commonSpellings: 's (en -sion, -sure), g (en beige/genre)',
    examples: [
      {
        word: 'vision',
        ipa: '/ˈvɪʒ.ən/',
        meaning: 'visión',
        tonguePosition:
          'Frente relajado en /ɪ/, sube el dorso detrás de la encía dejando pasar aire vibrante en /ʒ/, suelta en /ə/ y apoya la punta arriba en /n/.',
      },
      {
        word: 'usually',
        ipa: '/ˈjuː.ʒu.ə.li/',
        meaning: 'usualmente',
        tonguePosition:
          'Medio alto en /j/ y atrás en /uː/, eleva el dorso vibrante detrás de la encía en /ʒ/, relaja en /uə/ y toca la encía en /l/ antes de /i/.',
      },
      {
        word: 'measure',
        ipa: '/ˈmeʒ.ər/',
        meaning: 'medir',
        tonguePosition:
          'Lengua a media altura en /e/, sube el dorso vibrante sin tocar detrás de la encía en /ʒ/ y luego curva la punta atrás en el aire para /ər/.',
      },
    ],
    spokenDrill: 'vision, usually, measure',
  },
  {
    id: 'c-h',
    symbol: 'h',
    category: 'consonants',
    subLabel: 'Fricativa glotal',
    voicing: 'Sorda',
    spanishGuide: 'Exhalación suave (más ligera que «j»)',
    mouthPosition:
      'Abre la boca en la forma de la vocal siguiente y simplemente exhala un suspiro suave de aire, como al empañar un vidrio.',
    spanishSpeakerTip:
      'No la raspes en la garganta como la «j» española fuerte, pero tampoco la omitas (salvo en excepciones mudas como «hour» u «honest»).',
    commonSpellings: 'h, wh (en who/whole)',
    examples: [
      {
        word: 'house',
        ipa: '/haʊs/',
        meaning: 'casa',
        tonguePosition:
          'Sin levantar el fondo (para no raspar como «j»), coloca la lengua baja ya preparada para /a/, súbela atrás en /ʊ/ y cierra con punta cerca en /s/.',
      },
      {
        word: 'hello',
        ipa: '/həˈloʊ/',
        meaning: 'hola',
        tonguePosition:
          'Lengua totalmente relajada en el centro al exhalar /hə/, punta a la encía superior en /l/ y desplazamiento hacia atrás subiendo en /oʊ/.',
      },
      {
        word: 'happy',
        ipa: '/ˈhæp.i/',
        meaning: 'feliz',
        tonguePosition:
          'Acomoda la lengua baja y adelantada ya desde el soplo suave de /h/ para abrir /æ/; tras /p/, elévala al frente alto en /i/.',
      },
    ],
    spokenDrill: 'house, hello, happy',
  },

  // --- Africadas (2) ---
  {
    id: 'c-ch',
    symbol: 'tʃ',
    category: 'consonants',
    subLabel: 'Africada postalveolar',
    voicing: 'Sorda',
    spanishGuide: '«ch» clara (como «chico»)',
    mouthPosition:
      'Presiona la lengua contra el paladar como en /t/ y suéltala de golpe en un sonido /ʃ/ breve sin vibrar la garganta.',
    spanishSpeakerTip:
      'Prácticamente igual a la «ch» del español. Recuerda que a diferencia de /ʃ/ («she»), aquí sí hay una pequeña detención inicial antes de soltar el aire.',
    commonSpellings: 'ch, tch, tu (en nature/picture)',
    examples: [
      {
        word: 'chair',
        ipa: '/tʃeər/',
        meaning: 'silla',
        tonguePosition:
          'Presiona punta y lámina detrás de la encía superior y suelta de golpe en /tʃ/; abre a media altura en /e/ y curva la punta atrás en /r/.',
      },
      {
        word: 'watch',
        ipa: '/wɑːtʃ/',
        meaning: 'mirar / reloj',
        tonguePosition:
          'Parte trasera elevada en /w/, baja y retrae la lengua en /ɑː/ y sube firme la lámina al paladar detrás de la encía para explotar en /tʃ/.',
      },
      {
        word: 'picture',
        ipa: '/ˈpɪk.tʃər/',
        meaning: 'imagen',
        tonguePosition:
          'Frente relajado en /ɪ/, dorso atrás en /k/, presión y liberación rápida detrás de la encía en /tʃ/ y punta curvada atrás sin tocar en /ər/.',
      },
    ],
    minimalPair: {
      wordA: 'cheap',
      ipaA: '/tʃiːp/',
      meaningA: 'barato',
      tonguePositionA: 'La lengua toca firme detrás de la encía primero y libera el aire de golpe.',
      wordB: 'sheep',
      ipaB: '/ʃiːp/',
      meaningB: 'oveja',
      tonguePositionB: 'La lengua se acerca al paladar sin tocarlo, con aire suave continuo.',
    },
    spokenDrill: 'chair, watch, picture',
  },
  {
    id: 'c-dj',
    symbol: 'dʒ',
    category: 'consonants',
    subLabel: 'Africada postalveolar',
    voicing: 'Sonora',
    spanishGuide: '«y/ch» fuerte y vibrante',
    mouthPosition:
      'Coloca la lengua igual que en /tʃ/ («ch»), pero haciendo vibrar con fuerza las cuerdas vocales al soltar el sonido.',
    spanishSpeakerTip:
      'En inglés la «j» NUNCA suena como la «j» española (/x/); siempre suena /dʒ/ («job», «just», «juice»). Diferénciala también de /j/ («yes»).',
    commonSpellings: 'j, g (ante e/i/y), dge',
    examples: [
      {
        word: 'job',
        ipa: '/dʒɑːb/',
        meaning: 'empleo',
        tonguePosition:
          'Presiona la lámina detrás de la encía superior y suéltala vibrando en /dʒ/; enseguida baja y retrae la lengua en /ɑː/ antes de cerrar en /b/.',
      },
      {
        word: 'orange',
        ipa: '/ˈɔːr.ɪndʒ/',
        meaning: 'naranja',
        tonguePosition:
          'Lengua atrás en /ɔː/ y curvada en /r/, relajada en /ɪ/, punta en la encía en /n/ y cierre firme con soltado vibrante detrás de la encía en /dʒ/.',
      },
      {
        word: 'bridge',
        ipa: '/brɪdʒ/',
        meaning: 'puente',
        tonguePosition:
          'Curva la punta atrás en /r/, relaja el frente en /ɪ/ y sube firme la lámina detrás de la encía soltándola con vibración en /dʒ/.',
      },
    ],
    minimalPair: {
      wordA: 'jet',
      ipaA: '/dʒet/',
      meaningA: 'avión jet',
      tonguePositionA: 'La lengua presiona arriba detrás de la encía y explota con voz en /dʒ/.',
      wordB: 'yet',
      ipaB: '/jet/',
      meaningB: 'todavía',
      tonguePositionB: 'El medio de la lengua sube suave al paladar sin tocar ni frenar el aire.',
    },
    spokenDrill: 'job, orange, bridge',
  },

  // --- Nasales (3) ---
  {
    id: 'c-m',
    symbol: 'm',
    category: 'consonants',
    subLabel: 'Nasal bilabial',
    voicing: 'Sonora',
    spanishGuide: '«m» igual al español',
    mouthPosition:
      'Cierra suavemente ambos labios y deja que la voz vibre saliendo por la nariz.',
    spanishSpeakerTip:
      'Es igual al español, incluso al final de palabra («time», «home»): asegúrate de cerrar los labios al final para no convertirla en «n».',
    commonSpellings: 'm, mm, mb (b muda)',
    examples: [
      {
        word: 'man',
        ipa: '/mæn/',
        meaning: 'hombre',
        tonguePosition:
          'Lengua relajada en el fondo durante /m/; al abrir los labios bájala plana tras los dientes inferiores en /æ/ y sube la punta a la encía en /n/.',
      },
      {
        word: 'morning',
        ipa: '/ˈmɔːr.nɪŋ/',
        meaning: 'mañana',
        tonguePosition:
          'Lengua libre en /m/, retraída en /ɔː/ y curvada en /r/; punta en la encía en /n/, relajada en /ɪ/ y dorso trasero al paladar blando en /ŋ/.',
      },
      {
        word: 'time',
        ipa: '/taɪm/',
        meaning: 'tiempo',
        tonguePosition:
          'Punta en la encía en /t/, baja en /a/ y sube al frente en /ɪ/, y finalmente deja la lengua completamente suelta al cerrar los labios en /m/.',
      },
    ],
    spokenDrill: 'man, morning, time',
  },
  {
    id: 'c-n',
    symbol: 'n',
    category: 'consonants',
    subLabel: 'Nasal alveolar',
    voicing: 'Sonora',
    spanishGuide: '«n» en la encía superior',
    mouthPosition:
      'Apoya la punta de la lengua en la encía detrás de los dientes superiores y deja que el sonido resuene por la nariz.',
    spanishSpeakerTip:
      'Muy parecida a la «n» española. Cuida que al final de palabra («sun», «pen») la punta de la lengua toque arriba y no atrás (que sería /ŋ/).',
    commonSpellings: 'n, nn, kn, gn',
    examples: [
      {
        word: 'name',
        ipa: '/neɪm/',
        meaning: 'nombre',
        tonguePosition:
          'Apoya la punta firme en la encía superior resonando por la nariz en /n/, desliza el frente de /e/ a /ɪ/ y relájala al cerrar labios en /m/.',
      },
      {
        word: 'know',
        ipa: '/noʊ/',
        meaning: 'saber',
        tonguePosition:
          'Empieza directo con la punta en la encía en /n/ (la «k» es muda) y luego retrae la lengua a media altura atrás subiendo suave en /oʊ/.',
      },
      {
        word: 'sun',
        ipa: '/sʌn/',
        meaning: 'sol',
        tonguePosition:
          'Punta próxima en /s/, lengua relajada en el centro en /ʌ/ y cierra apoyando la punta claramente en la encía superior (no atrás) en /n/.',
      },
    ],
    minimalPair: {
      wordA: 'sin',
      ipaA: '/sɪn/',
      meaningA: 'pecado',
      tonguePositionA: 'La punta de la lengua toca arriba en la encía detrás de los dientes.',
      wordB: 'sing',
      ipaB: '/sɪŋ/',
      meaningB: 'cantar',
      tonguePositionB: 'La punta queda abajo y la parte posterior sube al paladar blando.',
    },
    spokenDrill: 'name, know, sun',
  },
  {
    id: 'c-ng',
    symbol: 'ŋ',
    category: 'consonants',
    subLabel: 'Nasal velar',
    voicing: 'Sonora',
    spanishGuide: '«ng» nasal atrás (sin «g» dura)',
    mouthPosition:
      'Eleva la parte posterior de la lengua hacia el paladar blando (donde harías una /k/) y deja salir el sonido vibrando por la nariz.',
    spanishSpeakerTip:
      'Es el sonido de la «n» en «banco» o «mango», pero en inglés termina solo así en «-ing» («sing», «going»): NO pronuncies una «g» explosiva al final.',
    commonSpellings: 'ng, n (antes de k/c)',
    examples: [
      {
        word: 'sing',
        ipa: '/sɪŋ/',
        meaning: 'cantar',
        tonguePosition:
          'Punta cerca de la encía en /s/, baja relajada en /ɪ/ y deja la punta abajo mientras subes la parte trasera al paladar blando en /ŋ/.',
      },
      {
        word: 'long',
        ipa: '/lɔːŋ/',
        meaning: 'largo',
        tonguePosition:
          'Punta en la encía en /l/, retrae la lengua en /ɔː/ y eleva el dorso trasero contra el paladar blando dejando resonar /ŋ/ sin golpe final.',
      },
      {
        word: 'think',
        ipa: '/θɪŋk/',
        meaning: 'pensar',
        tonguePosition:
          'Punta entre dientes en /θ/, relajada en /ɪ/, sube la parte posterior al paladar blando resonando en /ŋ/ y suéltala con aire seco en /k/.',
      },
    ],
    minimalPair: {
      wordA: 'sing',
      ipaA: '/sɪŋ/',
      meaningA: 'cantar',
      tonguePositionA: 'Dorso posterior arriba contra el paladar blando; punta descansando abajo.',
      wordB: 'sin',
      ipaB: '/sɪn/',
      meaningB: 'pecado',
      tonguePositionB: 'Punta arriba tocando la encía detrás de los dientes superiores.',
    },
    spokenDrill: 'sing, long, think',
  },

  // --- Líquidas y aproximantes (4) ---
  {
    id: 'c-l',
    symbol: 'l',
    category: 'consonants',
    subLabel: 'Aproximante lateral',
    voicing: 'Sonora',
    spanishGuide: '«l» clara al inicio, más grave al final',
    mouthPosition:
      'Toca la encía superior con la punta de la lengua dejando pasar el aire por los costados; al final de sílaba («ball»), eleva un poco atrás la lengua.',
    spanishSpeakerTip:
      'Al inicio («light») suena casi igual al español. Al final («feel», «milk») suena más profunda («dark L»); evita convertirla en «u» total.',
    commonSpellings: 'l, ll',
    examples: [
      {
        word: 'light',
        ipa: '/laɪt/',
        meaning: 'luz',
        tonguePosition:
          'Apoya la punta fina en la encía superior («L clara») dejando salir el aire por los lados, baja en /a/, sube en /ɪ/ y cierra en /t/.',
      },
      {
        word: 'hello',
        ipa: '/həˈloʊ/',
        meaning: 'hola',
        tonguePosition:
          'Lengua neutra en /hə/, apoya con claridad la punta en la encía superior en /l/ y luego retrae la lengua atrás subiendo en /oʊ/.',
      },
      {
        word: 'feel',
        ipa: '/fiːl/',
        meaning: 'sentir',
        tonguePosition:
          'Frente alto y tenso en /iː/; para la «L oscura» final, baja el medio, eleva la parte posterior y toca suavemente la encía con la punta.',
      },
    ],
    spokenDrill: 'light, hello, feel',
  },
  {
    id: 'c-r',
    symbol: 'r',
    category: 'consonants',
    subLabel: 'Aproximante retrofleja',
    voicing: 'Sonora',
    spanishGuide: '«r» inglesa sin tocar el paladar',
    mouthPosition:
      'Curva suavemente la punta de la lengua hacia atrás en el aire SIN tocar el techo de la boca y redondea apenas los labios.',
    spanishSpeakerTip:
      'Una de las mayores diferencias con el español: la «r» inglesa nunca vibra ni golpea el paladar (no suena como «perro» ni «pero»).',
    commonSpellings: 'r, rr, wr',
    examples: [
      {
        word: 'red',
        ipa: '/red/',
        meaning: 'rojo',
        tonguePosition:
          'Curva la punta hacia atrás suspendida en el aire sin tocar el paladar en /r/, nivela la lengua al frente en /e/ y toca la encía en /d/.',
      },
      {
        word: 'right',
        ipa: '/raɪt/',
        meaning: 'correcto / derecha',
        tonguePosition:
          'Empieza con la punta curvada atrás y bordes pegados a molares superiores en /r/; desciende a /a/, sube en /ɪ/ y apoya la punta en /t/.',
      },
      {
        word: 'around',
        ipa: '/əˈraʊnd/',
        meaning: 'alrededor',
        tonguePosition:
          'Lengua relajada en /ə/, recoge y curva la punta atrás sin golpear el techo en /r/, abre en /aʊ/ y apoya la punta firme en la encía en /nd/.',
      },
    ],
    minimalPair: {
      wordA: 'right',
      ipaA: '/raɪt/',
      meaningA: 'correcto',
      tonguePositionA: 'Punta curvada hacia atrás en el aire sin tocar nunca el paladar.',
      wordB: 'light',
      ipaB: '/laɪt/',
      meaningB: 'luz',
      tonguePositionB: 'Punta tocando con claridad la encía detrás de los dientes superiores.',
    },
    spokenDrill: 'red, right, around',
  },
  {
    id: 'c-w',
    symbol: 'w',
    category: 'consonants',
    subLabel: 'Aproximante labiovelar',
    voicing: 'Sonora',
    spanishGuide: '«u» rápida con labios en círculo',
    mouthPosition:
      'Frunce los labios formando un círculo pequeño como para decir «u» y ábrelos con rapidez hacia la vocal siguiente.',
    spanishSpeakerTip:
      'No agregues una «g» antes («güater»): en «water» o «we» los labios solo hacen un movimiento limpio desde «u» hacia la vocal.',
    commonSpellings: 'w, wh, u (tras q/g)',
    examples: [
      {
        word: 'water',
        ipa: '/ˈwɔː.tər/',
        meaning: 'agua',
        tonguePosition:
          'Eleva atrás en /w/ (sin tocar el paladar para no sonar «g»), baja atrás en /ɔː/, da un toque rápido en la encía (flap /t/) y curva atrás en /ər/.',
      },
      {
        word: 'we',
        ipa: '/wiː/',
        meaning: 'nosotros',
        tonguePosition:
          'Parte trasera alta con labios en círculo para /w/, y en un movimiento ágil desliza la lengua hacia el frente alto y tenso para /iː/.',
      },
      {
        word: 'quick',
        ipa: '/kwɪk/',
        meaning: 'rápido',
        tonguePosition:
          'Dorso atrás en /k/ ya con labios redondos para deslizar a /w/, relaja la lengua al frente en /ɪ/ y vuelve a subir atrás en /k/.',
      },
    ],
    spokenDrill: 'water, we, quick',
  },
  {
    id: 'c-j',
    symbol: 'j',
    category: 'consonants',
    subLabel: 'Aproximante palatal',
    voicing: 'Sonora',
    spanishGuide: '«i» rápida (como en «hielo»)',
    mouthPosition:
      'Eleva la parte media de la lengua cerca del paladar como en una «i» suave y deslízate de inmediato hacia la vocal siguiente sin fricción fuerte.',
    spanishSpeakerTip:
      '¡Ojo con el símbolo IPA /j/! En fonética representa el sonido de la «y» en «yes» o «you», NO el de la «j» de «job» (que es /dʒ/). Evita marcarla demasiado fuerte como «y» dura.',
    commonSpellings: 'y, u (en use/music), ew',
    examples: [
      {
        word: 'yes',
        ipa: '/jes/',
        meaning: 'sí',
        tonguePosition:
          'Sube el medio de la lengua cerca del paladar duro sin fricción fuerte en /j/, bájala a media altura en /e/ y acerca la punta a la encía en /s/.',
      },
      {
        word: 'you',
        ipa: '/juː/',
        meaning: 'tú / ustedes',
        tonguePosition:
          'Eleva suavemente el centro-frente cerca del paladar en /j/ y desplaza la lengua hacia atrás y arriba con labios redondos en /uː/.',
      },
      {
        word: 'music',
        ipa: '/ˈmjuː.zɪk/',
        meaning: 'música',
        tonguePosition:
          'Justo al abrir /m/, sube el medio al paladar en /j/, desliza atrás en /uː/, acerca la punta vibrante en /z/, relaja en /ɪ/ y cierra atrás en /k/.',
      },
    ],
    minimalPair: {
      wordA: 'yet',
      ipaA: '/jet/',
      meaningA: 'todavía',
      tonguePositionA: 'Medio de la lengua sube suave hacia el paladar sin rozar ni bloquear.',
      wordB: 'jet',
      ipaB: '/dʒet/',
      meaningB: 'avión jet',
      tonguePositionB: 'Lámina presiona firme detrás de la encía y se suelta con vibración.',
    },
    spokenDrill: 'yes, you, music',
  },
];
