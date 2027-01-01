import type { MissionDef } from '../missionTypes';
import { say, t } from './make';

export const CHAPTER_6: readonly MissionDef[] = [
  {
    id: 'c6_m1', chapter: 6, title: t('Dust and Dark', 'گرد اور اندھیرا', 'مٽي ۽ اونداهه'), giver: 'yousuf', place: 'safehouse', reward: 3_000, achievement: 'power_restored',
    intro: [say('yousuf', 'The sky has turned brown over the canal. Stay near a wall until the worst is past!', 'نہر کے اوپر آسمان بھورا ہو گیا ہے۔ زور ٹوٹنے تک دیوار کے پاس رہو!')],
    objectives: [
      { type: 'survive', seconds: 60, onStart: { weather: 'dust', outage: true }, text: t('Wait out the dust storm', 'آندھی گزرنے کا انتظار کریں', 'مٽيءَ جي طوفان گذرڻ جو انتظار ڪريو') },
      {
        type: 'enter_vehicle', vehicle: 'van', place: 'safehouse', text: t("Take the lineman's van", 'لائن مین کی وین لیں', 'لائين مين جي وين وٺو'),
        lines: [say('yousuf', 'A line is down and the whole town is dark. The hospital has two hours of diesel. Drive me to the grid.', 'لائن گر گئی ہے اور پورا شہر اندھیرے میں ہے۔ ہسپتال کے پاس دو گھنٹے کا ڈیزل ہے۔ مجھے گرڈ لے چلو۔')],
      },
      { type: 'drive_to', place: 'grid', text: t('Drive to the grid station', 'گرڈ اسٹیشن جائیں', 'گرڊ اسٽيشن هلو') },
      {
        type: 'minigame', kind: 'breakers', place: 'grid', target: 1, seconds: 120, text: t('Balance the breakers', 'بریکر متوازن کریں', 'بريڪر متوازن ڪريو'),
        lines: [say('yousuf', 'I will read the meters, you move the switches. Hospital first, then the rest. Not too much on one transformer.', 'میں میٹر پڑھتا ہوں، تم سوئچ بدلو۔ پہلے ہسپتال، پھر باقی۔ ایک ٹرانسفارمر پر زیادہ بوجھ نہیں۔')],
      },
      { type: 'wait', seconds: 5, onDone: { outage: false, weather: 'haze' }, text: t('Wait for the power', 'بجلی کا انتظار کریں', 'بجليءَ جو انتظار ڪريو') },
    ],
    outro: [say('yousuf', 'Hear that? The whole town said "aa gayi" at once. That is my favourite sound.', 'سنا؟ پورے شہر نے ایک ساتھ کہا "آ گئی"۔ یہ میری پسندیدہ آواز ہے۔')],
  },
  {
    id: 'c6_m2', chapter: 6, title: t('Water in the Lanes', 'گلیوں میں پانی', 'گهٽين ۾ پاڻي'), giver: 'amma', place: 'district:azeem', reward: 3_500,
    intro: [
      say('amma', 'Azeem Colony is under water up to the doorsteps. No car can get in, but a tractor can.', 'عظیم کالونی میں پانی دہلیز تک آ گیا ہے۔ گاڑی نہیں جا سکتی، ٹریکٹر جا سکتا ہے۔'),
      say('amma', 'The town committee has opened its hall. The old ones wait in our lane, the others by the mosque and the market.', 'ٹاؤن کمیٹی نے ہال کھول دیا ہے۔ بزرگ ہماری گلی میں ہیں، باقی مسجد اور مارکیٹ کے پاس۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'tractor_trolley', place: 'district:azeem', onStart: { weather: 'rain' }, text: t('Get on the tractor', 'ٹریکٹر پر بیٹھیں', 'ٽريڪٽر تي ويهو') },
      {
        type: 'escort', time: 420, text: t('Bring the neighbours to the town committee', 'پڑوسیوں کو ٹاؤن کمیٹی پہنچائیں', 'پاڙيسرين کي ٽائون ڪاميٽي پهچايو'),
        stops: [
          { kind: 'pickup', place: 'district:azeem', count: 2, char: 'elder' }, { kind: 'pickup', place: 'faizane_madina', count: 3, char: 'woman_b' },
          { kind: 'pickup', place: 'bughio_market', count: 3, char: 'man_a' }, { kind: 'drop', place: 'town_committee', count: 8, char: 'man_a' },
        ],
      },
    ],
    outro: [say('amma', 'Everyone is dry, and there are four kinds of daal. In a flood, people remember who came.', 'سب خشک ہیں، اور چار قسم کی دال ہے۔ سیلاب میں لوگ یاد رکھتے ہیں کون آیا تھا۔')],
  },
  {
    id: 'c6_m3', chapter: 6, title: t('Gridlock at Nawabshah Mor', 'نوابشاہ موڑ پر ٹریفک جام', 'نوابشاهه موڙ تي ٽريفڪ جام'), giver: 'shah', place: 'nawabshah_mor', reward: 3_000,
    intro: [
      say('shah', 'The signals are dead, a bus is turning, and forty drivers have forty opinions.', 'سگنل بند ہیں، بس مڑ رہی ہے، اور چالیس ڈرائیوروں کی چالیس رائے ہیں۔'),
      say('shah', 'My constable has lost his voice. You have two hands and a calm face. Take the crossing.', 'میرے سپاہی کی آواز بیٹھ گئی۔ تمہارے پاس دو ہاتھ اور پرسکون چہرہ ہے۔ چوک سنبھالو۔'),
    ],
    objectives: [
      { type: 'goto', place: 'nawabshah_mor', text: t('Go to Nawabshah Mor', 'نوابشاہ موڑ جائیں', 'نوابشاهه موڙ وڃو') },
      { type: 'minigame', kind: 'traffic', place: 'nawabshah_mor', target: 12, seconds: 90, strict: true, text: t('Direct the traffic', 'ٹریفک چلائیں', 'ٽريفڪ هلايو') },
    ],
    outro: [say('shah', 'Even the bus driver said thank you. In my report I will write that, underlined.', 'بس ڈرائیور نے بھی شکریہ کہا۔ رپورٹ میں لکھوں گا، نیچے لکیر کے ساتھ۔')],
  },
  {
    id: 'c6_m4', chapter: 6, title: t('A Clear Road', 'کھلا راستہ', 'کليل رستو'), giver: 'shah', place: 'cinema_chowk', reward: 4_000,
    intro: [
      say('shah', 'The festival needs this road open. The vendors need their living. I will not push anyone out.', 'میلے کو یہ سڑک کھلی چاہیے۔ ٹھیلے والوں کو روزی چاہیے۔ میں کسی کو دھکا نہیں دوں گا۔'),
      say('shah', 'Sabzi Mandi has space with shade and water. They will listen to you before they listen to a uniform.', 'سبزی منڈی میں سائے اور پانی والی جگہ ہے۔ وردی سے پہلے تمہاری سنیں گے۔'),
    ],
    objectives: [
      {
        type: 'talk', actor: 'karim', place: 'cinema_chowk', text: t('Ask Karim', 'کریم سے پوچھیں', 'ڪريم کان پڇو'),
        dialogue: [say('karim', 'Move again? My cart has seen more of Sakrand than I have.', 'پھر سے ہٹوں؟ میرے ٹھیلے نے مجھ سے زیادہ سکرنڈ دیکھا ہے۔'), say('you', 'A marked pitch this time, with your name in the register.', 'اس بار پکی جگہ، رجسٹر میں آپ کے نام کے ساتھ۔'), say('karim', 'My name? Written? Then I am already packed.', 'میرا نام؟ لکھا ہوا؟ پھر تو میں تیار ہوں۔')],
      },
      {
        type: 'talk', actor: 'juice', place: 'cinema_chowk', text: t('Ask Majid the juice seller', 'جوس والے ماجد سے پوچھیں', 'جوس واري ماجد کان پڇو'),
        dialogue: [say('juice', 'Is there water? Without water I am only a man with a noisy machine.', 'پانی ہے؟ پانی کے بغیر میں بس شور والی مشین کا مالک ہوں۔'), say('you', 'A tap, two steps from your cart.', 'نلکا، ٹھیلے سے دو قدم پر۔')],
      },
      {
        type: 'talk', actor: 'bangles', place: 'cinema_chowk', text: t('Ask Zainab the bangle seller', 'چوڑی والی زینب سے پوچھیں', 'چوڙين واري زينب کان پڇو'),
        dialogue: [say('bangles', 'Glass bangles do not like moving. Neither do I.', 'کانچ کی چوڑیوں کو ہلنا پسند نہیں۔ مجھے بھی نہیں۔'), say('you', 'I will drive them myself, and on festival night you come back to the best corner.', 'میں خود لے جاؤں گا، اور میلے کی رات سب سے اچھا کونا آپ کا۔'), say('bangles', 'Wrap them in newspaper. Yesterday\'s, I have not read today\'s.', 'اخبار میں لپیٹنا۔ کل کے، آج کا ابھی پڑھا نہیں۔')],
      },
      { type: 'enter_vehicle', vehicle: 'van', place: 'cinema_chowk', text: t('Get in the loaded van', 'بھری ہوئی وین میں بیٹھیں', 'ڀريل وين ۾ ويهو') },
      { type: 'deliver', places: ['khanzada_market', 'sabzi_mandi'], cargo: 'carts', text: t('Take the carts to Khanzada Market and Sabzi Mandi', 'ٹھیلے خانزادہ مارکیٹ اور سبزی منڈی پہنچائیں', 'ٺيلا خانزاده مارڪيٽ ۽ سبزي منڊي پهچايو') },
      {
        type: 'lose_wanted', stars: 1, failOnBust: true, text: t('A mistaken report! Stay out of sight until it is cleared', 'غلط اطلاع! معاملہ صاف ہونے تک نظروں سے دور رہیں', 'غلط اطلاع! معاملو صاف ٿيڻ تائين نظرن کان پري رهو'),
        lines: [say('shah', 'Listen: someone phoned in a cart thief, and it is you! I am calling them off. Keep out of sight until I do.', 'سنو: کسی نے فون کیا کہ ٹھیلا چور ہے، اور وہ تم ہو! میں انہیں روک رہا ہوں۔ تب تک نظر نہ آنا۔')],
      },
    ],
    outro: [say('shah', 'Cleared, with apologies. The caller was my own aunt. She says you drive well.', 'معاملہ صاف، معذرت کے ساتھ۔ فون میری اپنی پھوپھی کا تھا۔ کہتی ہیں تم گاڑی اچھی چلاتے ہو۔')],
  },
];
