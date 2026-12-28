import type { MissionDef } from '../missionTypes';
import { say, t } from './make';

export const CHAPTER_3: readonly MissionDef[] = [
  {
    id: 'c3_m1', chapter: 3, title: t('First Load', 'پہلا لوڈ', 'پهريون لوڊ'), giver: 'dino', place: 'cotton_field', reward: 1_800, minLoad: 0.4,
    intro: [say('dino', 'Cane that is cut today is worth money. Cane that waits three days is worth firewood.', 'آج کٹا گنا پیسہ ہے۔ تین دن رکا گنا ایندھن ہے۔')],
    objectives: [
      { type: 'goto', place: 'cotton_field', radius: 7, text: t('Meet Allah Dino by the fields', 'کھیتوں کے پاس اللہ ڈنو سے ملیں', 'ٻنين وٽ الهه ڏنو سان ملو') },
      { type: 'enter_vehicle', vehicle: 'tractor_trolley', place: 'cotton_field', loaded: true, text: t('Get on the loaded tractor', 'بھرے ہوئے ٹریکٹر پر بیٹھیں', 'ڀريل ٽريڪٽر تي ويهو') },
      {
        type: 'drive_to', place: 'sugar_mill', radius: 14, text: t('Haul the cane to the mill, slow in the bends', 'گنا مل پہنچائیں، موڑ پر آہستہ', 'ڪمند مل پهچايو، موڙ تي آهستي'),
        lines: [say('dino', 'The trolley follows you like an old bull. Turn gently or it will lie down in the road.', 'ٹرالی بوڑھے بیل کی طرح پیچھے آتی ہے۔ آرام سے موڑنا ورنہ سڑک پر لیٹ جائے گی۔')],
      },
    ],
    outro: [say('dino', 'It arrived with its leaves still on. My father would have liked you.', 'پتوں سمیت پہنچ گیا۔ میرے والد تمہیں پسند کرتے۔')],
  },
  {
    id: 'c3_m2', chapter: 3, title: t('The Queue', 'قطار', 'قطار'), giver: 'clerk', place: 'sugar_mill', reward: 1_500, intro: [],
    objectives: [
      {
        type: 'talk', actor: 'clerk', place: 'sugar_mill', text: t('Talk to the mill clerk', 'مل کلرک سے بات کریں', 'مل ڪلارڪ سان ڳالهايو'),
        dialogue: [
          say('clerk', 'Token number eighty-four. We are weighing number sixty-one.', 'ٹوکن نمبر چوراسی۔ ابھی اکسٹھ تُل رہا ہے۔'),
          say('you', 'How long is that?', 'کتنی دیر لگے گی؟'),
          say('clerk', 'Shorter, if you keep your place. Leave a gap and somebody\'s cousin will fill it.', 'کم، اگر جگہ سنبھالے رکھو۔ جگہ چھوڑی تو کسی کا کزن گھس جائے گا۔'),
        ],
      },
      { type: 'minigame', kind: 'queue', place: 'sugar_mill', target: 6, seconds: 90, strict: true, text: t('Hold your place in the queue', 'قطار میں اپنی جگہ رکھیں', 'قطار ۾ پنهنجي جاءِ رکو') },
    ],
    outro: [say('clerk', 'Weighed, stamped, paid. And not one argument. I should frame this token.', 'تول، مہر، ادائیگی۔ اور ایک بھی جھگڑا نہیں۔ یہ ٹوکن فریم کروانا چاہیے۔')],
  },
  {
    id: 'c3_m3', chapter: 3, title: t('Highway Run', 'ہائی وے کا سفر', 'هاءِ وي جو سفر'), giver: 'rafiq', place: 'fuel_south', reward: 2_500,
    intro: [
      say('rafiq', 'Pump parts for the whole town. The truck is old, but I rebuilt the engine with these hands.', 'پورے شہر کے پمپ کے پرزے۔ ٹرک پرانا ہے، مگر انجن انہی ہاتھوں سے بنایا ہے۔'),
      say('rafiq', 'Start braking before you think you need to. Nine tonnes do not argue, they just keep going.', 'ضرورت سے پہلے بریک لگانا۔ نو ٹن بحث نہیں کرتا، بس چلتا رہتا ہے۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'truck', place: 'fuel_south', text: t('Get in the truck', 'ٹرک میں بیٹھیں', 'ٽرڪ ۾ ويهو') },
      { type: 'checkpoints', route: ['fuel_south', 'cng_five_star'], count: 8, time: 1_050, text: t('Follow the National Highway north', 'نیشنل ہائی وے پر شمال کی طرف چلیں', 'نيشنل هاءِ وي تي اتر طرف هلو') },
      { type: 'deliver', places: ['nawabshah_mor'], cargo: 'pump parts', time: 420, text: t('Deliver the parts at Nawabshah Mor', 'پرزے نوابشاہ موڑ پہنچائیں', 'پرزا نوابشاهه موڙ پهچايو') },
    ],
    outro: [say('rafiq', 'By evening there will be water in the taps. Nobody will know it was you. I will know.', 'شام تک نلکوں میں پانی ہوگا۔ کسی کو پتا نہیں چلے گا کہ تم تھے۔ مجھے پتا ہوگا۔')],
  },
  {
    id: 'c3_m4', chapter: 3, title: t('Bypass Against the Clock', 'وقت کے خلاف بائی پاس', 'وقت جي خلاف بائي پاس'), giver: 'dispatcher', place: 'cng_five_star', reward: 2_200, achievement: 'cane_king',
    intro: [
      say('dispatcher', 'The mill needs its lab samples round the bypass before the shift ends. My driver is stuck at a wedding.', 'مل کو شفٹ ختم ہونے سے پہلے بائی پاس سے لیب کے نمونے چاہییں۔ میرا ڈرائیور شادی میں پھنسا ہے۔'),
      say('you', 'His own?', 'اپنی؟'),
      say('dispatcher', 'I did not ask. Ten check posts, and the clock is honest. Go.', 'پوچھا نہیں۔ دس چیک پوسٹ، اور گھڑی ایماندار ہے۔ جاؤ۔'),
    ],
    objectives: [
      { type: 'enter_vehicle', vehicle: 'van', place: 'cng_five_star', text: t('Get in the dispatch van', 'ڈسپیچ وین میں بیٹھیں', 'ڊسپيچ وين ۾ ويهو') },
      { type: 'checkpoints', route: ['cng_five_star', 'sugar_mill'], count: 10, trim: 500, time: 480, text: t('Pass every check post in time', 'وقت پر ہر چیک پوسٹ سے گزریں', 'وقت تي هر چيڪ پوسٽ مان گذرو') },
    ],
    outro: [say('dispatcher', 'With time to spare! If he stays married, you can have his job.', 'وقت سے پہلے! اگر وہ شادی میں ہی رہا تو نوکری تمہاری۔')],
  },
];
