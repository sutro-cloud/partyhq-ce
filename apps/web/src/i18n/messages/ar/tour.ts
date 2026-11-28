import type { Catalog } from '../en/index.ts';

export const tour: Catalog['tour'] = {
  heading: 'شارك من هاتفك',
  phoneFrameTitle: 'التطبيق على هاتف أحد الضيوف',
  steps: {
    join: {
      title: 'انضم إلى الحفلة',
      caption: (info: { address: string | null; room: string | null; pickName: boolean }) =>
        `${info.address ? `افتح ${info.address} على هاتفك` : 'افتح اللعبة على هاتفك'}، واكتب اسم الغرفة${info.room ? ` (${info.room})` : ''}، ثم ${info.pickName ? 'اختر اسمك' : 'اكتب اسم المستخدم'} والرمز السري.`,
    },
    react: {
      title: 'تفاعل على التلفاز',
      caption: 'اضغط على وجه في الرئيسية فتظهر شخصيتك هنا على التلفاز. اكتب بضع كلمات أولًا وستهتف بها شخصيتك.',
    },
    games: {
      title: 'اكتشف الألعاب',
      caption: 'تبويب الألعاب فيه كل الألعاب: من يلعب، وكيف تُلعب، والفيديو الذي يشرحها.',
    },
    scores: {
      title: 'تابع النتائج',
      caption: 'تعرض النتائج نقاط كل فريق ومن يتصدّر، وتتحدّث بعد كل لعبة.',
    },
    celebrate: {
      title: 'اصنع احتفالًا خارقًا',
      caption: 'صِف مشهدًا، واختر شخصية أو شخصيتين، ويصنع الذكاء الاصطناعي فيديو قصيرًا من بطولتهما. وعندما يجهز، أرسله إلى التلفاز.',
    },
  },
  shout: {
    forTeam: (team: string) => `هيّا يا ${team}!`,
    noTeam: 'أجمل حفلة على الإطلاق!',
  },
  examples: {
    solo: { label: 'شخصية واحدة', prompt: 'سلمى ترقص فوق فطيرة اليقطين' },
    duo: { label: 'شخصيتان', prompt: 'داريو يستفز جواد لأنه فاز في قلب الزجاجة' },
  },
  exampleVideoLabel: (prompt: string) => `مثال على احتفال خارق: ${prompt}`,
  phone: {
    lookAtTv: 'انظر إلى التلفاز',
    lookAtTvHint: 'يعرض كيفية استخدام التطبيق، لمسة بلمسة.',
  },
};
