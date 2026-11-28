import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('ar');

export const avatar: Catalog['avatar'] = {
  photo: 'الصورة',
  avatar: 'الصورة الرمزية',
  drawing: 'جارٍ الرسم…',
  retakePhoto: 'التقط الصورة من جديد أو استبدلها',
  takePhoto: 'التقط صورة أو ارفع واحدة',
  photoHint: 'الوجه الواضح في إضاءة جيدة يعطي أفضل نتيجة.',
  fixLabel: 'هل من شيء يُصحَّح؟ (اختياري)',
  fixHint: 'يُقال للذكاء الاصطناعي لهذا الرسم فقط.',
  fixPlaceholder: 'عيناها خضراوان',
  drawingAvatar: 'جارٍ رسم الصورة الرمزية…',
  redraw: 'أعد رسم الصورة الرمزية بالذكاء الاصطناعي',
  generate: 'أنشئ صورة رمزية بالذكاء الاصطناعي',
  aiOffHost: 'الصور الرمزية بالذكاء الاصطناعي متوقفة. أضف OPENAI_API_KEY أو GEMINI_API_KEY إلى ملف .env وأعد تشغيل الخادم. ما زال بإمكانك رفع صورة رمزية جاهزة أدناه.',
  aiOffPlayer: 'فنان الذكاء الاصطناعي في إجازة الليلة. ما زال بإمكانك رفع صورة لتكون شخصيتك أدناه.',
  needPhotoHost: 'ارفع صورة أولًا، ثم يحوّلها الذكاء الاصطناعي إلى كرتون.',
  needPhotoPlayer: 'التقط صورة سيلفي أولًا، ثم يحوّلك الذكاء الاصطناعي إلى شخصية كرتونية.',
  failed: (reason: string) => `لم تنجح الصورة الرمزية: ${reason}`,
  useStyleForEveryone: 'استخدم هذا الأسلوب للجميع',
  everyoneCopiesStyle: 'الجميع ينسخون هذا الأسلوب الآن',
  uploadFinished: 'ارفع صورة رمزية جاهزة',
  uploadFinishedHint: 'تخطَّ الذكاء الاصطناعي واستخدم صورتك.',
  reactionFaces: 'وجوه التفاعل',
  facesCount: (done: number, total: number) => `${done} من ${total}`,
  drawMissing: (count: number) =>
    plural(count, {
      zero: 'ارسم الوجوه الناقصة',
      one: 'ارسم الوجه الناقص',
      two: 'ارسم الوجهين الناقصين',
      few: 'ارسم # وجوه ناقصة',
      many: 'ارسم # وجهًا ناقصًا',
      other: 'ارسم # وجه ناقص',
    }),
  drawingFaces: 'جارٍ الرسم… تظهر الوجوه كلما انتهت',
};
