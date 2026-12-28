import type { MissionDef } from '../missionTypes';
import { say, t } from './make';

export const CHAPTER_4: readonly MissionDef[] = [
  {
    id: 'c4_m1', chapter: 4, title: t('Visitors at the Dargah', 'درگاہ کے مہمان', 'درگاهه جا مهمان'), giver: 'sikandar', place: 'bus_stop', reward: 1_800,
    intro: [
      say('sikandar', 'A family has come from Hyderabad to visit Pir Zakri. They have travelled since dawn.', 'حیدرآباد سے ایک خاندان پیر ذاکری کی زیارت کو آیا ہے۔ فجر سے سفر میں ہیں۔'),
      say('sikandar', 'Bring them gently. I will walk ahead and meet you near the shrine.', 'انہیں آرام سے لانا۔ میں آگے چلتا ہوں، درگاہ کے پاس ملوں گا۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'van', place: 'bus_stop', text: t('Get in the van', 'وین میں بیٹھیں', 'وين ۾ ويهو') },
      {
        type: 'escort', text: t('Take the visitors to Dargah Pir Zakri', 'مہمانوں کو درگاہ پیر ذاکری لے جائیں', 'مهمانن کي درگاهه پير ذاڪري وٺي وڃو'),
        stops: [{ kind: 'pickup', place: 'bus_stop', count: 3 }, { kind: 'drop', place: 'dargah', count: 3 }],
      },
      {
        type: 'follow', actor: 'sikandar', path: ['tower', 'dargah'], length: 90, maxDistance: 25, text: t('Walk with Sikandar', 'سکندر کے ساتھ چلیں', 'سڪندر سان گڏ هلو'),
        lines: [
          say('sikandar', 'We leave the engine here. The last steps are better on foot.', 'گاڑی یہیں چھوڑتے ہیں۔ آخری قدم پیدل ہی اچھے ہیں۔'),
          say('sikandar', 'See the blue tiles? Each generation repairs a few. Nobody signs their name.', 'نیلی ٹائلیں دیکھیں؟ ہر نسل چند ٹھیک کرتی ہے۔ کوئی اپنا نام نہیں لکھتا۔'),
        ],
      },
      { type: 'photo', places: ['dargah'], maxDistance: 80, text: t('Take a photo of the shrine for the family', 'خاندان کے لیے درگاہ کی تصویر لیں', 'خاندان لاءِ درگاهه جو فوٽو ڪڍو') },
    ],
    outro: [say('sikandar', 'The grandmother said a prayer with your name in it. That is worth more than the fare.', 'دادی نے تمہارا نام لے کر دعا کی۔ یہ کرائے سے زیادہ قیمتی ہے۔')],
  },
  {
    id: 'c4_m2', chapter: 4, title: t('Three Landmarks', 'تین نشانیاں', 'ٽي نشانيون'), giver: 'sikandar', place: 'dargah', reward: 2_000,
    intro: [
      say('sikandar', 'I am making a small book of old Sakrand. I have words. I need pictures.', 'میں پرانے سکرنڈ پر چھوٹی سی کتاب بنا رہا ہوں۔ الفاظ ہیں، تصویریں چاہییں۔'),
      say('sikandar', 'The dargah, the 1853 tower and the junction, while the light is good. Take my motorbike.', 'درگاہ، ۱۸۵۳ کا ٹاور اور جنکشن، جب تک روشنی اچھی ہے۔ میری موٹر سائیکل لے جاؤ۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'motorbike', place: 'dargah', text: t("Take Sikandar's motorbike", 'سکندر کی موٹر سائیکل لیں', 'سڪندر جي موٽر سائيڪل وٺو') },
      { type: 'photo', places: ['station', 'tower', 'dargah'], maxDistance: 75, time: 600, text: t('Photograph all three landmarks', 'تینوں مقامات کی تصویریں لیں', 'ٽنهي ماڳن جا فوٽو ڪڍو') },
    ],
    outro: [say('sikandar', 'Look at this one. Same tower my grandfather photographed, and the same crow, I swear.', 'یہ دیکھو۔ وہی ٹاور جس کی تصویر دادا نے لی تھی، اور کوا بھی وہی ہے، قسم سے۔')],
  },
  {
    id: 'c4_m3', chapter: 4, title: t('The Station Sign', 'اسٹیشن کا بورڈ', 'اسٽيشن جو بورڊ'), giver: 'master', place: 'station', reward: 2_500, achievement: 'heritage_keeper', intro: [],
    objectives: [
      {
        type: 'talk', actor: 'master', place: 'station', text: t('Talk to the old stationmaster', 'پرانے اسٹیشن ماسٹر سے بات کریں', 'پراڻي اسٽيشن ماسٽر سان ڳالهايو'),
        dialogue: [
          say('master', 'Thirty-four years I waved the green flag here. Now travellers cannot even read the name.', 'چونتیس سال یہاں سبز جھنڈی ہلائی۔ اب مسافر نام تک نہیں پڑھ سکتے۔'),
          say('master', 'The wind took my old letters too. They were about this very sign. Will you help me find them?', 'ہوا میرے پرانے خط بھی لے گئی۔ اسی بورڈ کے بارے میں تھے۔ ڈھونڈنے میں مدد کرو گے؟'),
        ],
      },
      { type: 'collect', item: 'letters', prop: 'PROP_Parcel', place: 'station', count: 5, spread: 45, text: t('Find the old letters', 'پرانے خط تلاش کریں', 'پراڻا خط ڳوليو') },
      {
        type: 'deliver', places: ['zulfiquare', 'station'], cargo: 'paint', onFoot: true, text: t('Bring paint from Zulfiquare Store to the station', 'ذوالفقار اسٹور سے رنگ اسٹیشن لائیں', 'ذوالفقار اسٽور مان رنگ اسٽيشن آڻيو'),
        lines: [say('master', 'Here it is: yellow board, black letters, "so that no one is ever lost". Zulfiquare still keeps that yellow.', 'یہ رہا: پیلا بورڈ، کالے حروف، "تاکہ کوئی راستہ نہ بھولے"۔ ذوالفقار کے پاس وہی پیلا رنگ ہے۔')],
      },
      { type: 'minigame', kind: 'sign_paint', place: 'station', target: 70, seconds: 90, text: t('Repaint the station sign', 'اسٹیشن کا بورڈ دوبارہ رنگیں', 'اسٽيشن جو بورڊ ٻيهر رڱيو') },
    ],
    outro: [
      say('master', 'Sakrand Junction. I can read it without my glasses.', 'سکرنڈ جنکشن۔ عینک کے بغیر پڑھ رہا ہوں۔'),
      say('master', 'When the next train passes, I will wave. Come and stand with me.', 'اگلی گاڑی گزرے گی تو ہاتھ ہلاؤں گا۔ تم بھی ساتھ کھڑے ہونا۔'),
    ],
  },
];
