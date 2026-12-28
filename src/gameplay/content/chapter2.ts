import type { MissionDef } from '../missionTypes';
import { say, t } from './make';

export const CHAPTER_2: readonly MissionDef[] = [
  {
    id: 'c2_m1', chapter: 2, title: t('Harmain Deliveries', 'حرمین ڈلیوری', 'حرمين ڊليوري'), giver: 'aslam', place: 'harmain', reward: 800, intro: [],
    objectives: [
      {
        type: 'talk', actor: 'aslam', place: 'harmain', text: t('Talk to Aslam', 'اسلم سے بات کریں', 'اسلم سان ڳالهايو'),
        dialogue: [
          say('aslam', 'You are the one from Lailabad Colony? Your mother says you do not waste time.', 'لیلا آباد کالونی سے تم ہی ہو؟ تمہاری والدہ کہتی ہیں وقت ضائع نہیں کرتے۔'),
          say('you', 'She says that so I will not dare to.', 'اسی لیے کہتی ہیں کہ میں ہمت نہ کروں۔'),
          say('aslam', 'Three orders, three bazaars. My shopkeepers open their shutters and the shelves are empty. Quick, but nothing broken.', 'تین آرڈر، تین بازار۔ دکان دار شٹر اٹھاتے ہیں اور خانے خالی۔ جلدی، مگر کچھ ٹوٹے نہیں۔'),
        ],
      },
      { type: 'enter_vehicle', vehicle: 'motorbike', place: 'harmain', text: t('Take the delivery bike', 'ڈلیوری بائیک لیں', 'ڊليوري بائيڪ وٺو') },
      { type: 'deliver', places: ['shahi_bazaar', 'bughio_market', 'sarafa_bazaar'], cargo: 'parcels', time: 240, text: t('Deliver to the three bazaars', 'تینوں بازاروں میں سامان پہنچائیں', 'ٽنهي بازارن ۾ سامان پهچايو') },
    ],
    outro: [say('aslam', 'Three phone calls, three happy men. That has never happened before. Come whenever you want work.', 'تین فون، تین خوش آدمی۔ ایسا پہلے کبھی نہیں ہوا۔ جب کام چاہیے آ جانا۔')],
  },
  {
    id: 'c2_m2', chapter: 2, title: t('Books Before the Bell', 'گھنٹی سے پہلے کتابیں', 'گهنٽيءَ کان اڳ ڪتاب'), giver: 'hina', place: 'bilal_books', reward: 900,
    intro: [
      say('hina', 'The university ordered these for the first lecture, and my delivery boy has a fever.', 'یونیورسٹی نے یہ پہلے لیکچر کے لیے منگوائی تھیں، اور ڈلیوری والا بخار میں ہے۔'),
      say('hina', 'The parcels are stacked outside. Please, before the bell. Students are waiting.', 'پارسل باہر رکھے ہیں۔ مہربانی کر کے گھنٹی سے پہلے۔ طلبہ انتظار میں ہیں۔'),
    ],
    objectives: [
      { type: 'collect', item: 'books', prop: 'PROP_Parcel', place: 'bilal_books', count: 3, spread: 22, text: t('Pick up the book parcels', 'کتابوں کے پارسل اٹھائیں', 'ڪتابن جا پارسل کڻو') },
      { type: 'enter_vehicle', vehicle: 'van', place: 'bilal_books', text: t('Get in the shop van', 'دکان کی وین میں بیٹھیں', 'دڪان جي وين ۾ ويهو') },
      { type: 'drive_to', place: 'university', time: 200, text: t('Reach the university before the bell', 'گھنٹی سے پہلے یونیورسٹی پہنچیں', 'گهنٽيءَ کان اڳ يونيورسٽي پهچو') },
      {
        type: 'talk', actor: 'librarian', place: 'university', text: t('Hand the books to the librarian', 'کتابیں لائبریرین کو دیں', 'ڪتاب لائبريرين کي ڏيو'),
        dialogue: [
          say('librarian', 'Four minutes early. In thirty years, nobody has been four minutes early.', 'چار منٹ پہلے۔ تیس سال میں کوئی چار منٹ پہلے نہیں آیا۔'),
          say('you', 'Hina was very clear about the bell.', 'حنا نے گھنٹی کا بہت صاف بتایا تھا۔'),
          say('librarian', 'Tell her the first shelf is full again. That is a good sound for a library: quiet, and full.', 'انہیں بتانا پہلا خانہ پھر بھر گیا۔ لائبریری کی یہی خوبی ہے: خاموش، اور بھری ہوئی۔'),
        ],
      },
    ],
    outro: [],
  },
  {
    id: 'c2_m3', chapter: 2, title: t('Mandi Morning', 'منڈی کی صبح', 'منڊيءَ جي صبح'), giver: 'ghulam', place: 'sabzi_mandi', reward: 1_000, fragile: true,
    intro: [say('ghulam', 'You are late. In the mandi, the sun is already old by eight. Come to the crates.', 'دیر کر دی۔ منڈی میں آٹھ بجے سورج بوڑھا ہو جاتا ہے۔ کریٹوں کی طرف آؤ۔')],
    objectives: [
      { type: 'goto', place: 'sabzi_mandi', radius: 6, text: t('Go to Sabzi Mandi', 'سبزی منڈی جائیں', 'سبزي منڊي وڃو') },
      {
        type: 'collect', item: 'crates', prop: 'PROP_CrateStack', place: 'sabzi_mandi', count: 6, spread: 32, time: 120, text: t('Gather the tomato crates', 'ٹماٹر کے کریٹ جمع کریں', 'ٽماٽن جا ڪريٽ گڏ ڪريو'),
        lines: [say('ghulam', 'Six crates, two minutes. After that the buyers from Nawabshah will take them.', 'چھ کریٹ، دو منٹ۔ پھر نوابشاہ کے بیوپاری اٹھا لیں گے۔')],
      },
      { type: 'enter_vehicle', vehicle: 'van', place: 'sabzi_mandi', text: t('Get in the loaded van', 'بھری ہوئی وین میں بیٹھیں', 'ڀريل وين ۾ ويهو') },
      {
        type: 'deliver', places: ['white_rose'], cargo: 'tomatoes', text: t('Take the crates to White Rose, gently', 'کریٹ آرام سے وائٹ روز پہنچائیں', 'ڪريٽ آرام سان وائيٽ روز پهچايو'),
        lines: [say('ghulam', 'Drive as if the tomatoes were eggs. If they arrive as chutney, I pay nothing.', 'ایسے چلانا جیسے ٹماٹر نہیں انڈے ہوں۔ چٹنی پہنچی تو ایک روپیہ نہیں دوں گا۔')],
      },
    ],
    outro: [say('ghulam', 'The cook at White Rose called. He said they still shine. Tomorrow, come at five.', 'وائٹ روز کے باورچی کا فون تھا۔ کہتا ہے ٹماٹر چمک رہے ہیں۔ کل پانچ بجے آنا۔')],
  },
  {
    id: 'c2_m4', chapter: 2, title: t('Rickshaw Rozi', 'رکشے کی روزی', 'رڪشي جي روزي'), giver: 'nazeer', place: 'khanzada_market', reward: 1_100,
    intro: [
      say('nazeer', 'My daughter has her school play today, and rozi does not wait. Drive my rickshaw for three fares?', 'آج بیٹی کا اسکول ڈراما ہے، اور روزی انتظار نہیں کرتی۔ تین سواریاں تم لے جاؤ گے؟'),
      say('nazeer', 'She pulls to the left and she hates speed breakers. Be kind to her, and to the passengers.', 'یہ بائیں کھینچتی ہے اور اسپیڈ بریکر سے چڑتی ہے۔ اس کا بھی خیال رکھنا، سواریوں کا بھی۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'rickshaw', place: 'khanzada_market', text: t("Get in Nazeer's rickshaw", 'نذیر کے رکشے میں بیٹھیں', 'نذير جي رڪشي ۾ ويهو') },
      {
        type: 'escort', text: t('Carry three fares in comfort', 'تین سواریاں آرام سے پہنچائیں', 'ٽي سواريون آرام سان پهچايو'),
        stops: [
          { kind: 'pickup', place: 'khanzada_market', count: 1, char: 'elder' }, { kind: 'drop', place: 'sarafa_bazaar', count: 1, char: 'elder' },
          { kind: 'pickup', place: 'sarafa_bazaar', count: 2, char: 'woman_a' }, { kind: 'drop', place: 'station', count: 2, char: 'woman_a' },
          { kind: 'pickup', place: 'station', count: 1, char: 'man_b' }, { kind: 'drop', place: 'khanzada_market', count: 1, char: 'man_b' },
        ],
      },
    ],
    outro: [say('nazeer', 'She was a tree in the play. The best tree. Here, half of this is yours, no arguing.', 'وہ ڈرامے میں درخت بنی تھی۔ سب سے اچھا درخت۔ یہ لو، آدھا تمہارا ہے، بحث نہیں۔')],
  },
  {
    id: 'c2_m5', chapter: 2, title: t('Peace at Cinema Chowk', 'سنیما چوک پر صلح', 'سئنيما چوڪ تي ٺاهه'), giver: 'rashida', place: 'cinema_chowk', reward: 1_200, achievement: 'bazaar_regular', intro: [],
    objectives: [
      {
        type: 'talk', actor: 'rashida', place: 'cinema_chowk', text: t('Hear Rashida out', 'راشدہ کی بات سنیں', 'راشده جي ڳالهه ٻڌو'),
        dialogue: [
          say('rashida', 'Eleven years I have sold cloth at this corner. Now Karim wakes up and his cart is on my spot.', 'گیارہ سال سے اس کونے پر کپڑا بیچ رہی ہوں۔ اب کریم کا ٹھیلا میری جگہ کھڑا ہے۔'),
          say('you', 'Let me hear his side too.', 'مجھے ان کی بات بھی سننے دیں۔'),
          say('rashida', 'Hear it. But bring your ears back in one piece, he talks a lot.', 'سن لو۔ مگر کان سلامت واپس لانا، وہ بولتا بہت ہے۔'),
        ],
      },
      {
        type: 'talk', actor: 'karim', place: 'cinema_chowk', text: t('Hear Karim out', 'کریم کی بات سنیں', 'ڪريم جي ڳالهه ٻڌو'),
        dialogue: [
          say('karim', 'They dug up my old spot for a water pipe. Where should I stand, on the pipe?', 'میری پرانی جگہ پائپ کے لیے کھود دی۔ کہاں کھڑا ہوں، پائپ پر؟'),
          say('karim', 'I have nothing against her. Her brother fixed my cart once.', 'ان سے کوئی شکایت نہیں۔ ان کے بھائی نے ایک بار میرا ٹھیلا ٹھیک کیا تھا۔'),
          say('you', 'Then we only need room for two.', 'پھر تو بس دو کی جگہ چاہیے۔'),
        ],
      },
      { type: 'collect', item: 'pitch_markers', prop: 'PROP_TrafficCone', place: 'cinema_chowk', count: 3, spread: 30, text: t('Fetch the pitch markers', 'جگہ کے نشان لے آئیں', 'جاءِ جا نشان کڻي اچو') },
      {
        type: 'talk', actor: 'rashida', place: 'cinema_chowk', text: t('Show Rashida the new layout', 'راشدہ کو نئی ترتیب دکھائیں', 'راشده کي نئين ترتيب ڏيکاريو'),
        dialogue: [
          say('you', 'Cloth on the shady side, fruit on the sunny side, and a lane between for customers.', 'کپڑا سائے کی طرف، پھل دھوپ کی طرف، بیچ میں گاہکوں کا راستہ۔'),
          say('rashida', 'My colours will not fade in the shade. Hm. You thought of that yourself?', 'سائے میں میرے رنگ نہیں اڑیں گے۔ ہوں۔ یہ خود سوچا؟'),
        ],
      },
      {
        type: 'talk', actor: 'karim', place: 'cinema_chowk', text: t('Settle it with Karim', 'کریم سے طے کر لیں', 'ڪريم سان طئي ڪريو'),
        dialogue: [
          say('karim', 'Sunny side? People get thirsty in the sun. They will buy more fruit!', 'دھوپ والی طرف؟ دھوپ میں پیاس لگتی ہے۔ پھل زیادہ بکے گا!'),
          say('karim', 'Tell her the first melon is free. No, tell her two.', 'انہیں کہنا پہلا خربوزہ مفت۔ نہیں، کہنا دو۔'),
        ],
      },
    ],
    outro: [say('rashida', 'Two melons, he says. Fine. Peace has a price, and it is sweet.', 'کہتا ہے دو خربوزے۔ ٹھیک ہے۔ صلح کی قیمت ہے، اور میٹھی ہے۔')],
  },
];
