import type { MissionDef } from '../missionTypes';
import { say, t } from './make';

export const CHAPTER_5: readonly MissionDef[] = [
  {
    id: 'c5_m1', chapter: 5, title: t('Exam Day', 'امتحان کا دن', 'امتحان جو ڏينهن'), giver: 'sana', place: 'safehouse', reward: 2_000,
    intro: [
      say('sana', 'The campus bus broke down and our exam starts in minutes! My friends are waiting along the road.', 'کیمپس کی بس خراب ہو گئی اور امتحان شروع ہونے والا ہے! میری سہیلیاں راستے میں کھڑی ہیں۔'),
      say('you', 'Which subject?', 'کون سا پرچہ ہے؟'),
      say('sana', 'Animal physiology. If a buffalo blocks the road, at least I can explain why.', 'اینیمل فزیالوجی۔ بھینس راستہ روکے تو وجہ میں بتا دوں گی۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'van', place: 'safehouse', text: t('Get in the van', 'وین میں بیٹھیں', 'وين ۾ ويهو') },
      {
        type: 'escort', time: 260, text: t('Pick up the students and reach the university', 'طلبہ کو لے کر یونیورسٹی پہنچیں', 'شاگردن کي کڻي يونيورسٽي پهچو'),
        stops: [
          { kind: 'pickup', place: 'safehouse', count: 1, char: 'student_f' }, { kind: 'pickup', place: 'station', count: 2, char: 'student_m' },
          { kind: 'drop', place: 'university', count: 3, char: 'student_f' },
        ],
      },
    ],
    outro: [say('sana', 'The gate is still open! If I pass, the first sweets are yours.', 'گیٹ ابھی کھلا ہے! پاس ہو گئی تو پہلی مٹھائی آپ کی۔')],
  },
  {
    id: 'c5_m2', chapter: 5, title: t('Clear the Road', 'راستہ دیں', 'رستو ڏيو'), giver: 'farzana', place: 'hospital', reward: 3_000, achievement: 'lifeline',
    intro: [
      say('farzana', 'A call from Goth Haji Keerio. A mother, her first child, and the midwife is worried.', 'گوٹھ حاجی کیریو سے فون ہے۔ پہلا بچہ ہے، اور دائی پریشان ہے۔'),
      say('farzana', 'Our driver is on another call. Fast going, smooth coming back. Can you do both?', 'ہمارا ڈرائیور دوسری جگہ گیا ہے۔ جانا تیز، آنا آرام سے۔ دونوں کر لو گے؟'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'ambulance', place: 'hospital', text: t('Get in the ambulance', 'ایمبولینس میں بیٹھیں', 'ايمبولينس ۾ ويهو') },
      { type: 'drive_to', place: 'village', radius: 12, time: 1_200, text: t('Drive to Goth Haji Keerio', 'گوٹھ حاجی کیریو جائیں', 'ڳوٺ حاجي ڪيريو وڃو') },
      {
        type: 'talk', actor: 'haji', place: 'village', text: t('Talk to the family', 'گھر والوں سے بات کریں', 'گهر وارن سان ڳالهايو'),
        dialogue: [
          say('haji', 'You came. My son has been standing on the road for an hour.', 'آپ آ گئے۔ میرا بیٹا ایک گھنٹے سے سڑک پر کھڑا ہے۔'),
          say('you', 'Dr Farzana is ready for her. We go slowly over the bumps.', 'ڈاکٹر فرزانہ تیار ہیں۔ جھٹکوں پر آہستہ چلیں گے۔'),
          say('haji', 'Go with God, child. The road is long but the night is longer without you.', 'اللہ کے حوالے، بچے۔ راستہ لمبا ہے، مگر تمہارے بغیر رات اس سے لمبی تھی۔'),
        ],
      },
      {
        type: 'escort', time: 1_200, text: t('Bring the patient to the hospital smoothly', 'مریضہ کو آرام سے ہسپتال لائیں', 'مريضه کي آرام سان اسپتال آڻيو'),
        stops: [{ kind: 'pickup', place: 'village', count: 2, char: 'woman_a' }, { kind: 'drop', place: 'hospital', count: 2, char: 'woman_a' }],
      },
    ],
    outro: [
      say('farzana', 'A girl. Three kilos, and louder than your siren.', 'بیٹی ہوئی ہے۔ تین کلو، اور آواز سائرن سے اونچی۔'),
      say('farzana', 'Both are well. Go home and sleep, you have earned it.', 'دونوں خیریت سے ہیں۔ گھر جا کر سو جاؤ، حق بنتا ہے۔'),
    ],
  },
  {
    id: 'c5_m3', chapter: 5, title: t('Seeds of Change', 'تبدیلی کے بیج', 'تبديليءَ جا ٻج'), giver: 'imran', place: 'university', reward: 2_400, fragile: true,
    intro: [
      say('imran', 'Two years in the greenhouse. A cotton that needs a third less water.', 'دو سال گرین ہاؤس میں لگے۔ ایسی کپاس جسے ایک تہائی کم پانی چاہیے۔'),
      say('imran', 'But farmers trust their eyes, not my thesis. Help me take the boxes to the fields.', 'مگر کسان آنکھ پر بھروسا کرتے ہیں، میرے مقالے پر نہیں۔ ڈبے کھیتوں تک لے چلو۔'),
    ],
    objectives: [
      { type: 'collect', item: 'sample_boxes', prop: 'PROP_Parcel', place: 'university', count: 3, spread: 35, text: t('Collect the sample boxes', 'نمونوں کے ڈبے اٹھائیں', 'نمونن جا دٻا کڻو') },
      { type: 'enter_vehicle', vehicle: 'van', place: 'university', text: t('Get in the research van', 'ریسرچ وین میں بیٹھیں', 'ريسرچ وين ۾ ويهو') },
      { type: 'deliver', places: ['cotton_field'], cargo: 'samples', text: t('Take the seedlings to the cotton fields, carefully', 'پودے احتیاط سے کپاس کے کھیتوں تک لے جائیں', 'ٻوٽا احتياط سان ڦٽين جي کيتن تائين وٺي وڃو') },
      {
        type: 'talk', actor: 'dino', place: 'cotton_field', text: t('Talk to Allah Dino', 'اللہ ڈنو سے بات کریں', 'الهه ڏنو سان ڳالهايو'),
        dialogue: [
          say('dino', 'Boxes from the university. The last ones were all words.', 'یونیورسٹی کے ڈبے۔ پچھلی بار تو صرف باتیں تھیں۔'),
          say('you', 'These have roots. Try one row beside your own and compare.', 'ان کی جڑیں ہیں۔ ایک قطار اپنی کے ساتھ لگا کر دیکھیں۔'),
          say('dino', 'One row costs me nothing. If it stands in June, I plant ten.', 'ایک قطار میں میرا کیا جاتا ہے۔ جون میں کھڑی رہی تو دس لگاؤں گا۔'),
        ],
      },
      { type: 'photo', places: ['cotton_field'], maxDistance: 60, text: t('Photograph the first row for Imran', 'عمران کے لیے پہلی قطار کی تصویر لیں', 'عمران لاءِ پهرين قطار جو فوٽو ڪڍو') },
    ],
    outro: [say('imran', 'He is planting a row? Send me that photo again. I want to print it bigger than my degree.', 'وہ قطار لگا رہے ہیں؟ تصویر دوبارہ بھیجو۔ اسے اپنی ڈگری سے بڑا چھپواؤں گا۔')],
  },
];
