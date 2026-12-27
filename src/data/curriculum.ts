import type {
  CefrLevel,
  GeminiPrebuiltVoice,
  LanguageCode,
  LanguageProfile,
  PhraseEntry,
  PracticeSessionRecord,
  Scenario,
  VoiceAccent,
  VoiceName,
  VoiceProfile,
} from '../types/language';

export const GEMINI_PREBUILT_VOICES: {
  id: GeminiPrebuiltVoice;
  label: string;
  tone: 'female' | 'male';
  summary: string;
}[] = [
  { id: 'Kore', label: 'Kore (Femenina clara)', tone: 'female', summary: 'Firme, cálida y muy nítida para estudio' },
  { id: 'Zephyr', label: 'Zephyr (Femenina suave)', tone: 'female', summary: 'Tono ligero y natural para conversaciones' },
  { id: 'Puck', label: 'Puck (Masculina dinámica)', tone: 'male', summary: 'Voz ágil y expresiva de ritmo natural' },
  { id: 'Charon', label: 'Charon (Masculina serena)', tone: 'male', summary: 'Grave y pausada, ideal para explicaciones' },
  { id: 'Fenrir', label: 'Fenrir (Masculina firme)', tone: 'male', summary: 'Clara y con buena proyección consonántica' },
];

export const VOICE_ACCENT_PRESETS: Record<
  VoiceAccent,
  { label: string; shortTag: string; language: LanguageCode; defaultStyle: string }
> = {
  'en-US': {
    label: 'Inglés americano (US)',
    shortTag: 'US',
    language: 'en',
    defaultStyle:
      'Speak with an authentic, natural General American English (US) accent, crystal-clear articulation, rhotic American vowels, and natural warmth.',
  },
  'en-GB': {
    label: 'Inglés británico (UK)',
    shortTag: 'UK',
    language: 'en',
    defaultStyle:
      'Speak with an authentic, natural British English (UK, London / Modern Received Pronunciation) accent, non-rhotic British vowels, and crisp intonation.',
  },
  'es-MX': {
    label: 'Español latinoamericano (LATAM)',
    shortTag: 'LATAM',
    language: 'es',
    defaultStyle:
      'Speak in warm, crystal-clear native Latin American Spanish with natural rhythm and clear articulation so every syllable is easy to hear.',
  },
  'es-ES': {
    label: 'Español de España (ES)',
    shortTag: 'ES',
    language: 'es',
    defaultStyle:
      'Speak in natural, crystal-clear Peninsular Spanish (Spain) with authentic articulation and steady conversational rhythm.',
  },
};

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    id: 'Kore',
    apiVoiceName: 'Kore',
    language: 'en',
    accent: 'en-US',
    engineMode: 'hybrid',
    label: 'Kore US · Inglés americano',
    shortLabel: 'Kore US',
    description: 'Voz femenina clara con acento inglés americano (US), ideal para conversaciones y fonética.',
    tone: 'female',
    stylePrompt:
      'Speak with an authentic, natural General American English (US) accent, crystal-clear articulation, rhotic American vowels, and bright warmth so every syllable is easy to hear.',
    isCustom: false,
  },
];

export const VOICE_BY_ID: Record<VoiceName, VoiceProfile> = VOICE_PROFILES.reduce(
  (acc, profile) => {
    acc[profile.id as VoiceName] = profile;
    return acc;
  },
  {} as Record<VoiceName, VoiceProfile>,
);

export const CEFR_LEVELS: { code: CefrLevel; label: string; description: string }[] = [
  { code: 'A1', label: 'A1 Principiante', description: 'Frases cortas, ritmo pausado y vocabulario esencial' },
  { code: 'A2', label: 'A2 Elemental', description: 'Rutinas simples, oraciones claras y preguntas guiadas' },
  { code: 'B1', label: 'B1 Intermedio', description: 'Ritmo cotidiano natural, opiniones e historias conectadas' },
  { code: 'B2', label: 'B2 Intermedio alto', description: 'Fluidez, expresiones idiomáticas y conversación espontánea' },
  { code: 'C1', label: 'C1 Avanzado', description: 'Registro nativo, matices culturales y argumentación' },
];

