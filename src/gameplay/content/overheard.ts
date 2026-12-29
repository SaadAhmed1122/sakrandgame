import type { Localized } from '../../core/contracts';

/** Where a conversation fits. `any` fits everywhere. */
export type Scene = 'any' | 'market' | 'travel' | 'field' | 'play' | 'night';
export type Sex = 'm' | 'f';
/** `key` and `cast` belong to Urdu, where every role has its own reader. One line alone is a remark in passing. */
export interface Overheard { scene: Scene; lines: readonly Localized[]; key?: string; cast?: readonly Sex[] }

/** Sindhi first: it must be exactly the sentence in Common Voice, because scripts/voice/build_sindhi.py looks the recording up by it. */
const o = (sd: string, en: string, ur: string): Localized => ({ en, ur, sd });

/** What people in the street say to each other. Two speakers take turns, the first line belongs to the first one. */
export const OVERHEARD: readonly Overheard[] = [
  { scene: 'any', lines: [
    o('السلام عليڪم', 'Peace be upon you.', 'السلام علیکم'), o('ڪهڙا حال آهن', 'How are things?', 'کیا حال ہیں؟'),
    o('مان بلڪل ٺيڪ آهيان', 'I am perfectly well.', 'میں بالکل ٹھیک ہوں'), o('الله جو شڪر آهي', 'Thanks be to God.', 'اللہ کا شکر ہے'),
  ] },
  { scene: 'any', lines: [
    o('اڄ موسم ڪيئن آهي؟', 'How is the weather today?', 'آج موسم کیسا ہے؟'), o('اڄ سخت گرمي آهي', 'It is very hot today.', 'آج سخت گرمی ہے'),
    o('ڪهڙي خراب موسم آهي!', 'What awful weather!', 'کیسا خراب موسم ہے!'), o('هلو هلون، الله خير ڪندو.', 'Come, let us go. God will make it well.', 'چلو چلیں، اللہ خیر کرے گا۔'),
  ] },
  { scene: 'any', lines: [
    o('شادي ڪڏھن ڪندين؟', 'When will you get married?', 'شادی کب کرو گے؟'), o('مان شادي شده آهيان.', 'I am married.', 'میں شادی شدہ ہوں۔'),
    o('اها منهنجي غلطي هئي.', 'That was my mistake.', 'یہ میری غلطی تھی۔'), o('ڪو مسئلو ناهي ڀاءُ.', 'No problem, brother.', 'کوئی مسئلہ نہیں بھائی۔'),
  ] },
  { scene: 'any', lines: [
    o('مون کي پئسا ڏي.', 'Give me money.', 'مجھے پیسے دو۔'), o('پوء ڪيترو پئسا؟', 'How much money, then?', 'پھر کتنے پیسے؟'),
    o('پنج سؤ رپيا به ڪم نه ايندا', 'Even five hundred rupees will not do.', 'پانچ سو روپے بھی کام نہیں آئیں گے'), o('تون ڏاڍو لالچي آهين', 'You are very greedy.', 'تم بہت لالچی ہو'),
    o('ها، مان ادا ڪندس.', 'Yes, I will pay.', 'ہاں، میں ادا کروں گا۔'),
  ] },
  { scene: 'any', lines: [
    o('ڀاءُ، فين آن ڪر', 'Brother, switch on the fan.', 'بھائی، پنکھا چلاؤ'), o('نه ٽيليفون، نه بجلي.', 'No telephone, no electricity.', 'نہ ٹیلیفون، نہ بجلی۔'),
    o('ڇا هن ڀيري به لوڊشيڊنگ ٿيندي؟', 'Will there be power cuts this time too?', 'کیا اس بار بھی لوڈشیڈنگ ہوگی؟'), o('اڄ به ائين ئي آهي.', 'It is the same today.', 'آج بھی ایسا ہی ہے۔'),
    o('اها حالت آهي اسان جي.', 'That is the state we are in.', 'یہ حالت ہے ہماری۔'),
  ] },
  { scene: 'any', lines: [
    o('مان ٺيڪ آهيان ڀاءُ توهان ڪيئن آهيو؟', 'I am well, brother. How are you?', 'میں ٹھیک ہوں بھائی، آپ کیسے ہیں؟'), o('مون کي ڏند درد آهي', 'I have a toothache.', 'میرے دانت میں درد ہے'),
    o('ڳوٺ ۾ ڊاڪٽرن جي کوٽ آهي', 'The village is short of doctors.', 'گاؤں میں ڈاکٹروں کی کمی ہے'), o('هتي طبي سهولتون تمام مهانگيون آهن.', 'Medical care is very expensive here.', 'یہاں علاج بہت مہنگا ہے۔'),
    o('سڀ ڪجھ ٺيڪ ٿي ويندو', 'Everything will be all right.', 'سب کچھ ٹھیک ہو جائے گا'),
  ] },
  { scene: 'any', lines: [
    o('تون ڇا پيئندين', 'What will you drink?', 'تم کیا پیو گے؟'), o('چانهه جو پيالو ڪافي آهي.', 'A cup of tea is enough.', 'چائے کا ایک پیالہ کافی ہے۔'),
    o('اڄ کاڌو تمام سٺو آهي', 'The food is very good today.', 'آج کھانا بہت اچھا ہے'), o('مون کي بک تمام گهٽ آهي', 'I am not very hungry.', 'مجھے بھوک بہت کم ہے'),
    o('نه پڇو، نه پڇو، کائو کائو', 'Do not ask, do not ask. Eat, eat!', 'مت پوچھو، مت پوچھو، کھاؤ کھاؤ'),
  ] },
  { scene: 'any', lines: [
    o('ٻار وڏا ٿي ويا آهن.', 'The children have grown up.', 'بچے بڑے ہو گئے ہیں۔'), o('مان به ان ئي اسڪول ۾ پڙهندو هوس.', 'I used to study in that same school.', 'میں بھی اسی اسکول میں پڑھتا تھا۔'),
    o('اسان کي اهو وقت ياد آهي.', 'We remember that time.', 'ہمیں وہ وقت یاد ہے۔'), o('صحيح ٿا چئو ڀاءُ', 'You are right, brother.', 'صحیح کہتے ہو بھائی'),
  ] },
  { scene: 'any', lines: [
    o('تون ڇا ڪري رهيو آهين؟', 'What are you doing?', 'تم کیا کر رہے ہو؟'), o('مون کي هڪ ڳالهه پڇڻ ڏي', 'Let me ask you something.', 'مجھے ایک بات پوچھنے دو'),
    o('مان ٿورڙو مصروف آهيان.', 'I am a little busy.', 'میں تھوڑا مصروف ہوں۔'), o('خير، ڪو مسئلو ناهي', 'Well, no problem.', 'خیر، کوئی مسئلہ نہیں'),
    o('مان ٻن منٽن ۾ واپس ايندس', 'I will be back in two minutes.', 'میں دو منٹ میں واپس آؤں گا'),
  ] },
  { scene: 'any', lines: [
    o('توهان جو نالو ڇا آهي؟', 'What is your name?', 'آپ کا نام کیا ہے؟'), o('منهنجو نالو احمد آھي.', 'My name is Ahmed.', 'میرا نام احمد ہے۔'),
    o('توهان ڪيترا ڀائر آهيو', 'How many brothers are you?', 'آپ کتنے بھائی ہیں؟'), o('اسان پنج ڀائر آهيون.', 'We are five brothers.', 'ہم پانچ بھائی ہیں۔'),
    o('توهان سان ملي خوشي ٿي', 'It was a pleasure to meet you.', 'آپ سے مل کر خوشی ہوئی'),
  ] },
  { scene: 'market', lines: [
    o('ڀاڄيون تمام مهانگيون ٿي ويون آهن', 'Vegetables have become very expensive.', 'سبزیاں بہت مہنگی ہو گئی ہیں'),
    o('کير، گيهه، الو، ٽماٽو، سڀ ڪجهه مهانگو ٿي ويو آهي', 'Milk, ghee, potatoes, tomatoes, everything has become expensive.', 'دودھ، گھی، آلو، ٹماٹر، سب کچھ مہنگا ہو گیا ہے'),
    o('اسان جي حالت ڏسو.', 'Look at the state we are in.', 'ہماری حالت دیکھو۔'), o('انشاالله جلد سڀ ٺيڪ ٿي ويندو', 'God willing, everything will soon be fine.', 'ان شاء اللہ جلد سب ٹھیک ہو جائے گا'),
  ] },
  { scene: 'market', lines: [
    o('ان جي قيمت ڪيتري آهي؟', 'What does this cost?', 'اس کی قیمت کتنی ہے؟'), o('مھرباني ڪري پئسا ڳڻيو', 'Please count the money.', 'مہربانی کر کے پیسے گنو'),
    o('مون کي ٺڳيو ويو آهي', 'I have been cheated!', 'مجھے ٹھگا گیا ہے'), o('نه نه، ڪو مسئلو ناهي', 'No, no, there is no problem.', 'نہیں نہیں، کوئی مسئلہ نہیں'),
  ] },
  { scene: 'market', lines: [
    o('ڪم هلي ٿو.', 'Work goes on.', 'کام چل رہا ہے۔'), o('گراهڪ نه اچي رهيا آهن.', 'Customers are not coming.', 'گاہک نہیں آ رہے۔'),
    o('مهانگائي ٿيڻي آهي.', 'Prices are bound to rise.', 'مہنگائی ہونی ہے۔'), o('بلڪل ائين ئي آهي.', 'It is exactly so.', 'بالکل ایسا ہی ہے۔'),
  ] },
  { scene: 'travel', lines: [
    o('توهان ڪٿان جا آهيو', 'Where are you from?', 'آپ کہاں کے ہیں؟'), o('مان لاڙڪاڻي جو آھيان.', 'I am from Larkana.', 'میں لاڑکانہ کا ہوں۔'),
    o('مون کي ڄامشوري وڃڻو آھي.', 'I have to go to Jamshoro.', 'مجھے جامشورو جانا ہے۔'), o('مهرباني ڪري انتظار ڪريو', 'Please wait.', 'مہربانی کر کے انتظار کریں'),
  ] },
  { scene: 'travel', lines: [
    o('اڄ صبح مان دير سان جاڳيس', 'I woke up late this morning.', 'آج صبح میں دیر سے جاگا'), o('منهنجي واچ تي لڳ ڀڳ ٻارهن ٿيا آهن', 'It is nearly twelve by my watch.', 'میری گھڑی میں تقریباً بارہ بجے ہیں'),
    o('مون کي آفيس وڃڻو آهي', 'I have to go to the office.', 'مجھے دفتر جانا ہے'), o('وڃڻ جو وقت آهي، خدا حافظ', 'It is time to go. Goodbye.', 'جانے کا وقت ہے، خدا حافظ'),
  ] },
  { scene: 'field', lines: [
    o('فصل هڪ امتحان وانگر آهي', 'A crop is like an exam.', 'فصل ایک امتحان کی طرح ہے'), o('ڪپهه پوکيندا هئاسين.', 'We used to grow cotton.', 'ہم کپاس بوتے تھے۔'),
    o('مينهن وسڻ وارو آهي', 'It is about to rain.', 'بارش ہونے والی ہے'), o('الله جو شڪر آهي', 'Thanks be to God.', 'اللہ کا شکر ہے'),
  ] },
  { scene: 'play', lines: [
    o('اڄ موڊ ڇا آهي، کيڏندين؟', 'What is the mood today, will you play?', 'آج موڈ کیا ہے، کھیلو گے؟'), o('مان ھڪ رانديگر آھيان.', 'I am a player.', 'میں ایک کھلاڑی ہوں۔'),
    o('اڄ ڪرڪيٽ ٽورنامينٽ ٿي رهيو آهي', 'There is a cricket tournament today.', 'آج کرکٹ ٹورنامنٹ ہو رہا ہے'), o('مان هاڻي تيار آهيان', 'I am ready now.', 'میں اب تیار ہوں'),
    o('سو اچو ته شروع ڪريون', 'So let us begin.', 'تو آؤ شروع کریں'),
  ] },
  { scene: 'night', lines: [
    o('مان صبح جو سوير اٿندس', 'I will get up early in the morning.', 'میں صبح سویرے اٹھوں گا'), o('رات جو سلام. سڀاڻي ملندا سين', 'Good night. We will meet tomorrow.', 'شب بخیر۔ کل ملیں گے'),
    o('سڀاڻي ملنداسين.', 'See you tomorrow.', 'کل ملیں گے۔'),
  ] },
  { scene: 'any', lines: [
    o('تون اداس لڳين ٿو', 'You look sad.', 'تم اداس لگتے ہو'), o('مان ٽينشن ۾ آهيان', 'I am under a lot of stress.', 'میں ٹینشن میں ہوں'), o('تون فڪر نه ڪر', 'Do not worry about it.', 'تم فکر نہ کرو'), o('بس ائين ئي آهي.', 'That is just how it is.', 'بس ایسا ہی ہے۔'), o('خدا توهان تي رحم ڪري', 'May God have mercy on you.', 'خدا آپ پر رحم کرے'),
  ] },
  { scene: 'any', lines: [
    o('ڪٿي پهچي ويا آهيو؟', 'Where have you got to?', 'کہاں پہنچ گئے ہو؟'), o('مان ڳوٺ ۾ آهيان.', 'I am in the village.', 'میں گاؤں میں ہوں۔'), o('ڪڏهن ايندو؟', 'When will he come?', 'کب آئے گا؟'), o('مان موٽي ايندس', 'I will come back.', 'میں لوٹ آؤں گا'),
  ] },
  { scene: 'any', lines: [
    o('توهان ڪٿي رهندا آهيو', 'Where do you live?', 'آپ کہاں رہتے ہیں'), o('مان خانيوال جو آهيان', 'I am from Khanewal.', 'میں خانیوال کا ہوں'), o('تون هتي ڇو آيو آهين؟', 'Why have you come here?', 'تم یہاں کیوں آئے ہو؟'), o('مون کي هڪ ڪم ڪر', 'Do one thing for me.', 'میرا ایک کام کرو'),
  ] },
  { scene: 'any', lines: [
    o('اڄ گرمي پد ڇا آهي؟', 'What is the temperature today?', 'آج درجہ حرارت کیا ہے؟'), o('موسم اڄ به برقرار آهي', 'The weather is still the same today.', 'موسم آج بھی ویسا ہی ہے'), o('پاڻي ڪيترو ٿڌو آهي؟', 'How cold is the water?', 'پانی کتنا ٹھنڈا ہے؟'), o('مان اڃايل آهيان', 'I am thirsty.', 'میں پیاسا ہوں'),
  ] },
  { scene: 'any', lines: [
    o('مون توکي خط لکيو', 'I wrote you a letter.', 'میں نے تمہیں خط لکھا'), o('مون کي نه ملي.', 'I never got it.', 'مجھے نہیں ملا۔'), o('اهو ڪٿي هجڻ گهرجي؟', 'Where should it be?', 'اسے کہاں ہونا چاہیے؟'), o('مونکي خبر ناهي', 'I have no idea.', 'مجھے خبر نہیں'),
  ] },
  { scene: 'travel', lines: [
    o('ڇا توهان وٽ ڪار آهي', 'Do you have a car?', 'کیا آپ کے پاس کار ہے'), o('مون وٽ هڪ ڪار آهي.', 'I have a car.', 'میرے پاس ایک کار ہے۔'), o('موٽر وي بند ٿي وئي.', 'The motorway has been closed.', 'موٹر وے بند ہو گئی۔'), o('پوءِ ڇا ڪجي؟', 'Then what should we do?', 'پھر کیا کیا جائے؟'), o('بس ذريعي وڃو', 'Go by bus.', 'بس سے جاؤ'),
  ] },
  { scene: 'travel', lines: [
    o('لائبريري ڪٿي آهي؟', 'Where is the library?', 'لائبریری کہاں ہے؟'), o('سامهون بازار آهي.', 'The bazaar is straight ahead.', 'سامنے بازار ہے۔'), o('اڳيان ڇا آهي؟', 'What comes after that?', 'آگے کیا ہے؟'), o('پهرين ساڄي موڙ', 'The first turn on the right.', 'پہلا دایاں موڑ'),
  ] },
  { scene: 'market', lines: [
    o('ڇا وڪڻي رهيا آهيو؟', 'What are you selling?', 'کیا بیچ رہے ہو؟'), o('زيتون جو تيل', 'Olive oil.', 'زیتون کا تیل'), o('ان ۾ ڇا غلط آهي؟', 'What is wrong with it?', 'اس میں کیا غلط ہے؟'), o('شام جو سامان ملي ٿو.', 'The goods come in the evening.', 'شام کو سامان ملتا ہے۔'), o('مان سمجهندس ڀاءُ.', 'I will understand, brother.', 'میں سمجھ جاؤں گا بھائی۔'),
  ] },
  { scene: 'play', lines: [
    o('تياري ڪيئن هئي؟', 'How did the preparation go?', 'تیاری کیسی تھی؟'), o('مان محنت ڪريان ٿو', 'I am working hard.', 'میں محنت کرتا ہوں'), o('ڇا استاد اچي ويو آهي؟', 'Has the teacher arrived?', 'کیا استاد آ گئے ہیں؟'), o('سڀاڻي اچي يا نه', 'He may come tomorrow, or not.', 'کل آئے یا نہ آئے'),
  ] },
  { scene: 'night', lines: [
    o('بس هڪ سٺي شام آهي.', 'It is simply a fine evening.', 'بس ایک اچھی شام ہے۔'), o('اڄ رات هتي آرام ڪر', 'Rest here tonight.', 'آج رات یہاں آرام کرو'), o('مان وڃان ٿو.', 'I am leaving now.', 'میں جا رہا ہوں۔'), o('سڀاڻي وقت ملندو.', 'There will be time tomorrow.', 'کل وقت ملے گا۔'),
  ] },
];

