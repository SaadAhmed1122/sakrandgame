import type { MissionDef } from '../missionTypes';
import { say, t } from './make';

export const CHAPTER_7: readonly MissionDef[] = [
  {
    id: 'c7_m1', chapter: 7, title: t('Paint the Truck', 'ٹرک سجاؤ', 'ٽرڪ سينگاريو'), giver: 'rafiq', place: 'zulfiquare', reward: 3_000,
    intro: [
      say('rafiq', 'A festival without a painted truck is only a crowd. Zulfiquare has my colours ready.', 'سجے ٹرک کے بغیر میلہ صرف بھیڑ ہے۔ ذوالفقار کے پاس میرے رنگ تیار ہیں۔'),
      say('rafiq', 'Four tins. The red one is hidden, he always tries to keep the red one.', 'چار ڈبے۔ لال والا چھپا ہوگا، وہ ہمیشہ لال والا رکھنے کی کوشش کرتا ہے۔'),
    ],
    objectives: [
      { type: 'collect', item: 'paint_tins', prop: 'PROP_WaterDrums', place: 'zulfiquare', count: 4, spread: 34, text: t('Collect the paint tins', 'رنگ کے ڈبے جمع کریں', 'رنگ جا دٻا گڏ ڪريو') },
      { type: 'enter_vehicle', vehicle: 'truck', place: 'station', text: t('Get in the festival truck', 'میلے کے ٹرک میں بیٹھیں', 'ميلي جي ٽرڪ ۾ ويهو') },
      { type: 'drive_to', place: 'garage', radius: 12, text: t('Drive the truck to the workshop', 'ٹرک ورکشاپ لے جائیں', 'ٽرڪ ورڪشاپ وٺي وڃو') },
      {
        type: 'minigame', kind: 'truck_art', place: 'garage', target: 3, seconds: 180, text: t('Paint the truck with Ustad Rafiq', 'استاد رفیق کے ساتھ ٹرک پر رنگ کریں', 'استاد رفيق سان گڏ ٽرڪ تي رنگ ڪريو'),
        lines: [say('rafiq', 'A bird in the middle, both sides like brothers, and no colour next to itself. Now show me your heart.', 'بیچ میں پرندہ، دونوں طرف بھائیوں جیسی، اور کوئی رنگ اپنے ساتھ نہیں۔ اب اپنا دل دکھاؤ۔')],
      },
    ],
    outro: [say('rafiq', 'Drivers will slow down just to look. That is the only traffic law that ever worked.', 'ڈرائیور دیکھنے کے لیے خود آہستہ ہوں گے۔ یہی ایک ٹریفک قانون ہے جو کبھی چلا۔')],
  },
  {
    id: 'c7_m2', chapter: 7, title: t('Night Market', 'رات کا بازار', 'رات جي بازار'), giver: 'rashida', place: 'shahi_bazaar', reward: 4_000,
    intro: [
      say('rashida', 'Four bazaars, one night, and every stall must stand before the lights come on.', 'چار بازار، ایک رات، اور ہر اسٹال بتیاں جلنے سے پہلے کھڑا ہونا چاہیے۔'),
      say('rashida', 'Karim is counting melons. I am counting on you.', 'کریم خربوزے گن رہا ہے۔ میں تم پر بھروسا کر رہی ہوں۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'van', place: 'shahi_bazaar', text: t('Get in the van with the stalls', 'اسٹالوں والی وین میں بیٹھیں', 'اسٽالن واري وين ۾ ويهو') },
      { type: 'deliver', places: ['shahi_bazaar', 'sarafa_bazaar', 'abrar_market', 'khanzada_market'], cargo: 'stalls', time: 420, text: t('Set up stalls in the four bazaars', 'چاروں بازاروں میں اسٹال پہنچائیں', 'چئني بازارن ۾ اسٽال پهچايو') },
      { type: 'wait', untilHour: 19, text: t('Wait for the evening', 'شام کا انتظار کریں', 'شام جو انتظار ڪريو') },
    ],
    outro: [
      say('rashida', 'Look at it. Bangles, jalebi, and nobody arguing about corners.', 'دیکھو تو۔ چوڑیاں، جلیبی، اور کونوں پر کوئی جھگڑا نہیں۔'),
      say('rashida', 'Tomorrow the parade. The town has already decided who drives.', 'کل جلوس ہے۔ شہر نے طے کر لیا ہے کہ ٹرک کون چلائے گا۔'),
    ],
  },
  {
    id: 'c7_m3', chapter: 7, title: t('The Parade', 'جلوس', 'جلوس'), giver: 'bilawal', place: 'sabzi_mandi', reward: 10_000, achievement: 'festival_lead',
    intro: [
      say('bilawal', 'The whole town is on Main Road. Amma, Sana, Haji Keerio, even the mill clerk!', 'پورا شہر مین روڈ پر ہے۔ اماں، ثنا، حاجی کیریو، حتیٰ کہ مل کا کلرک بھی!'),
      say('you', 'I came home with one bag.', 'میں ایک بیگ لے کر گھر آیا تھا۔'),
      say('bilawal', 'And now look what is following you. Slowly, cousin. Children are walking beside the wheels.', 'اور اب دیکھو پیچھے کیا آ رہا ہے۔ آہستہ، کزن۔ بچے پہیوں کے ساتھ چل رہے ہیں۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'truck', place: 'sabzi_mandi', text: t('Get in the painted truck', 'سجے ہوئے ٹرک میں بیٹھیں', 'سينگاريل ٽرڪ ۾ ويهو') },
      { type: 'checkpoints', route: ['sabzi_mandi', 'cricket'], count: 8, trim: 125, minKmh: 8, maxKmh: 30, text: t('Lead the parade at walking pace, 8 to 30 km/h', 'جلوس کی قیادت آہستہ کریں، 8 سے 30 کلومیٹر', 'جلوس جي اڳواڻي آهستي ڪريو، 8 کان 30 ڪلوميٽر') },
      { type: 'goto', place: 'cricket', radius: 8, text: t('Walk to the cricket ground', 'پیدل کرکٹ گراؤنڈ جائیں', 'پيدل ڪرڪيٽ گرائونڊ وڃو') },
      {
        type: 'wait', seconds: 16, onStart: { fireworks: true, weather: 'clear' }, text: t('Watch the fireworks', 'آتش بازی دیکھیں', 'آتشبازي ڏسو'),
        lines: [say('amma', 'You brought them all together, my child. Your father would have clapped the loudest.', 'تم نے سب کو اکٹھا کر دیا، میرے بچے۔ تمہارے ابا سب سے زور سے تالیاں بجاتے۔')],
      },
    ],
    outro: [say('bilawal', 'So, cousin. Are you still going back to Karachi?', 'تو کزن، اب بھی کراچی واپس جاؤ گے؟'), say('you', 'What would I do there? My town is here.', 'وہاں کیا کروں گا؟ میرا شہر یہاں ہے۔')],
  },
];
