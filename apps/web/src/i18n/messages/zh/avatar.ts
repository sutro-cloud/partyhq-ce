import { pluralizer } from '../../plural.ts';
import type { Catalog } from '../en/index.ts';

const plural = pluralizer('zh-CN');

export const avatar: Catalog['avatar'] = {
  photo: '照片',
  avatar: '头像',
  drawing: '绘制中…',
  retakePhoto: '重拍或更换照片',
  takePhoto: '拍照或上传照片',
  photoHint: '光线好、脸部清晰的照片效果最好。',
  fixLabel: '有哪里要改？（可选）',
  fixHint: '只对这一次绘制告诉 AI。',
  fixPlaceholder: '她的眼睛是绿色的',
  drawingAvatar: '正在画头像…',
  redraw: '用 AI 重画头像',
  generate: '用 AI 生成头像',
  aiOffHost: 'AI 头像已关闭。请在 .env 中添加 OPENAI_API_KEY 或 GEMINI_API_KEY，然后重启服务器。你仍可在下方上传现成的头像。',
  aiOffPlayer: 'AI 画师今晚休息。你仍可在下方上传一张图片当作你的角色。',
  needPhotoHost: '请先上传照片，AI 才能把它画成卡通。',
  needPhotoPlayer: '先自拍一张，AI 再把你变成卡通。',
  failed: (reason: string) => `头像没做成：${reason}`,
  useStyleForEveryone: '所有人都用这种画风',
  everyoneCopiesStyle: '现在大家都沿用这种画风了',
  uploadFinished: '上传现成的头像',
  uploadFinishedHint: '跳过 AI，直接用你自己的图片。',
  reactionFaces: '表情脸',
  facesCount: (done: number, total: number) => `${done}/${total}`,
  drawMissing: (count: number) => plural(count, { other: '补画 # 张缺失的脸' }),
  drawingFaces: '绘制中…画好一张就会出现一张',
};
