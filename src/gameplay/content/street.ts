import type { CharacterId, Localized } from '../../core/contracts';
import type { LineDef } from '../missionTypes';
import { say, t } from './make';

/** Voices that belong to nobody in the story. The id also picks the recorded voice, see scripts/voice. */
export const STREET_NAMES: Readonly<Record<string, Localized>> = {
  you: t('You', 'آپ', 'توهان'),
  man1: t('Passer-by', 'راہگیر', 'واٽهڙو'), man2: t('Neighbour', 'محلے دار', 'پاڙيسري'), old1: t('Baba', 'بابا', 'بابا'),
  woman1: t('Auntie', 'خالہ', 'ماسي'), woman2: t('Neighbour', 'پڑوسن', 'پاڙيسرياڻي'), student1: t('Student', 'طالب علم', 'شاگرد'),
};

type Group = 'man' | 'old' | 'woman' | 'student';
export const GROUP_OF: Readonly<Partial<Record<CharacterId, Group>>> = {
  man_a: 'man', man_b: 'man', man_cap: 'man', man_ajrak: 'man', vendor: 'man', farmer: 'man', elder: 'old', woman_a: 'woman', woman_b: 'woman', student_f: 'woman', student_m: 'student', man_young: 'man', labourer: 'man', woman_abaya: 'woman', woman_elder: 'woman',
};

/** Short exchanges with anyone in the street. */
export const CHATS: Readonly<Record<Group, readonly (readonly LineDef[])[]>> = {
  man: [
    [say('man1', 'Salaam, brother. All well?', 'سلام بھائی۔ سب خیریت؟'), say('you', 'All well, thank God. And you?', 'اللہ کا شکر ہے۔ آپ سنائیں؟'), say('man1', 'The electricity comes, the electricity goes. We stay.', 'بجلی آتی ہے، بجلی جاتی ہے۔ ہم یہیں رہتے ہیں۔')],
    [say('man2', 'You are Bilawal\'s cousin, no? From Karachi?', 'تم بلاول کے کزن ہو نا؟ کراچی والے؟'), say('you', 'From Sakrand. I was only visiting Karachi.', 'سکرنڈ والا۔ کراچی تو بس گھومنے گیا تھا۔'), say('man2', 'Ha! Good answer. Come, have tea some day.', 'واہ! اچھا جواب ہے۔ کبھی چائے پر آؤ۔')],
    [say('man1', 'Have you tried the samosas near the station? Go before five, after that only the smell is left.', 'اسٹیشن کے پاس والے سموسے کھائے؟ پانچ بجے سے پہلے جانا، بعد میں صرف خوشبو بچتی ہے۔'), say('you', 'I am going there right now.', 'ابھی وہیں جا رہا ہوں۔')],
    [say('man2', 'The mill has started crushing. Now every road will be full of trolleys.', 'مل چل پڑی ہے۔ اب ہر سڑک پر ٹرالیاں ہی ٹرالیاں ہوں گی۔'), say('you', 'I saw. I counted eleven at the bypass.', 'دیکھا میں نے۔ بائی پاس پر گیارہ گنی ہیں۔'), say('man2', 'Eleven? Then it is a quiet day.', 'گیارہ؟ پھر تو آج سکون ہے۔')],
    [say('man1', 'If you drive on the highway, watch the buses. They brake with the horn.', 'ہائی وے پر جاؤ تو بسوں سے بچنا۔ وہ بریک کی جگہ ہارن مارتے ہیں۔'), say('you', 'Thank you, I will remember.', 'شکریہ، یاد رکھوں گا۔')],
    [say('man2', 'What heat! Even the shade is looking for shade.', 'کیا گرمی ہے! سایہ بھی سایہ ڈھونڈ رہا ہے۔'), say('you', 'Drink some sugarcane juice, uncle.', 'گنے کا رس پی لیں، چچا۔')],
  ],
  old: [
    [say('old1', 'Whose son are you?', 'بیٹا، کس کے بیٹے ہو؟'), say('you', 'From Lailabad Colony, Baba. Amma sends her salaam.', 'لیلا آباد کالونی سے ہوں، بابا۔ اماں سلام کہتی ہیں۔'), say('old1', 'Live long. I knew your grandfather. He also walked too fast.', 'جیتے رہو۔ تمہارے دادا کو جانتا تھا۔ وہ بھی بہت تیز چلتے تھے۔')],
    [say('old1', 'When I was young, the train stopped here four times a day.', 'میری جوانی میں ریل یہاں دن میں چار بار رکتی تھی۔'), say('you', 'And now?', 'اور اب؟'), say('old1', 'Now I stop here four times a day, and wait for it.', 'اب میں یہاں دن میں چار بار رکتا ہوں، اور اس کا انتظار کرتا ہوں۔')],
    [say('old1', 'Go to the dargah at sunset, child. The noise of the town stays outside.', 'بچے، شام کو درگاہ جانا۔ شہر کا شور باہر رہ جاتا ہے۔'), say('you', 'I will, Baba.', 'ضرور جاؤں گا، بابا۔')],
  ],
  woman: [
    [say('woman1', 'Child, have you eaten today?', 'بیٹا، آج کھانا کھایا؟'), say('you', 'Yes, khala. Twice.', 'جی خالہ۔ دو بار۔'), say('woman1', 'Then eat a third time. Look at you.', 'تو تیسری بار بھی کھا لو۔ حالت دیکھو اپنی۔')],
    [say('woman2', 'Tomatoes at that price? I told him, are you selling the field with it?', 'ٹماٹر اس بھاؤ؟ میں نے کہا، کھیت بھی ساتھ دے رہے ہو؟'), say('you', 'What did he say?', 'پھر کیا کہا اس نے؟'), say('woman2', 'He gave me two extra. Always ask.', 'دو ٹماٹر اور ڈال دیے۔ پوچھنا ہمیشہ چاہیے۔')],
    [say('woman1', 'Tell your mother I am coming on Friday. With kheer.', 'اپنی اماں سے کہنا جمعے کو آؤں گی۔ کھیر لے کر۔'), say('you', 'Then I will be home on Friday too.', 'پھر تو جمعے کو میں بھی گھر پر ہوں گا۔')],
  ],
  student: [
    [say('student1', 'Brother, which way is the university gate? I am new.', 'بھائی، یونیورسٹی کا گیٹ کس طرف ہے؟ میں نیا ہوں۔'), say('you', 'Straight along the highway. You will see the flags.', 'ہائی وے پر سیدھا۔ جھنڈے نظر آ جائیں گے۔'), say('student1', 'Straight, they all say. And then I reach the canal.', 'سب یہی کہتے ہیں، سیدھا۔ اور پھر میں نہر پر پہنچ جاتا ہوں۔')],
    [say('student1', 'We have a match this evening and one player is missing. Do you bat?', 'شام کو میچ ہے اور ایک کھلاڑی کم ہے۔ بیٹنگ کر لیتے ہو؟'), say('you', 'I bat, I bowl, and I argue with the umpire.', 'بیٹنگ بھی، باؤلنگ بھی، اور امپائر سے بحث بھی۔'), say('student1', 'Then you are the captain!', 'پھر تو کپتان تم ہو!')],
  ],
};

