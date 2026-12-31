export type RoomId =
  | 'room-01'
  | 'room-02'
  | 'room-03'
  | 'room-04'
  | 'room-05'
  | 'room-06'
  | 'room-07';

export interface RoomMetadata {
  id: RoomId;
  number: string;
  title: string;
  subtitle: string;
  description: string;
  curatorPrompt: string;
  accentColor: string;
  doorGlow: string;
}

export interface ArabicDeclaration {
  number: string;
  title: string;
  body: string;
  isClimax?: boolean;
}

export interface ExhibitItem {
  id: string;
  roomId: RoomId | 'secret';
  title: string;
  subtitle?: string;
  story: string;
  imageData?: string;
  displayOrder: number;
  isPlaceholder?: boolean;
  updatedAt?: string;
}

export interface TimeCapsule {
  id: string;
  title: string;
  occasion?: string;
  unlockDate: string;
  unlocked: boolean;
  message: string | null;
  sealLabel?: string;
}

export interface SecretExhibitionPayload {
  poemTitle: string;
  poemSubtitle: string;
  poemVerses: string[];
  poemSignature: string;
  videoRevealLead: string;
  videoUrl: string;
  videoCaption: string;
  letterTitle: string;
  letterBody: string;
  finalSurpriseTitle: string;
  finalSurpriseBody: string;
  exhibits: ExhibitItem[];
}

export const ROOMS: RoomMetadata[] = [
  {
    id: 'room-01',
    number: '01',
    title: 'The Beginning',
    subtitle: 'First Light & First Words',
    description:
      'Your first memories, first conversations, and the quiet sparks that turned two lives into one story.',
    curatorPrompt:
      'Add your earliest photos, screenshots, or dates in the Curator Studio to replace any gallery placeholder.',
    accentColor: '#E8C589',
    doorGlow: '#f2cf8d',
  },
  {
    id: 'room-02',
    number: '02',
    title: 'The Photographs',
    subtitle: 'Every Picture Has a Story',
    description:
      'A gallery of moments frozen in time. Select any frame to uncover the exact memory of that day.',
    curatorPrompt:
      'Upload your favorite photographs of Maroua and you together — each frame reveals the story behind the lens.',
    accentColor: '#D4B483',
    doorGlow: '#e8c589',
  },
  {
    id: 'room-03',
    number: '03',
    title: 'The Little Things',
    subtitle: 'عشرة أشياء أحبّها فيكِ يا مروتي',
    description:
      'Her smile, her eyes, her light, her voice, and the quiet truth that she is home.',
    curatorPrompt:
      'An intimate Arabic gallery celebrating the ten things loved most about Maroua — culminating in the tenth declaration.',
    accentColor: '#E5B299',
    doorGlow: '#f0bfa8',
  },
  {
    id: 'room-04',
    number: '04',
    title: 'The Difficult Days',
    subtitle: 'Mended in Gold · Kintsugi',
    description:
      'The storms weathered side by side, and every reason you kept choosing each other without hesitation.',
    curatorPrompt:
      'Honoring resilience: document the hard chapters you overcame together and what they taught you.',
    accentColor: '#C9A86A',
    doorGlow: '#d7b476',
  },
  {
    id: 'room-05',
    number: '05',
    title: 'The Future',
    subtitle: 'Blueprints of Tomorrow',
    description:
      'Your dream home, wedding horizons, journeys across the world, and everything waiting to be lived together.',
    curatorPrompt:
      'Pin future destinations, home dreams, and milestones you cannot wait to experience with Maroua.',
    accentColor: '#A9C2D9',
    doorGlow: '#b8d3eb',
  },
  {
    id: 'room-06',
    number: '06',
    title: 'Time Capsules',
    subtitle: 'Sealed for 2027',
    description:
      'Letters sealed beneath glass that unlock on special dates throughout 2027.',
    curatorPrompt:
      'Schedule messages for birthdays, anniversaries, and quiet nights throughout 2027.',
    accentColor: '#C96A6B',
    doorGlow: '#df8283',
  },
  {
    id: 'room-07',
    number: '07',
    title: 'The Unfinished Story',
    subtitle: 'Pedestals Awaiting Tomorrow',
    description:
      'An open, luminous wing reserved for the memories not yet lived — and promises written together.',
    curatorPrompt:
      'Leave a new keepsake wish or future promise right inside this gallery.',
    accentColor: '#F7F1E5',
    doorGlow: '#fff4de',
  },
];

export const ROOM_THREE_ARABIC_HEADER = {
  title: 'عشرة أشياء أحبّها فيكِ يا مروتي',
  subtitle: 'أحبّكِ بكلّكِ',
  tagline: 'عشرة أشياء... وعشرة آلاف سبب لا تكفي لوصفكِ',
  epilogueTitle: 'ولو سألتِني عن الحادي عشر؟',
  epilogueLines: [
    'فهو أنّني أحبّكِ.',
    'وأنّ كلّ ما فيكِ يستحقّ الحبّ، إلى ما لا نهاية.',
  ],
};