/** Said to nobody in particular, to the player, or into a telephone. */
export const REMARKS: readonly Overheard[] = [
  o('السلام عليڪم', 'Peace be upon you.', 'السلام علیکم'), o('ڪهڙا حال آهن', 'How are things?', 'کیا حال ہیں؟'), o('اڄ سخت گرمي آهي', 'It is very hot today.', 'آج سخت گرمی ہے'),
  o('مان بس اسٽاپ تي آهيان.', 'I am at the bus stop.', 'میں بس اسٹاپ پر ہوں۔'), o('مان ٻن منٽن ۾ واپس ايندس', 'I will be back in two minutes.', 'میں دو منٹ میں واپس آؤں گا'),
  o('ڪجھ به نه، مان دڪان تي آهيان.', 'Nothing, I am at the shop.', 'کچھ نہیں، میں دکان پر ہوں۔'), o('هلو هلون، الله خير ڪندو.', 'Come, let us go. God will make it well.', 'چلو چلیں، اللہ خیر کرے گا۔'),
  o('مينهن وسڻ وارو آهي', 'It is about to rain.', 'بارش ہونے والی ہے'), o('سائين، هي حال آهي', 'Sir, this is how things are.', 'سائیں، یہ حال ہے'), o('تون هاڻي ڪاٿي آهين؟', 'Where are you now?', 'تم اب کہاں ہو؟'),
  o('روڊ بلاڪ نه ڪريو.', 'Do not block the road.', 'سڑک بند نہ کرو۔'), o('مون کي آفيس وڃڻو آهي', 'I have to go to the office.', 'مجھے دفتر جانا ہے'),
].map((l) => ({ scene: 'any', lines: [l] }));