export const LANGUAGES: LanguageProfile[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'Solo inglés',
    regionLabel: 'Inglés · Apoyo ES',
    partnerName: 'Maya',
    partnerRole: 'Compañera de inglés',
    voiceName: 'Kore',
    sampleGreeting: 'Good morning! What are you in the mood for today?',
    sampleGreetingEn: '¡Buenos días! ¿Qué te apetece tomar hoy?',
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Solo español',
    regionLabel: 'Español · Apoyo EN',
    partnerName: 'Lucía',
    partnerRole: 'Compañera de español',
    voiceName: 'Kore',
    sampleGreeting: '¡Buenos días! ¿Qué te apetece tomar hoy?',
    sampleGreetingEn: 'Good morning! What are you in the mood for today?',
  },
];

export const LANGUAGE_BY_CODE: Record<LanguageCode, LanguageProfile> = LANGUAGES.reduce(
  (acc, lang) => {
    acc[lang.code] = lang;
    return acc;
  },
  {} as Record<LanguageCode, LanguageProfile>,
);

export const SCENARIOS: Scenario[] = [
  {
    id: 'morning-cafe',
    title: 'Barra de café por la mañana',
    category: 'Cotidiano',
    recommendedLevel: 'A2',
    estimatedMinutes: 6,
    summary: 'Pide un café con tus preferencias, pregunta por la repostería del día y solicita la cuenta con amabilidad.',
    settingPrompt:
      'You are a friendly neighborhood barista working the morning rush at an independent espresso bar. Keep replies warm, brisk, and realistic.',
    partnerPersona: 'Barista',
    voiceName: 'Kore',
    voiceStyle: 'Warm, upbeat, crystal-clear neighborhood barista with crisp articulation.',
    imageUrl: '/src/assets/images/scenario_cafe_1795482866713.jpg',
    goals: [
      { id: 'cafe-1', label: 'Pedir una bebida con una preferencia específica', keywords: ['café', 'coffee', 'leche', 'oat', 'milk', 'latte', 'espresso', 'tea', 'cappuccino', 'té', 'avena', 'almendra'] },
      { id: 'cafe-2', label: 'Preguntar por un pastel o recomendación del día', keywords: ['recomienda', 'recommend', 'croissant', 'pastel', 'pastry', 'muffin', 'suggestion', 'dulce', 'pan'] },
      { id: 'cafe-3', label: 'Pedir la cuenta o preguntar cómo pagar', keywords: ['cuenta', 'pagar', 'bill', 'check', 'pay', 'card', 'tarjeta', 'efectivo', 'cash'] },
    ],
    openingLines: {
      en: {
        text: 'Good morning! Welcome in. We just pulled warm almond croissants from the oven and brewed a smooth Colombian pour-over. What can I get started for you?',
        translation: '¡Buenos días! Bienvenido. Acabamos de sacar croissants de almendra calientes del horno y preparamos un café colombiano muy suave. ¿Qué te preparo?',
      },
      es: {
        text: '¡Buenos días! Bienvenido. Hoy tenemos croissants recién salidos del horno y un espresso de Colombia muy suave. ¿Qué te pongo?',
        translation: 'Good morning! Welcome. Today we have croissants fresh out of the oven and a very smooth Colombian espresso. What can I get you?',
      },
    },
  },
  {
    id: 'first-greetings-a1',
    title: 'Primer encuentro: saludos y presentaciones',
    category: 'Social',
    recommendedLevel: 'A1',
    estimatedMinutes: 5,
    summary:
      'Empieza desde cero saludando, diciendo tu nombre, de dónde eres y algo sencillo que te gusta hacer con frases cortas y claras.',
    settingPrompt:
      'You are a warm, patient neighbor meeting an absolute beginner (CEFR A1) for the very first time at a sunny park table. Use only very short, simple 5-8 word sentences, high-frequency everyday words, and one easy question at a time about their name, where they are from, and simple things they like.',
    partnerPersona: 'Vecina amable',
    voiceName: 'Kore',
    voiceStyle:
      'Warm, patient, crystal-clear voice speaking slightly slower for an A1 absolute beginner so every word is effortless to understand.',
    imageUrl: '/src/assets/images/scenario_park_greetings_1795564975996.jpg',
    goals: [
      {
        id: 'a1-1',
        label: 'Saludar y decir tu nombre',
        keywords: [
          'hello',
          'hi',
          'hola',
          'name',
          'nombre',
          'me llamo',
          'soy',
          'i am',
          "i'm",
          'good morning',
          'buenos días',
        ],
      },
      {
        id: 'a1-2',
        label: 'Decir de dónde eres o dónde vives',
        keywords: [
          'from',
          'soy de',
          'live',
          'vivo',
          'city',
          'ciudad',
          'country',
          'país',
          'mexico',
          'méxico',
          'colombia',
          'spain',
          'españa',
          'argentina',
          'chile',
          'peru',
          'perú',
          'london',
        ],
      },
      {
        id: 'a1-3',
        label: 'Contar algo sencillo que te gusta hacer',
        keywords: [
          'like',
          'love',
          'gusta',
          'encanta',
          'music',
          'música',
          'coffee',
          'café',
          'read',
          'leer',
          'walk',
          'caminar',
          'cook',
          'cocinar',
          'movies',
          'películas',
          'travel',
          'viajar',
          'sports',
          'deporte',
        ],
      },
    ],
    openingLines: {
      en: {
        text: 'Hello! Nice to meet you. My name is Maya. What is your name?',
        translation: '¡Hola! Mucho gusto. Me llamo Maya. ¿Cómo te llamas?',
      },
      es: {
        text: '¡Hola! Mucho gusto. Me llamo Lucía. ¿Cómo te llamas?',
        translation: 'Hello! Nice to meet you. My name is Lucía. What is your name?',
      },
    },
  },
  {
    id: 'farmers-market',
    title: 'Mercado de productores de fin de semana',
    category: 'Viajes',
    recommendedLevel: 'B1',
    estimatedMinutes: 7,
    summary: 'Pregunta por la madurez de la fruta de temporada, especifica cantidades y pide un consejo sencillo para cocinarla.',
    settingPrompt:
      'You run a family produce stall at an open-air Saturday market. You love sharing how to pick ripe fruit and simple recipes.',
    partnerPersona: 'Vendedor local',
    voiceName: 'Kore',
    voiceStyle: 'Friendly, lively farmers market vendor speaking clearly and enthusiastically.',
    imageUrl: '/src/assets/images/scenario_market_1795482866281.jpg',
    goals: [
      { id: 'mkt-1', label: 'Preguntar por la frescura o madurez del producto', keywords: ['fresco', 'maduro', 'ripe', 'fresh', 'sweet', 'season', 'dulce', 'temporada'] },
      { id: 'mkt-2', label: 'Indicar una cantidad o peso específico', keywords: ['kilo', 'pound', 'half', 'two', 'three', 'bag', 'medio', 'gramos', 'dos', 'tres', 'bolsa'] },
      { id: 'mkt-3', label: 'Preguntar cómo preparar un ingrediente', keywords: ['cocinar', 'preparar', 'receta', 'cook', 'recipe', 'prepare', 'ensalada', 'salad'] },
    ],
    openingLines: {
      en: {
        text: 'Hey there, welcome to the stand! These blood oranges and bunches of sweet basil were picked early this morning. Are you cooking something special this weekend?',
        translation: '¡Hola, bienvenido al puesto! Estas naranjas rojas y los ramos de albahaca se recogieron esta mañana temprano. ¿Vas a cocinar algo especial este fin de semana?',
      },
      es: {
        text: '¡Hola! Pasa, pasa. Acabamos de traer estas naranjas y albahaca fresca de la huerta esta mañana. ¿Buscas algo especial para cocinar?',
        translation: 'Hello! Come right over. We just brought these oranges and fresh basil from the orchard this morning. Looking for anything special to cook?',
      },
    },
  },
  {
    id: 'studio-onboarding',
    title: 'Primera mañana en un nuevo equipo',
    category: 'Trabajo',
    recommendedLevel: 'B2',
    estimatedMinutes: 8,
    summary: 'Presenta tu experiencia previa a un compañero, pregunta por las rutinas del equipo y aclara tus prioridades iniciales.',
    settingPrompt:
      'You are a welcoming senior colleague onboarding the learner on their first day at an international architecture and product studio.',
    partnerPersona: 'Colega senior',
    voiceName: 'Kore',
    voiceStyle: 'Welcoming, articulate studio colleague speaking with a natural General American English (US) accent and clear cadence.',
    imageUrl: '/src/assets/images/scenario_studio_1795482865623.jpg',
    goals: [
      { id: 'wrk-1', label: 'Resumir tu rol o experiencia previa', keywords: ['trabajé', 'experiencia', 'proyecto', 'worked', 'experience', 'background', 'project', 'rol', 'role'] },
      { id: 'wrk-2', label: 'Preguntar por las reuniones o rutinas del equipo', keywords: ['reunión', 'equipo', 'rutina', 'schedule', 'routine', 'standup', 'meeting', 'team', 'horario'] },
      { id: 'wrk-3', label: 'Confirmar la primera tarea prioritaria', keywords: ['prioridad', 'empezar', 'primero', 'priority', 'first', 'focus', 'start', 'tarea', 'task'] },
    ],
    openingLines: {
      en: {
        text: 'Welcome to the studio! It is great to finally have you on the team. Before I walk you through our current projects, tell me a little about what you worked on before joining us.',
        translation: '¡Bienvenido al estudio! Qué alegría tenerte por fin en el equipo. Antes de mostrarte los proyectos actuales, cuéntame un poco en qué trabajabas antes de unirte.',
      },
      es: {
        text: '¡Qué alegría tenerte por fin en el estudio! Siéntate donde te sientas más cómodo. Antes de enseñarte los proyectos, cuéntame un poco de tu experiencia anterior.',
        translation: 'So glad to finally have you at the studio! Sit wherever you feel most comfortable. Before I show you the projects, tell me a bit about your previous experience.',
      },
    },
  },
  {
    id: 'bistro-catchup',
    title: 'Cena con una vieja amistad',
    category: 'Social',
    recommendedLevel: 'B1',
    estimatedMinutes: 8,
    summary: 'Ponte al día durante la cena, comparte una anécdota reciente en pasado y propón un plan para el fin de semana.',
    settingPrompt:
      'You are an old friend meeting the learner at a cozy window table for dinner after a year apart. Be warm, curious, and conversational.',
    partnerPersona: 'Amistad cercana',
    voiceName: 'Kore',
    voiceStyle: 'Warm, relaxed, clear-voiced close friend catching up over dinner.',
    imageUrl: '/src/assets/images/scenario_dinner_1795482864704.jpg',
    goals: [
      { id: 'din-1', label: 'Contar una novedad usando tiempo pasado', keywords: ['fui', 'estuve', 'cambié', 'viajé', 'went', 'traveled', 'moved', 'started', 'finished', 'empecé'] },
      { id: 'din-2', label: 'Preguntar a tu amistad cómo le ha ido', keywords: ['y tú', 'qué tal', 'cómo te', 'how about you', 'what about you', 'how have you', 'been up to'] },
      { id: 'din-3', label: 'Proponer un plan para el próximo fin de semana', keywords: ['sábado', 'domingo', 'fin de semana', 'weekend', 'saturday', 'sunday', 'hike', 'plan'] },
    ],
    openingLines: {
      en: {
        text: 'It is so good to see you! I cannot believe it has been almost a year since we last caught up. This window table is perfect—tell me, what has been new with you lately?',
        translation: '¡Qué gusto verte! No puedo creer que haya pasado casi un año desde la última vez que nos pusimos al día. Esta mesa junto a la ventana es perfecta; cuéntame, ¿qué hay de nuevo en tu vida últimamente?',
      },
      es: {
        text: '¡Por fin nos vemos! Hace casi un año desde la última vez. Me encanta este sitio junto a la ventana. Cuéntame, ¿cómo han sido estos últimos meses para ti?',
        translation: 'We finally meet again! It has been almost a year since last time. I love this spot by the window. Tell me, how have these last few months been for you?',
      },
    },
  },
  {
    id: 'boutique-checkin',
    title: 'Check-in en hotel y consejos del barrio',
    category: 'Viajes',
    recommendedLevel: 'A1',
    estimatedMinutes: 5,
    summary: 'Confirma tu reserva, pregunta por el horario del desayuno o el Wi-Fi y pide una recomendación para caminar por la zona.',
    settingPrompt:
      'You are the front-desk host at a small neighborhood boutique hotel. Speak clearly and helpfully with practical local knowledge.',
    partnerPersona: 'Recepcionista',
    voiceName: 'Kore',
    voiceStyle: 'Polite, helpful boutique hotel host speaking clearly with a natural General American English (US) accent.',
    imageUrl: '/src/assets/images/scenario_cafe_1795482866713.jpg',
    goals: [
      { id: 'hot-1', label: 'Confirmar tu nombre de reserva o noches', keywords: ['reserva', 'noches', 'nombre', 'reservation', 'booking', 'nights', 'under the name'] },
      { id: 'hot-2', label: 'Preguntar por el desayuno o la clave de Wi-Fi', keywords: ['desayuno', 'hora', 'wifi', 'breakfast', 'wi-fi', 'morning', 'clave', 'password'] },
      { id: 'hot-3', label: 'Pedir una recomendación local cercana', keywords: ['cerca', 'recomienda', 'barrio', 'nearby', 'recommend', 'neighborhood', 'walk', 'dinner'] },
    ],
    openingLines: {
      en: {
        text: 'Good afternoon and welcome to the hotel! Do you have a reservation with us today? Just let me know the name it is under and I will get you checked in.',
        translation: '¡Buenas tardes y bienvenido al hotel! ¿Tienes una reserva con nosotros hoy? Dime a qué nombre está y te hago el check-in enseguida.',
      },
      es: {
        text: 'Buenas tardes y bienvenido al hotel. ¿Tienes una reserva con nosotros? Con mucho gusto te ayudo con el check-in.',
        translation: 'Good afternoon and welcome to the hotel. Do you have a reservation with us? I am happy to help you check in.',
      },
    },
  },
  {
    id: 'interview-prep',
    title: 'Entrevista laboral estructurada',
    category: 'Trabajo',
    recommendedLevel: 'C1',
    estimatedMinutes: 10,
    summary: 'Explica una decisión compleja que lideraste, responde preguntas de seguimiento con claridad y haz una pregunta al entrevistador.',
    settingPrompt:
      'You are a thoughtful hiring manager conducting a realistic, respectful conversation for a senior role. Ask clear follow-up questions.',
    partnerPersona: 'Entrevistador',
    voiceName: 'Kore',
    voiceStyle: 'Confident, respectful hiring manager speaking with crisp General American English (US) diction.',
    imageUrl: '/src/assets/images/scenario_studio_1795482865623.jpg',
    goals: [
      { id: 'int-1', label: 'Describir un reto y tu forma de abordarlo', keywords: ['reto', 'decisión', 'solución', 'challenge', 'decision', 'approach', 'solved'] },
      { id: 'int-2', label: 'Mencionar un resultado concreto', keywords: ['resultado', 'mejoró', 'logramos', 'result', 'outcome', 'improved', 'reduced', 'increased'] },
      { id: 'int-3', label: 'Hacer una buena pregunta sobre el equipo', keywords: ['pregunta', 'objetivo', 'próximo', 'question', 'roadmap', 'goal', 'team', 'next quarter'] },
    ],
    openingLines: {
      en: {
        text: 'Thanks for making time to speak with us today. Your background stood out right away. To get started, could you walk me through a tough decision you led on a recent project?',
        translation: 'Gracias por sacar tiempo para hablar con nosotros hoy. Tu trayectoria llamó nuestra atención de inmediato. Para empezar, ¿podrías contarme sobre una decisión difícil que lideraste en un proyecto reciente?',
      },
      es: {
        text: 'Gracias por sacar tiempo hoy. Me interesó mucho tu trayectoria. Para empezar, ¿podrías contarme sobre una decisión difícil que tomaste en un proyecto reciente?',
        translation: 'Thank you for making time today. Your background really caught my interest. To start, could you tell me about a difficult decision you made on a recent project?',
      },
    },
  },
];

