import type { MissionDef } from '../missionTypes';
import { say, t } from './make';

export const CHAPTER_1: readonly MissionDef[] = [
  {
    id: 'c1_m1', chapter: 1, title: t('Home by Bus', 'بس سے گھر', 'بس ۾ گهر'), giver: 'bilawal', place: 'safehouse', reward: 200,
    intro: [say('you', 'Sakrand. The air still smells of cane and diesel.', 'سکرنڈ۔ ہوا میں اب بھی گنے اور ڈیزل کی خوشبو ہے۔')],
    objectives: [
      {
        type: 'talk', actor: 'bilawal', place: 'safehouse', text: t('Meet cousin Bilawal in front of the house', 'گھر کے سامنے کزن بلاول سے ملیں', 'گهر جي سامهون سوٽ بلاول سان ملو'),
        dialogue: [
          say('bilawal', 'Look who the bus brought back! One bag? You left with two.', 'دیکھو بس کسے واپس لائی! ایک ہی بیگ؟ گئے تو دو لے کر تھے۔'),
          say('you', 'Karachi kept the other one.', 'دوسرا کراچی نے رکھ لیا۔'),
          say('bilawal', 'Good, less to carry. I borrowed a van. You drive, I want to see if you remember the roads.', 'اچھا ہے، بوجھ کم ہوا۔ میں وین مانگ لایا ہوں۔ تم چلاؤ، دیکھوں راستے یاد ہیں یا نہیں۔'),
        ],
      },
      { type: 'enter_vehicle', vehicle: 'van', place: 'safehouse', text: t('Get in the van', 'وین میں بیٹھیں', 'وين ۾ ويهو') },
      {
        type: 'drive_to', place: 'madina_center', text: t('Drive to Madina Shopping Center', 'مدینہ شاپنگ سینٹر جائیں', 'مدينه شاپنگ سينٽر هلو'),
        lines: [say('bilawal', 'Keep left, and mind the rickshaws. They all think the road is theirs.', 'بائیں رہنا، اور رکشوں سے بچنا۔ سب سمجھتے ہیں سڑک انہی کی ہے۔')],
      },
      {
        type: 'goto', place: 'safehouse', text: t('Walk to Faqeer Mohammad House', 'پیدل فقیر محمد ہاؤس جائیں', 'پيدل فقير محمد هائوس وڃو'),
        lines: [say('bilawal', 'I will return the van. The lane is too tight for it anyway. Go, she has been at the door since morning.', 'وین میں واپس کر دوں گا۔ گلی ویسے بھی تنگ ہے۔ جاؤ، وہ صبح سے دروازے پر ہیں۔')],
      },
      {
        type: 'talk', actor: 'amma', place: 'safehouse', text: t('Greet Amma', 'اماں سے ملیں', 'امان سان ملو'),
        dialogue: [
          say('amma', 'My child! You are thin. Does nobody cook in that city?', 'میرے بچے! کتنے کمزور ہو گئے۔ اس شہر میں کوئی کھانا نہیں پکاتا؟'),
          say('you', 'Nobody cooks like you, Amma.', 'آپ جیسا کوئی نہیں پکاتا، اماں۔'),
          say('amma', 'Then sit. Eat first, tell me everything after.', 'تو بیٹھو۔ پہلے کھانا، باقی باتیں بعد میں۔'),
        ],
      },
    ],
    outro: [say('amma', 'This is your home. Whatever happened there, it is behind you.', 'یہ تمہارا گھر ہے۔ وہاں جو ہوا، پیچھے رہ گیا۔')],
  },
  {
    id: 'c1_m2', chapter: 1, title: t('The Old Motorbike', 'پرانی موٹر سائیکل', 'پراڻي موٽر سائيڪل'), giver: 'bilawal', place: 'safehouse', reward: 300, keepVehicle: true,
    intro: [
      say('bilawal', 'You need wheels. Remember my old motorbike?', 'تمہیں سواری چاہیے۔ میری پرانی موٹر سائیکل یاد ہے؟'),
      say('bilawal', 'The brakes are better than they sound. Take it round Station Road, then to Ustad Rafiq.', 'بریکیں آواز سے بہتر ہیں۔ اسٹیشن روڈ کا چکر لگاؤ، پھر استاد رفیق کے پاس جاؤ۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'motorbike', place: 'safehouse', text: t('Get on the motorbike', 'موٹر سائیکل پر بیٹھیں', 'موٽر سائيڪل تي ويهو') },
      { type: 'checkpoints', route: ['safehouse', 'station', 'sarafa_bazaar'], count: 6, text: t('Ride along Station Road', 'اسٹیشن روڈ پر چلیں', 'اسٽيشن روڊ تي هلو') },
      { type: 'drive_to', place: 'garage', text: t('Take the bike to the workshop', 'بائیک ورکشاپ لے جائیں', 'بائيڪ ورڪشاپ وٺي وڃو') },
      {
        type: 'talk', actor: 'rafiq', place: 'garage', text: t('Talk to Ustad Rafiq', 'استاد رفیق سے بات کریں', 'استاد رفيق سان ڳالهايو'),
        dialogue: [
          say('rafiq', 'I heard that engine from the main road. It is asking for mercy.', 'اس انجن کی آواز میں نے مین روڈ سے سن لی۔ رحم مانگ رہا ہے۔'),
          say('you', 'Can it be saved, Ustad?', 'بچ جائے گا، استاد؟'),
          say('rafiq', 'Anything can be saved if you catch it early. Plug, chain, a little oil. Pay me with a cup of tea.', 'وقت پر پکڑ لو تو سب بچ جاتا ہے۔ پلگ، چین، تھوڑا تیل۔ اجرت ایک کپ چائے۔'),
        ],
      },
    ],
    outro: [say('rafiq', 'It is yours now. Come back before it breaks, not after.', 'اب یہ تمہاری ہے۔ خراب ہونے سے پہلے آنا، بعد میں نہیں۔')],
  },
  {
    id: 'c1_m3', chapter: 1, title: t('Know Your Town', 'اپنا شہر پہچانو', 'پنهنجو شهر سڃاڻو'), giver: 'amma', place: 'safehouse', reward: 400, achievement: 'welcome_home',
    intro: [
      say('amma', 'Your khala is coming tonight and there is nothing in the kitchen.', 'آج رات تمہاری خالہ آ رہی ہیں اور باورچی خانے میں کچھ نہیں۔'),
      say('amma', 'Go to Abrar Market. And take a picture of the station for her, she was married the year it was painted.', 'ابرار مارکیٹ جاؤ۔ اور ان کے لیے اسٹیشن کی تصویر لے آنا، جس سال رنگ ہوا اسی سال ان کی شادی ہوئی تھی۔'),
    ],
    objectives: [
      { type: 'goto', place: 'abrar_market', radius: 6, text: t('Go to Abrar Market', 'ابرار مارکیٹ جائیں', 'ابرار مارڪيٽ وڃو') },
      {
        type: 'collect', item: 'groceries', prop: 'PROP_CrateStack', place: 'abrar_market', count: 4, spread: 38, text: t('Buy the groceries', 'سودا خریدیں', 'سودو خريد ڪريو'),
        lines: [say('you', 'Onions, rice, okra, and fresh coriander. She will count them.', 'پیاز، چاول، بھنڈی اور تازہ دھنیا۔ اماں گنیں گی ضرور۔')],
      },
      { type: 'photo', places: ['station'], maxDistance: 70, text: t('Take a photo of Sakrand Junction', 'سکرنڈ جنکشن کی تصویر لیں', 'سڪرنڊ جنڪشن جو فوٽو ڪڍو') },
      { type: 'goto', place: 'safehouse', text: t('Bring everything home', 'سب کچھ گھر لائیں', 'سڀ ڪجهه گهر آڻيو') },
    ],
    outro: [
      say('amma', 'You forgot nothing. Now I know you are really back.', 'کچھ نہیں بھولے۔ اب یقین آیا کہ تم واقعی لوٹ آئے۔'),
      say('amma', 'Aslam at Harmain is looking for someone with a bike. An honest one, he said.', 'حرمین والا اسلم بائیک والا ڈھونڈ رہا ہے۔ کہتا ہے ایماندار ہو۔'),
    ],
  },
];