/** When Sindhi is the spoken language, the player talks with men in the street in these words. The other person begins. */
export const TALKS: readonly (readonly Localized[])[] = [
  [o('السلام عليڪم', 'Peace be upon you.', 'السلام علیکم'), o('ڪهڙا حال آهن', 'How are things?', 'کیا حال ہیں؟'), o('الله جو شڪر آهي', 'Thanks be to God.', 'اللہ کا شکر ہے'), o('توهان سان ملي خوشي ٿي', 'It was a pleasure to meet you.', 'آپ سے مل کر خوشی ہوئی')],
  [o('تون پگهر ۾ غرق آهين', 'You are drenched in sweat.', 'تم پسینے میں ڈوبے ہو'), o('مان گرميءَ کي برداشت نٿو ڪري سگهان', 'I cannot stand the heat.', 'میں گرمی برداشت نہیں کر سکتا'), o('تون ڇا پيئندين', 'What will you drink?', 'تم کیا پیو گے؟'), o('مان ليمن پاڻي پيئندس', 'I will drink lemon water.', 'میں لیموں پانی پیوں گا')],
  [o('توهان ڪٿان جا آهيو', 'Where are you from?', 'آپ کہاں کے ہیں؟'), o('مان ڪراچي مان آهيان.', 'I have come from Karachi.', 'میں کراچی سے ہوں۔'), o('اهو اڄ هڪ وڏو شهر آهي.', 'It is a big city today.', 'وہ آج ایک بڑا شہر ہے۔'), o('ها اسان کي خبر آهي.', 'Yes, we know.', 'ہاں، ہمیں معلوم ہے۔')],
  [o('مون کي پئسا ڏي.', 'Give me money.', 'مجھے پیسے دو۔'), o('پوء ڪيترو پئسا؟', 'How much money, then?', 'پھر کتنے پیسے؟'), o('پنج سؤ رپيا به ڪم نه ايندا', 'Even five hundred rupees will not do.', 'پانچ سو روپے بھی کام نہیں آئیں گے'), o('مون کي بيوقوف نه ڪر', 'Do not make a fool of me.', 'مجھے بیوقوف مت بناؤ')],
  [o('شادي ڪڏھن ڪندين؟', 'When will you get married?', 'شادی کب کرو گے؟'), o('مون کي بلڪل خبر ناهي', 'I have no idea at all.', 'مجھے بالکل معلوم نہیں'), o('انشاالله جلد سڀ ٺيڪ ٿي ويندو', 'God willing, everything will soon be fine.', 'ان شاء اللہ جلد سب ٹھیک ہو جائے گا')],
  [o('هي شهر ايترو اداس نه هو', 'This town was not so sad.', 'یہ شہر اتنا اداس نہ تھا'), o('اسان کي اهو وقت ياد آهي.', 'We remember that time.', 'ہمیں وہ وقت یاد ہے۔'), o('صحيح ٿا چئو ڀاءُ', 'You are right, brother.', 'صحیح کہتے ہو بھائی'), o('سڀاڻي ملنداسين.', 'See you tomorrow.', 'کل ملیں گے۔')],
  [o('اڄ موڊ ڇا آهي، کيڏندين؟', 'What is the mood today, will you play?', 'آج موڈ کیا ہے، کھیلو گے؟'), o('ها، مان ڪري سگهان ٿو.', 'Yes, I can.', 'ہاں، میں کر سکتا ہوں۔'), o('سو اچو ته شروع ڪريون', 'So let us begin.', 'تو آؤ شروع کریں'), o('مان ٻن منٽن ۾ واپس ايندس', 'I will be back in two minutes.', 'میں دو منٹ میں واپس آؤں گا')],
];