/** Shouted at the player from where the person stands. */
export const SHOUTS = {
  car: [
    say('man1', 'Hey! That is my vehicle!', 'ارے! یہ میری گاڑی ہے!'), say('man2', 'Brother, this is how I feed my family!', 'بھائی، اسی سے گھر چلتا ہے!'),
    say('man1', 'Someone call the police station!', 'کوئی تھانے فون کرو!'), say('man2', 'Is this how you were raised?', 'یہی سکھایا ہے گھر والوں نے؟'),
  ],
  near: [
    say('man1', 'Look where you are going!', 'دیکھ کر چلاؤ!'), say('man2', 'Slowly, brother! There are children here!', 'آہستہ بھائی! یہاں بچے ہیں!'),
    say('old1', 'Is there a fire somewhere?', 'کہیں آگ لگی ہے کیا؟'), say('woman1', 'Oh God! Slow down!', 'یا اللہ! آہستہ!'),
  ],
  hurt: [say('man1', 'Oh! My leg!', 'ہائے! میری ٹانگ!'), say('man2', 'Are you blind?', 'اندھے ہو کیا؟'), say('woman1', 'Somebody help!', 'کوئی مدد کرو!')],
} as const satisfies Record<string, readonly LineDef[]>;

/** Work that comes by phone. The caller speaks when the player answers. */
export interface CallDef { activity: string; name: Localized; ring: Localized; lines: readonly LineDef[] }
export const CALLS: readonly CallDef[] = [
  {
    activity: 'fare_station', name: t('Nazeer', 'نذیر', 'نذير'), ring: t('Passengers at the station', 'اسٹیشن پر سواریاں', 'اسٽيشن تي سواريون'),
    lines: [say('nazeer', 'The train has just come in and I am alone here. Take a rickshaw and help me with the passengers!', 'ریل ابھی آئی ہے اور میں اکیلا ہوں۔ رکشہ لو اور سواریوں میں ہاتھ بٹاؤ!'), say('you', 'I am on my way.', 'آ رہا ہوں۔')],
  },
  {
    activity: 'fare_bus_stop', name: t('Bilawal', 'بلاول', 'بلاول'), ring: t('Fares at the bus stop', 'بس اسٹاپ پر سواریاں', 'بس اسٽاپ تي سواريون'),
    lines: [say('bilawal', 'Cousin, the Hyderabad bus is here. Forty people and not one rickshaw. Hurry!', 'کزن، حیدرآباد والی بس آ گئی ہے۔ چالیس لوگ اور ایک بھی رکشہ نہیں۔ جلدی!'), say('you', 'Tell them five minutes.', 'انہیں کہو پانچ منٹ۔')],
  },
  {
    activity: 'courier_harmain', name: t('Aslam', 'اسلم', 'اسلم'), ring: t('Parcel from Harmain', 'حرمین سے پارسل', 'حرمين کان پارسل'),
    lines: [say('aslam', 'I have a parcel that should have left an hour ago. The customer has phoned three times. Can you take it?', 'ایک پارسل گھنٹہ پہلے نکل جانا چاہیے تھا۔ گاہک تین بار فون کر چکا ہے۔ لے جاؤ گے؟'), say('you', 'Keep it ready, I am coming.', 'تیار رکھیں، میں پہنچ رہا ہوں۔')],
  },
  {
    activity: 'courier_al_safe', name: t('Hina', 'حنا', 'حنا'), ring: t('Urgent delivery', 'فوری ڈلیوری', 'تڪڙي ڊليوري'),
    lines: [say('hina', 'A delivery from Al Safe, and please, not upside down like last time.', 'السیف سے ایک ڈلیوری ہے، اور مہربانی سے، پچھلی بار کی طرح الٹی نہیں۔'), say('you', 'That was not me! I am coming.', 'وہ میں نہیں تھا! آ رہا ہوں۔')],
  },
  {
    activity: 'race_highway', name: t('Imran', 'عمران', 'عمران'), ring: t('Race on the highway', 'ہائی وے پر ریس', 'هاءِ وي تي ريس'),
    lines: [say('imran', 'The road is empty and my friends say nobody beats their time. I said I know someone.', 'سڑک خالی ہے اور دوست کہتے ہیں ان کا وقت کوئی نہیں توڑ سکتا۔ میں نے کہا، میں ایک کو جانتا ہوں۔'), say('you', 'Tell them to start the clock.', 'کہو گھڑی تیار رکھیں۔')],
  },
  {
    activity: 'cane_load', name: t('Allah Dino', 'اللہ ڈنو', 'الهه ڏنو'), ring: t('Cane for the mill', 'مل کے لیے گنا', 'مل لاءِ ڪمند'),
    lines: [say('dino', 'The cane is cut and loaded, but my driver has gone to a wedding again. Will you take the trolley?', 'گنا کٹ کر لد گیا، مگر ڈرائیور پھر شادی میں چلا گیا۔ ٹرالی لے جاؤ گے؟'), say('you', 'Leave it to me, uncle.', 'مجھ پر چھوڑ دیں، چاچا۔')],
  },
];

/** What the route guide says. */
export const GUIDE = {
  ahead_left: say('gps', 'Ahead, turn left.', 'آگے سے بائیں مڑیں۔'), ahead_right: say('gps', 'Ahead, turn right.', 'آگے سے دائیں مڑیں۔'),
  left: say('gps', 'Turn left.', 'بائیں مڑیں۔'), right: say('gps', 'Turn right.', 'دائیں مڑیں۔'),
  back: say('gps', 'Turn around when you can.', 'جہاں ممکن ہو، واپس مڑیں۔'), arrived: say('gps', 'You have arrived.', 'آپ منزل پر پہنچ گئے ہیں۔'),
} as const;
export type GuideId = keyof typeof GUIDE;