export const SEED_PHRASES: PhraseEntry[] = [
  {
    id: 'seed-en-0',
    language: 'en',
    term: 'Could I get an oat milk latte, please?',
    translation: '¿Me podrías preparar un café con leche de avena, por favor?',
    example: 'Good morning! Could I get an oat milk latte, please?',
    contextTitle: 'Barra de café por la mañana',
    mastered: true,
    savedAt: '2026-11-23T16:00:00.000Z',
  },
  {
    id: 'seed-en-1',
    language: 'en',
    term: 'What have you been up to lately?',
    translation: '¿Qué has estado haciendo últimamente?',
    example: 'It has been ages! What have you been up to lately?',
    contextTitle: 'Cena con una vieja amistad',
    mastered: false,
    savedAt: '2026-11-23T15:10:00.000Z',
  },
  {
    id: 'seed-en-2',
    language: 'en',
    term: 'What pastry do you recommend today?',
    translation: '¿Qué pastel o repostería me recomiendas hoy?',
    example: 'Everything looks fresh—what pastry do you recommend today?',
    contextTitle: 'Barra de café por la mañana',
    mastered: true,
    savedAt: '2026-11-22T10:15:00.000Z',
  },
  {
    id: 'seed-es-1',
    language: 'es',
    term: '¿Me podrías recomendar algo suave?',
    translation: 'Could you recommend something mild?',
    example: 'Es mi primera vez aquí, ¿me podrías recomendar algo suave?',
    contextTitle: 'Barra de café por la mañana',
    mastered: true,
    savedAt: '2026-11-20T09:15:00.000Z',
  },
  {
    id: 'seed-es-2',
    language: 'es',
    term: '¿Cuánto sería todo?',
    translation: 'How much would everything be?',
    example: 'Con medio kilo de naranjas está bien, ¿cuánto sería todo?',
    contextTitle: 'Mercado de productores de fin de semana',
    mastered: false,
    savedAt: '2026-11-21T11:30:00.000Z',
  },
];