export const SHOUTS_SD: Readonly<Record<'car' | 'near' | 'hurt', readonly Localized[]>> = {
  car: [o('تون ڇا ڪري رهيو آهين؟', 'What are you doing?', 'تم کیا کر رہے ہو؟'), o('هو بلڪل بي شرم آهي', 'He has no shame at all.', 'یہ بالکل بے شرم ہے')],
  near: [o('خيال رکجو', 'Take care!', 'خیال رکھنا'), o('ڇا تون چريو آهين؟', 'Are you crazy?', 'کیا تم پاگل ہو؟')],
  hurt: [o('ڇا تون چريو آهين؟', 'Are you crazy?', 'کیا تم پاگل ہو؟'), o('هو بلڪل بي شرم آهي', 'He has no shame at all.', 'یہ بالکل بے شرم ہے')],
};

/** Urdu, for scripts/voice/build_urdu.py. The Urdu text is matched without punctuation, so it can be written properly here. */
const u = (ur: string, en: string): Localized => ({ en, ur });
const c = (key: string, scene: Scene, cast: readonly Sex[], ...lines: readonly Localized[]): Overheard => ({ key, scene, cast, lines });

export const OVERHEARD_UR: readonly Overheard[] = [
  c('hello', 'any', ['f', 'f'], u('کیسے ہیں آپ؟', 'How are you?'), u('ہاں صحت ٹھیک ہو۔', 'Yes, may health be good.'), u('آج موسم تھوڑا اچھا ہے', 'The weather is a little better today.'), u('چلو اللہ خیر کرے گا۔', 'Well, God will make it good.')),
  c('milk', 'market', ['f', 'f'], u('دودھ گھی الو ٹماٹر سب مہنگا ہوگیا', 'Milk, ghee, potatoes, tomatoes: it has all become expensive.'), u('مہنگائی اور ہونی ہے۔', 'Prices will rise even more.'), u('چلو اللہ خیر کرے گا۔', 'Well, God will make it good.')),
  c('dinner', 'any', ['f', 'f'], u('آج تو کھانا بہت اچھا بنا ہے', 'The food has turned out very well today.'), u('مجھے بہت کم بھوک لگتی ہے', 'I am seldom hungry.'), u('رات کا کھانا خود پکائیں گے', 'We will cook dinner ourselves.'), u('آپ کی دعوت کا شکریہ', 'Thank you for the invitation.')),
  c('fan', 'any', ['f', 'f'], u('کتنا خراب موسم ہے!', 'What awful weather!'), u('گرمیاں آنے والی ہیں', 'Summer is coming.'), u('مجھے بہت پسینہ آ رہا ہے', 'I am sweating a lot.'), u('پنکھا تیز کردو', 'Turn the fan up.')),
  c('teabag', 'any', ['f', 'f'], u('ایک کپ چائے کا کہ دو بس۔', 'Just order one cup of tea.'), u('ٹی بیگ والی بھی کوئی چائے ہوتی ہے؟', 'Is tea from a tea bag even tea?'), u('ٹھیک ہے جناب', 'Very well, sir.')),
  c('clock', 'any', ['f', 'f'], u('میری گھڑی پیچھے ہے', 'My watch is slow.'), u('میری گھڑی پر بارہ بجنے والے ہیں', 'It is nearly twelve by my watch.'), u('یہ میری بھول تھی', 'That was my mistake.')),
  c('doctor', 'any', ['f', 'f'], u('گاؤں میں ڈاکٹروں کی کمی ہے', 'The village is short of doctors.'), u('یہاں طبی سہولیات بہت مہنگی ہیں', 'Medical care is very expensive here.')),
  c('bye', 'night', ['f', 'f'], u('شب بخیر. کل ملیں گے', 'Good night. See you tomorrow.'), u('جانے کا وقت ہے خدا حافظ', 'It is time to go. Goodbye.')),
  c('drink', 'any', ['m', 'm'], u('آپ کیا پیو گے', 'What will you drink?'), u('ایک کپ چائے کا کہ دو بس۔', 'Just order one cup of tea.'), u('ٹھیک ہے جناب', 'Very well, sir.'), u('کھانے پر آپ کی دعوت کا شکریہ', 'Thank you for inviting me to eat.')),
  c('power', 'any', ['m', 'm'], u('کیا اس بار بھی لوڈشیڈنگ ہوگی', 'Will there be power cuts this time too?'), u('نہ ٹیلی فون نہ بجلی۔', 'No telephone, no electricity.'), u('چلو اللہ خیر کرے گا۔', 'Well, God will make it good.')),
  c('marry', 'any', ['m', 'm'], u('تم نکاح کب کرو گے؟', 'When will you get married?'), u('پاگل ہو گئے ہو کیا', 'Have you gone mad?'), u('یہ میری بھول تھی۔', 'That was my mistake.'), u('شادی ہوتی ہے۔', 'Weddings do happen.')),
  c('price', 'market', ['m', 'm'], u('اس کی قیمت کتنی ہے', 'What does this cost?'), u('مجھے کُھلے پیسے دیں۔', 'Give me small change.'), u('مہربانی کر کے پیسے گن لیجئے', 'Please count the money.'), u('خدا خیر کرے۔', 'God help us.')),
  c('slow', 'market', ['m', 'm'], u('گاہک نہیں آرہے۔', 'Customers are not coming.'), u('بازار مندے پڑے ہیں۔', 'The markets are slow.'), u('مہنگائی اور ہونی ہے۔', 'Prices will rise even more.'), u('چلو اللہ خیر کرے گا۔', 'Well, God will make it good.')),
  c('match', 'play', ['m', 'm'], u('آج کیا موڈ ہے، کھیلیں گے؟', 'What is the mood today, shall we play?'), u('آج کرکٹ کا ٹورنمنٹ ہو رہا ہے', 'There is a cricket tournament today.'), u('مجھے یاد ہے۔', 'I remember.')),
  c('shirt', 'any', ['m', 'm'], u('اپنی قمیض پینٹ کے اندر کر لو', 'Tuck your shirt in.'), u('یہ میری بھول تھی', 'That was my mistake.'), u('تم بڑے ہی پیٹُو ہو', 'You are such a glutton.'), u('بیوقوف مت بناؤ مجھے', 'Do not make a fool of me.')),
  c('rain', 'field', ['m', 'm'], u('بارش ہونے کو ہے', 'It is about to rain.'), u('بارش ہوتے ہوتے رہ گئی', 'It almost rained.'), u('بارش نہ ہوتو گرمی بڑھ جاتی ہے۔', 'Without rain the heat gets worse.'), u('خدا خیر کرے۔', 'God help us.')),
  c('road', 'travel', ['m', 'm'], u('ابھی کہاں ہو؟', 'Where are you now?'), u('میں صبح کا گھر سے نکلا ہوں', 'I left home in the morning.'), u('تم پریشان مت ہو', 'Do not worry.'), u('خیر ایسا ہونا ہی تھا۔', 'Well, it had to happen.')),
  c('adnan', 'any', ['m', 'm'], u('سلام میں عدنان آپ کا دوست، پہچانا؟', 'Salaam, I am Adnan, your friend. Remember me?'), u('مجھے یاد ہے۔', 'I remember.'), u('آج صبح میں دیر سے بیدار ہوا', 'I woke up late this morning.'), u('یہ قسمت کے کھیل ہیں۔', 'These are games of fate.')),
];
export const REMARKS_UR: readonly Overheard[] = [
  c('f_how', 'any', ['f'], u('کیسے ہیں آپ؟', 'How are you?')), c('f_awful', 'any', ['f'], u('کتنا خراب موسم ہے!', 'What awful weather!')), c('f_where', 'any', ['f'], u('تم کہاں ہو؟', 'Where are you?')), c('f_barefoot', 'any', ['f'], u('ننگے پاؤں مت چلو', 'Do not walk barefoot.')),
  c('f_god', 'any', ['f'], u('خدا خیر کرے۔', 'God help us.')), c('f_thirst', 'any', ['f'], u('مجھے پیاس لگی ہے', 'I am thirsty.')), c('f_sun', 'any', ['f'], u('آج دھوپ ہے', 'It is sunny today.')), c('f_wait', 'any', ['f'], u('ذرا انتظار فرمائیے', 'Please wait a moment.')),
  c('m_live', 'any', ['m'], u('سلامت رہیں', 'May you be safe.')), c('m_where', 'any', ['m'], u('تم کہاں ہو؟', 'Where are you?')), c('m_heat', 'any', ['m'], u('مجھ سے گرمی برداشت نہیں ہوتی', 'I cannot stand the heat.')), c('m_sweat', 'any', ['m'], u('آپ کو پسینہ آرہا ہے', 'You are sweating.')),
  c('m_thirst', 'any', ['m'], u('مجھے پیاس لگی ہے', 'I am thirsty.')), c('m_busy', 'any', ['m'], u('میں ذرا مصروف ہوں۔', 'I am a little busy.')), c('m_bless', 'any', ['m'], u('جزاک اللہ خیر', 'May God reward you.')), c('m_breeze', 'any', ['m'], u('ٹھنڈی ٹھنڈی ہوا', 'A cool, cool breeze.')),
];
