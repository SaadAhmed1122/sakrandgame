import type { MissionDef } from '../missionTypes';
import { say, t } from './make';

const RIDE = t('Get on the motorbike', 'موٹر سائیکل پر بیٹھیں', 'موٽر سائيڪل تي ويهو');

/** Work for the real shops and offices of the town. Open from the start, in any order. The people in it are invented. */
export const SHOP_MISSIONS: readonly MissionDef[] = [
  {
    id: 's_faqeer', chapter: 8, title: t('Morning Orders at Faqeer Mohammad', 'فقیر محمد کی دکان کے صبح کے آرڈر', 'فقير محمد جي دڪان جا صبح جا آرڊر'), giver: 'jameel', place: 'faqeer_grocery', reward: 600,
    intro: [
      say('jameel', 'Welcome to Faqeer Mohammad Grocery Shop! Tea, flour, sugar, ghee. If we do not have it, nobody needs it.', 'فقیر محمد گروسری شاپ میں خوش آمدید! چائے، آٹا، چینی، گھی۔ جو ہمارے پاس نہیں، اس کی کسی کو ضرورت نہیں۔'),
      say('jameel', 'The delivery boy is ill, and three orders are waiting. Can you help me?', 'سامان پہنچانے والا لڑکا بیمار ہے، اور تین آرڈر پڑے ہیں۔ میری مدد کرو گے؟'),
    ],
    objectives: [
      { type: 'collect', item: 'groceries', prop: 'PROP_SackPile', place: 'faqeer_grocery', count: 3, spread: 16, text: t('Collect the three grocery orders', 'راشن کے تین آرڈر اٹھائیں', 'راشن جا ٽي آرڊر کڻو') },
      { type: 'enter_vehicle', vehicle: 'motorbike', place: 'faqeer_grocery', text: RIDE },
      {
        type: 'deliver', places: ['dilshad_hotel', 'rising_star', 'post_office'], cargo: 'groceries', time: 420, text: t('Deliver to Dilshad Hotel, Rising Star School and the post office', 'دلشاد ہوٹل، رائزنگ اسٹار اسکول اور ڈاک خانے پہنچائیں', 'دلشاد هوٽل، رائزنگ اسٽار اسڪول ۽ پوسٽ آفيس پهچايو'),
        lines: [say('jameel', 'The hotel first, their tea is already boiling. And go slowly under the cloth roofs, people are shopping there.', 'پہلے ہوٹل، ان کی چائے چڑھ چکی ہے۔ اور کپڑے کی چھتوں کے نیچے آہستہ، وہاں لوگ خریداری کر رہے ہیں۔')],
      },
      { type: 'drive_to', place: 'faqeer_grocery', text: t('Return to Faqeer Mohammad Grocery Shop', 'فقیر محمد گروسری شاپ واپس جائیں', 'فقير محمد گروسري شاپ واپس وڃو') },
    ],
    outro: [say('jameel', 'All three delivered, and not one broken egg! In this shop you will never pay for tea again.', 'تینوں پہنچ گئے، اور ایک انڈا بھی نہیں ٹوٹا! اس دکان پر اب تمہاری چائے ہمیشہ مفت۔')],
  },
  {
    id: 's_sweets', chapter: 8, title: t('Sweets for the Wedding', 'شادی کی مٹھائی', 'شاديءَ جي مٺائي'), giver: 'nadeem', place: 'haji_sweets', reward: 900, fragile: true,
    intro: [
      say('nadeem', 'Two hundred boxes of sweets, one wedding, and my van driver is dancing at another wedding.', 'مٹھائی کے دو سو ڈبے، ایک شادی، اور میرا وین والا دوسری شادی میں ناچ رہا ہے۔'),
      say('nadeem', 'Take them to Sindh Palace. If the boxes arrive flat, the groom\'s mother will come here herself.', 'انہیں سندھ پیلس لے جاؤ۔ ڈبے دب گئے تو دولہے کی ماں خود یہاں آ جائیں گی۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'van', place: 'haji_sweets', text: t('Get in the bakery van', 'بیکری کی وین میں بیٹھیں', 'بيڪريءَ جي وين ۾ ويهو') },
      { type: 'deliver', places: ['sindh_palace'], cargo: 'sweets', time: 360, text: t('Take the sweets to Sindh Palace, gently', 'مٹھائی آرام سے سندھ پیلس پہنچائیں', 'مٺائي آرام سان سنڌ پيلس پهچايو') },
    ],
    outro: [say('nadeem', 'She smiled? The groom\'s mother smiled? Then you are the best driver in Sakrand.', 'وہ مسکرائیں؟ دولہے کی ماں مسکرائیں؟ پھر تو تم سکرنڈ کے سب سے اچھے ڈرائیور ہو۔')],
  },
  {
    id: 's_form', chapter: 8, title: t('One Small Stamp', 'بس ایک چھوٹی سی مہر', 'بس هڪ ننڍي مهر'), giver: 'akbar', place: 'town_office', reward: 800,
    intro: [
      say('akbar', 'I only need a new identity card. NADRA wants a form. The form wants a stamp.', 'مجھے بس نیا شناختی کارڈ چاہیے۔ نادرا کو فارم چاہیے۔ فارم کو مہر چاہیے۔'),
      say('akbar', 'And the stamp is always in another office. My knees are old. Yours are not.', 'اور مہر ہمیشہ کسی دوسرے دفتر میں ہوتی ہے۔ میرے گھٹنے پرانے ہیں، تمہارے نہیں۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'motorbike', place: 'town_office', text: RIDE },
      { type: 'drive_to', place: 'sub_registrar', text: t('Get the stamp at the Sub Registrar', 'سب رجسٹرار سے مہر لگوائیں', 'سب رجسٽرار کان مهر هڻايو') },
      {
        type: 'drive_to', place: 'post_office', text: t('Buy the ticket at the post office', 'ڈاک خانے سے ٹکٹ لیں', 'پوسٽ آفيس مان ٽڪيٽ وٺو'),
        lines: [say('akbar', 'A stamp, good. Now they say it needs a ticket on top. Go to the post office.', 'مہر لگ گئی، اچھا۔ اب کہتے ہیں اوپر ٹکٹ بھی چاہیے۔ ڈاک خانے جاؤ۔')],
      },
      {
        type: 'deliver', places: ['nadra'], cargo: 'form', time: 480, text: t('Bring the form to NADRA before it closes', 'بند ہونے سے پہلے فارم نادرا پہنچائیں', 'بند ٿيڻ کان اڳ فارم نادرا پهچايو'),
        lines: [say('akbar', 'Now NADRA, at the far end of Main Road. Hurry, their window closes the moment you see it.', 'اب نادرا، مین روڈ کے آخر میں۔ جلدی، ان کی کھڑکی دیکھتے ہی بند ہو جاتی ہے۔')],
      },
    ],
    outro: [say('akbar', 'Accepted! Forty years in this town, and today I officially exist.', 'منظور ہو گیا! چالیس سال سے اس شہر میں ہوں، اور آج سرکاری طور پر موجود بھی ہوں۔')],
  },
  {
    id: 's_medicine', chapter: 8, title: t('Medicine Before Sunset', 'شام سے پہلے دوا', 'شام کان اڳ دوا'), giver: 'parveen', place: 'kazmi_medical', reward: 900,
    intro: [
      say('parveen', 'A child at Al Haseeb Medical Centre needs this medicine, and we have none left.', 'الحسیب میڈیکل سینٹر میں ایک بچے کو یہ دوا چاہیے، اور ہمارے پاس ختم ہو گئی ہے۔'),
      say('parveen', 'New Hussain Medical Store kept one box for us. Please, be quick, and be careful.', 'نیو حسین میڈیکل اسٹور نے ہمارے لیے ایک ڈبہ رکھا ہے۔ جلدی کرو، مگر احتیاط سے۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'motorbike', place: 'kazmi_medical', text: RIDE },
      { type: 'drive_to', place: 'new_hussain_medical', text: t('Fetch the box from New Hussain Medical Store', 'نیو حسین میڈیکل اسٹور سے ڈبہ لیں', 'نيو حسين ميڊيڪل اسٽور تان دٻو وٺو') },
      { type: 'deliver', places: ['al_haseeb'], cargo: 'medicine', time: 330, text: t('Bring it to Al Haseeb Medical Centre in time', 'وقت پر الحسیب میڈیکل سینٹر پہنچائیں', 'وقت تي الحسيب ميڊيڪل سينٽر پهچايو') },
    ],
    outro: [say('parveen', 'The doctor just called. The fever is going down. You did that.', 'ابھی ڈاکٹر کا فون آیا۔ بخار اتر رہا ہے۔ یہ تم نے کیا ہے۔')],
  },
  {
    id: 's_guard', chapter: 8, title: t('The Purse on the Bench', 'بینچ پر پڑا پرس', 'بينچ تي پيل پرس'), giver: 'sherkhan', place: 'meezan_bank', reward: 500,
    intro: [
      say('sherkhan', 'I guard this bank. Nobody robs it. But people forget things every single day.', 'میں اس بینک کا چوکیدار ہوں۔ کوئی ڈاکا نہیں ڈالتا، مگر لوگ روز کچھ نہ کچھ بھول جاتے ہیں۔'),
      say('sherkhan', 'A lady left her purse on my bench. She smelled of roses, and she was asking for wedding cloth.', 'ایک خاتون اپنا پرس میری بینچ پر چھوڑ گئیں۔ گلاب کی خوشبو تھی، اور شادی کے کپڑے کا پوچھ رہی تھیں۔'),
    ],
    objectives: [
      { type: 'goto', place: 'macca_perfumes', text: t('Ask at Macca Perfumes', 'مکہ پرفیومز پر پوچھیں', 'مڪه پرفيومز تي پڇو') },
      {
        type: 'goto', place: 'aziz_cloth', text: t('Ask at Hafiz Abdul Aziz Cloth House', 'حافظ عبدالعزیز کلاتھ ہاؤس پر پوچھیں', 'حافظ عبدالعزيز ڪلاٿ هائوس تي پڇو'),
        lines: [say('you', 'Rose perfume, yes, ten minutes ago. Then she went to look at cloth.', 'گلاب کا عطر، ہاں، دس منٹ پہلے۔ پھر وہ کپڑا دیکھنے چلی گئیں۔')],
      },
      {
        type: 'talk', actor: 'shazia', place: 'alnoor_cloth', text: t('Find the lady at Al Noor Cloth Shop', 'خاتون کو النور کلاتھ شاپ پر ڈھونڈیں', 'خاتون کي النور ڪپڙي جي دڪان تي ڳوليو'),
        dialogue: [
          say('you', 'Excuse me, did you leave a purse at the bank?', 'معاف کیجیے، کیا آپ بینک میں پرس بھول آئی ہیں؟'),
          say('shazia', 'My purse! My whole salary is in it. I teach at the girls\' high school, and I was about to cry in public.', 'میرا پرس! اس میں میری پوری تنخواہ ہے۔ میں گرلز ہائی اسکول میں پڑھاتی ہوں، اور ابھی سب کے سامنے رونے والی تھی۔'),
          say('you', 'Thank the guard, not me. He remembered your perfume.', 'شکریہ چوکیدار کا کریں، میرا نہیں۔ اسے آپ کی خوشبو یاد تھی۔'),
        ],
      },
    ],
    outro: [say('shazia', 'Then tell him the rose perfume was worth every rupee. And come to our school, the children should meet an honest person.', 'تو اسے کہنا گلاب کا عطر پیسے وصول کر گیا۔ اور ہمارے اسکول آنا، بچوں کو ایک ایماندار انسان سے ملنا چاہیے۔')],
  },
  {
    id: 's_school', chapter: 8, title: t('The Late School Van', 'لیٹ اسکول وین', 'دير سان ايندڙ اسڪول وين'), giver: 'shazia', place: 'millat_school', reward: 900,
    intro: [
      say('shazia', 'The school van has a flat tyre, and the exam starts soon. Four students and not one of them is worried.', 'اسکول وین کا ٹائر پنکچر ہے، اور امتحان شروع ہونے والا ہے۔ چار طالب علم ہیں اور کسی کو فکر نہیں۔'),
      say('shazia', 'Collect them, please. And no racing, their mothers all know me.', 'انہیں لے آؤ۔ اور ریس نہیں لگانی، سب کی مائیں مجھے جانتی ہیں۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'van', place: 'millat_school', text: t('Get in the school van', 'اسکول وین میں بیٹھیں', 'اسڪول وين ۾ ويهو') },
      {
        type: 'escort', comfort: true, time: 600, text: t('Bring the students to the boys\' high school', 'طلبہ کو بوائز ہائی اسکول پہنچائیں', 'شاگردن کي بوائز هاءِ اسڪول پهچايو'),
        stops: [{ kind: 'pickup', place: 'millat_school', count: 2, char: 'student_m' }, { kind: 'pickup', place: 'urdu_school', count: 2, char: 'student_m' }, { kind: 'drop', place: 'boys_high', count: 4 }],
      },
    ],
    outro: [say('shazia', 'In their seats, with two minutes to spare. If they fail now, it is their own work.', 'سب اپنی جگہ بیٹھے ہیں، دو منٹ پہلے۔ اب فیل ہوئے تو اپنی محنت سے ہوں گے۔')],
  },
  {
    id: 's_battery', chapter: 8, title: t('Batteries for the Bazaar', 'بازار کے لیے بیٹریاں', 'بازار لاءِ بيٽريون'), giver: 'saleem', place: 'naeem_autos', reward: 1_100,
    intro: [
      say('saleem', 'Load shedding from six o\'clock, and half the bazaar has dead batteries. Good for me, bad for ice cream.', 'چھ بجے سے لوڈ شیڈنگ ہے، اور آدھے بازار کی بیٹریاں ختم ہیں۔ میرے لیے اچھا، آئس کریم کے لیے برا۔'),
      say('saleem', 'Take these from the highway into town. They are heavy, so brake early.', 'یہ ہائی وے سے شہر لے جاؤ۔ بھاری ہیں، بریک پہلے لگانا۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'van', place: 'naeem_autos', text: t('Get in the loaded van', 'سامان والی وین میں بیٹھیں', 'سامان واري وين ۾ ويهو') },
      { type: 'deliver', places: ['kashif_autos', 'hamid_electric', 'samo_market'], cargo: 'batteries', time: 600, text: t('Deliver to New Kashif Autos, Hamid Electric and Samo Market', 'نیو کاشف آٹوز، حامد الیکٹرک اور سمو مارکیٹ پہنچائیں', 'نيو ڪاشف آٽوز، حامد اليڪٽرڪ ۽ سمو مارڪيٽ پهچايو') },
    ],
    outro: [say('saleem', 'The lights went out, and the bazaar did not even notice. That is what I call business.', 'بجلی گئی اور بازار کو پتا بھی نہیں چلا۔ اسے کہتے ہیں کاروبار۔')],
  },
  {
    id: 's_photo', chapter: 8, title: t('A Calendar of Sakrand', 'سکرنڈ کا کیلنڈر', 'سڪرنڊ جو ڪئلينڊر'), giver: 'raju', place: 'color_photo', reward: 700,
    intro: [
      say('raju', 'Every calendar on every wall shows Swiss mountains. Who here has ever seen a Swiss mountain?', 'ہر دیوار کے کیلنڈر پر سوئٹزرلینڈ کے پہاڑ ہیں۔ یہاں کس نے سوئٹزرلینڈ کا پہاڑ دیکھا ہے؟'),
      say('raju', 'I want our town on it. The green mosque, a real grocery shop, and the station. Take my camera.', 'میں اس پر اپنا شہر چاہتا ہوں۔ سبز مسجد، ایک اصلی کریانے کی دکان، اور اسٹیشن۔ میرا کیمرہ لو۔'),
    ],
    objectives: [
      { type: 'photo', places: ['faizan_shahi', 'faqeer_grocery', 'station'], maxDistance: 45, text: t('Photograph the green mosque, Faqeer Mohammad\'s shop and the station', 'سبز مسجد، فقیر محمد کی دکان اور اسٹیشن کی تصویر لیں', 'سائي مسجد، فقير محمد جي دڪان ۽ اسٽيشن جي تصوير ڪڍو') },
      { type: 'goto', place: 'color_photo', text: t('Bring the pictures to the photo studio', 'تصویریں فوٹو اسٹوڈیو لے جائیں', 'تصويرون فوٽو اسٽوڊيو وٺي وڃو') },
    ],
    outro: [say('raju', 'Look at that light on the shutters. January is the station, and the grocery shop gets my favourite month.', 'شٹروں پر یہ روشنی دیکھو۔ جنوری میں اسٹیشن، اور کریانے کی دکان کو میرا پسندیدہ مہینہ ملے گا۔')],
  },
  {
    id: 's_chingchi', chapter: 8, title: t('Six Seats, One Song', 'چھ سیٹیں، ایک گانا', 'ڇهه سيٽون، هڪ گانو'), giver: 'bashir', place: 'nawabshah_mor', reward: 750,
    intro: [
      say('bashir', 'My back has given up, and a chingchi does not drive itself. Six seats, one song, and brakes that mostly agree.', 'میری کمر جواب دے گئی ہے، اور چنگچی خود نہیں چلتی۔ چھ سیٹیں، ایک گانا، اور بریک جو اکثر مان جاتے ہیں۔'),
      say('bashir', 'Stop where they wave, and go slowly over the bumps. The passengers forgive everything except their knees.', 'جہاں ہاتھ دیں وہاں رکنا، اور جھٹکوں پر آہستہ۔ سواریاں سب معاف کر دیتی ہیں، گھٹنوں کی چوٹ نہیں۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'chingchi', place: 'nawabshah_mor', text: t('Get in Bashir\'s chingchi', 'بشیر کی چنگچی میں بیٹھیں', 'بشير جي چنگچيءَ ۾ ويهو') },
      {
        type: 'escort', text: t('Drive the route: pick people up and drop them where they want to go', 'روٹ پر چلیں: سواریاں بٹھائیں اور منزل پر اتاریں', 'روٽ تي هلو: سواريون ويهاريو ۽ منزل تي لاهيو'),
        stops: [
          { kind: 'pickup', place: 'station', count: 3 }, { kind: 'drop', place: 'mallah_house', count: 1 }, { kind: 'pickup', place: 'safehouse', count: 2, char: 'woman_elder' },
          { kind: 'drop', place: 'sabzi_mandi', count: 2 }, { kind: 'pickup', place: 'dilshad_hotel', count: 2, char: 'labourer' }, { kind: 'drop', place: 'hospital', count: 4 },
        ],
      },
    ],
    outro: [say('bashir', 'Everyone paid, and nobody fell out! Tomorrow my back may hurt again, you never know.', 'سب نے کرایہ دیا، اور کوئی گرا بھی نہیں! کل بھی کمر میں درد ہو سکتا ہے، کیا پتا۔')],
  },
  {
    id: 's_loader', chapter: 8, title: t('Bananas Before Breakfast', 'ناشتے سے پہلے کیلے', 'ناشتي کان اڳ ڪيلا'), giver: 'qasim', place: 'fruit_market', reward: 850, fragile: true,
    intro: [
      say('qasim', 'The trucks came at dawn, and half the town has no fruit yet. My loader is full and my driver is asleep.', 'ٹرک فجر کے وقت آئے، اور آدھے شہر کو ابھی پھل نہیں ملا۔ لوڈر بھرا ہوا ہے اور ڈرائیور سویا ہوا ہے۔'),
      say('qasim', 'Bananas remember every pothole. Bring them whole, and the best box is yours.', 'کیلوں کو ہر گڑھا یاد رہتا ہے۔ ثابت پہنچاؤ، تو سب سے اچھی پیٹی تمہاری۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'loader', place: 'fruit_market', loaded: true, text: t('Get in the loaded pickup', 'بھرے ہوئے لوڈر میں بیٹھیں', 'ڀريل لوڊر ۾ ويهو') },
      { type: 'deliver', places: ['nawabshah_mor', 'faqeer_grocery', 'sabzi_mandi'], cargo: 'fruit', time: 720, text: t('Bring the fruit to three sellers', 'پھل تین دکانداروں تک پہنچائیں', 'ميوو ٽن دڪاندارن تائين پهچايو') },
    ],
    outro: [say('qasim', 'Three shops, and not one bruised banana. My driver can sleep until Friday.', 'تین دکانیں، اور ایک کیلا بھی خراب نہیں۔ اب میرا ڈرائیور جمعے تک سو سکتا ہے۔')],
  },
  {
    id: 's_donkey', chapter: 8, title: t('The King of the Market', 'منڈی کا بادشاہ', 'منڊيءَ جو بادشاهه'), giver: 'ramzan', place: 'sabzi_mandi', reward: 650,
    intro: [
      say('ramzan', 'This is Badshah. He is the king of this market, and he knows it. Flour for three shops, please.', 'یہ بادشاہ ہے۔ اس منڈی کا بادشاہ، اور اسے معلوم بھی ہے۔ تین دکانوں کا آٹا پہنچانا ہے۔'),
      say('ramzan', 'Never hurry him. He has one speed, and it is the right one.', 'اسے جلدی مت کروانا۔ اس کی ایک ہی رفتار ہے، اور وہی ٹھیک ہے۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'donkey_cart', place: 'sabzi_mandi', loaded: true, text: t('Get on the donkey cart', 'گدھا گاڑی پر بیٹھیں', 'گڏهه گاڏيءَ تي ويهو') },
      { type: 'deliver', places: ['bughio_market', 'cinema_chowk', 'abrar_market'], cargo: 'flour', text: t('Take the flour through the lanes to three shops', 'آٹا گلیوں سے تین دکانوں تک پہنچائیں', 'اٽو گهٽين مان ٽن دڪانن تائين پهچايو') },
    ],
    outro: [say('ramzan', 'He is not even tired. He likes you. He does not like anyone, so remember this day.', 'تھکا بھی نہیں۔ تم اسے پسند آئے ہو۔ اسے کوئی پسند نہیں آتا، یہ دن یاد رکھنا۔')],
  },
];