export const ROOM_THREE_DECLARATIONS: ArabicDeclaration[] = [
  {
    number: '01',
    title: 'أحبّ ابتسامتكِ',
    body: 'لأنّها وحدها قادرة على أن تجعل يومي جميلاً، وأن تبدّد من قلبي ما أثقلته به الحياة. ابتسامتكِ ليست مجرّد ابتسامة، إنّها فرحٌ أعرف طريقه.',
  },
  {
    number: '02',
    title: 'أحبّ عينيكِ',
    body: 'لأنّني كلّما تأمّلتهما شعرتُ أنّ في هذا العالم مكاناً خُلق لي وحدي، مكاناً أجد فيه الطمأنينة والحنان وكلّ ما أبحث عنه.',
  },
  {
    number: '03',
    title: 'أحبّ وجهكِ',
    body: 'أحبّ ملامحكِ كلّها، تفاصيلكِ التي لا تشبه أحداً، وأحبّ أن أراكِ في كلّ مرّة وكأنّني أراكِ للمرّة الأولى.',
  },
  {
    number: '04',
    title: 'أحبّ نوركِ',
    body: 'ذلك النور الذي تحملينه دون أن تشعري، والذي يجعل حضوركِ مختلفاً، ويجعل أبسط اللحظات بقربكِ أجمل من كلّ ما قد تمنحه لي الدنيا.',
  },
  {
    number: '05',
    title: 'أحبّ روحكِ',
    body: 'أحبّ ما في داخلكِ، رِقّتكِ، عفويتكِ، إحساسكِ، وكلّ ما يجعلكِ أنتِ. أحبّ الإنسانة التي أنتِ عليها، لا صورةً أتخيّلها عنكِ.',
  },
  {
    number: '06',
    title: 'أحبّ صوتكِ',
    body: 'لأنّ لصوتكِ مكاناً خاصّاً في قلبي، ولأنّ سماعه يطمئنّني، حتى وإن لم تقولي سوى أبسط الكلمات.',
  },
  {
    number: '07',
    title: 'أحبّ تفاصيلكِ الصغيرة',
    body: 'ضحكتكِ، طريقة كلامكِ، حركاتكِ، تعابير وجهكِ، وحتى الأشياء التي قد لا تنتبهين إليها. كلّها تفاصيل أحفظها بحبّ.',
  },
  {
    number: '08',
    title: 'أحبّ أنّكِ موطني',
    body: 'معكِ لا أشعر أنّني بحاجة إلى البحث عن مكان أنتمي إليه. أنتِ بيتي حين أتعب، وأماني حين أخاف، وراحتي حين تضيق بي الحياة.',
  },
  {
    number: '09',
    title: 'أحبّ شعوري معكِ',
    body: 'أحبّ أنّني أستطيع أن أكون أنا بقربكِ، دون تكلّف أو تصنّع. أحبّ أنّكِ حبيبتي وصديقتي ورفيقة عمري وكلّ الأشياء الجميلة في أيّامي.',
  },
  {
    number: '10',
    title: 'أحبّكِ أنتِ... بكلّكِ',
    body: 'وهذه ليست مجرّد نقطة أخيرة، بل هي الحقيقة التي تجمع كلّ ما سبق. أحبّكِ كما أنتِ، بكلّ ملامحكِ وصفاتكِ وتفاصيلكِ. أحبّكِ حبّاً لم أعرف قبلكِ أنّ قلبي قادرٌ على أن يمنحه لأحد. ولو خُيّرتُ بين كلّ جمال الدنيا وبينكِ، لاخترتُكِ، لأنّكِ بالنسبة إليّ لستِ شيئاً جميلاً في هذا العالم، بل أنتِ عالمي كلّه.',
    isClimax: true,
  },
];

export const SECRET_POEM_CONTENT = {
  title: 'إلى مروتي',
  subtitle: 'قصيدة في امرأة اختارها القلب عمراً',
  verses: [
    'يا مَنْ سَكَنْتِ القلبَ دونَ استئذانِ',
    'وأضأتِ عُمْري مثلَ فجرٍ دانِ',
    'يا زهرةً فاقتْ جميعَ حدائقٍ',
    'يا بهجةَ الأيامِ والأزمانِ',
    'أنتِ الجمالُ إذا تجلّى نورهُ',
    'وأنتِ قصيدُ الحبِّ في وجداني',
    'إن أقبلتْ عيناكِ أشرقَ موطني',
    'وتفتّحتْ في مهجتي بستاني',
    'أهواكِ حبّاً كلّما مرّتْ بهِ',
    'الأيامُ زادَ تألّقاً وحنانِ',
    'وأراكِ في أحلامِ عمري كلّها',
    'رفيقةَ دربي، بهجةَ الأوطانِ',
    'سأظلُّ أكتبُ في هواكِ قصائدي',
    'حتى يغيبَ العمرُ في شطآنِ',
    'وأظلُّ أختارُ ابتسامكِ موطناً',
    'وأظلُّ أحملُ حبَّكِ في وجداني',
    'فإذا سألوا عن أجملِ أقداري',
    'قلتُ: هيَ مروى... وكلُّ حياتي.',
  ],
  signature: 'من رجلٍ يرى فيكِ أجملَ حكاياته.',
  videoRevealLead: 'والآن... هناك شيء آخر أعددته لكِ، أريدكِ أن تسمعيه بصوتي.',
};