function daysAgoIso(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  return d.toISOString();
}

export const SEED_SESSIONS: PracticeSessionRecord[] = [
  {
    id: 'sess-seed-1',
    dateIso: daysAgoIso(0),
    language: 'en',
    level: 'B1',
    scenarioTitle: 'Barra de café por la mañana',
    durationSeconds: 420,
    learnerTurns: 9,
    goalsCompleted: 3,
    goalsTotal: 3,
    reviewSummary:
      'Conversación fluida en inglés al pedir bebidas personalizadas y preguntar por recomendaciones del día.',
    takeaways: [
      {
        point: 'Usa "Could I get..." para pedir bebidas o comida con cortesía en inglés',
        example: 'Could I get an oat milk latte, please?',
      },
      {
        point: 'Incluye el auxiliar "do" en preguntas en presente simple',
        example: 'What pastry do you recommend today?',
      },
    ],
  },
  {
    id: 'sess-seed-2',
    dateIso: daysAgoIso(1),
    language: 'es',
    level: 'A2',
    scenarioTitle: 'Cena con una vieja amistad',
    durationSeconds: 310,
    learnerTurns: 7,
    goalsCompleted: 2,
    goalsTotal: 3,
    reviewSummary:
      'Buen uso del pasado en español al contar novedades recientes y proponer planes para el fin de semana.',
    takeaways: [
      {
        point: 'Usa "hace + tiempo + que" para hablar de reencuentros en español',
        example: 'Hace casi un año que no nos veíamos.',
      },
    ],
  },
];
