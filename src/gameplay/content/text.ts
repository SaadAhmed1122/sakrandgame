import type { Localized } from '../../core/contracts';

const t = (en: string, ur: string, sd: string): Localized => ({ en, ur, sd });

/** Short messages that gameplay sends to the screen. */
export const TEXT = {
  powerOut: t('Load-shedding: the power is out.', 'لوڈشیڈنگ: بجلی چلی گئی۔', 'لوڊشيڊنگ: بجلي هلي وئي.'),
  powerBack: t('The power is back.', 'بجلی آ گئی۔', 'بجلي اچي وئي.'),
  passedOut: t('You passed out. Hospital fee:', 'آپ بے ہوش ہو گئے۔ ہسپتال کی فیس:', 'توهان بيهوش ٿي ويا. اسپتال جي في:'),
  lowFuel: t('Fuel is low. Find a station.', 'ایندھن کم ہے۔ پمپ تلاش کریں۔', 'ٻارڻ گهٽ آهي. پمپ ڳوليو.'),
  bribeOk: t('He looked away and let you go.', 'اس نے نظر پھیر لی اور جانے دیا۔', 'هن نظر ڦيرائي ڇڏي ۽ وڃڻ ڏنو.'),
  bribeFailed: t('He was offended. Now it is worse.', 'وہ ناراض ہو گیا۔ اب معاملہ بڑھ گیا۔', 'هو ناراض ٿي ويو. هاڻي ڳالهه وڌي وئي.'),
  evaded: t('The police lost sight of you.', 'پولیس نے آپ کو کھو دیا۔', 'پوليس توهان کي وڃائي ڇڏيو.'),
  shopIncome: t('Income from your shop has arrived.', 'آپ کی دکان کی آمدن آ گئی۔', 'توهان جي دڪان جي آمدني اچي وئي.'),
  shopClosed: t('Closed now. Come back in opening hours.', 'ابھی بند ہے۔ اوقات میں آئیں۔', 'هاڻي بند آهي. کليل وقت ۾ اچو.'),
  cannotBuy: t('This cannot be bought here.', 'یہ یہاں نہیں مل سکتا۔', 'هي هتي نه ٿو ملي سگهي.'),
  noMoney: t('Not enough money.', 'پیسے کم ہیں۔', 'پئسا گهٽ آهن.'),
  alreadyOwned: t('You already own this.', 'یہ پہلے سے آپ کا ہے۔', 'هي اڳ ئي توهان جو آهي.'),
  bringVehicle: t('Bring your vehicle here first.', 'پہلے اپنی گاڑی یہاں لائیں۔', 'پهرين پنهنجي گاڏي هتي آڻيو.'),
  vehicleReady: t('Your vehicle is waiting by the road.', 'آپ کی گاڑی سڑک کنارے کھڑی ہے۔', 'توهان جي گاڏي روڊ جي ڪناري بيٺي آهي.'),
  busy: t('Finish or leave the current job first.', 'پہلے موجودہ کام مکمل کریں یا چھوڑیں۔', 'پهرين هلندڙ ڪم پورو ڪريو يا ڇڏيو.'),
  returnToVehicle: t('Go back to the vehicle.', 'گاڑی کے پاس واپس جائیں۔', 'گاڏيءَ ڏانهن موٽي وڃو.'),
  stayClose: t('Stay close.', 'ساتھ رہیں۔', 'گڏ رهو.'),
  wrongVehicle: t('This job needs its own vehicle.', 'اس کام کے لیے وہی گاڑی چاہیے۔', 'هن ڪم لاءِ ساڳي گاڏي گهرجي.'),
  tooFast: t('Slow down, people are close.', 'آہستہ چلیں، لوگ قریب ہیں۔', 'آهستي هلو، ماڻهو ويجها آهن.'),
  tooSlow: t('Keep the parade moving.', 'جلوس کو چلتا رکھیں۔', 'جلوس کي هلندو رکو.'),
  photoCloser: t('Move closer and face the subject.', 'قریب جائیں اور رخ سامنے کریں۔', 'ويجهو وڃو ۽ منهن سامهون ڪريو.'),
  jobOver: t('Job ended.', 'کام ختم ہوا۔', 'ڪم ختم ٿيو.'),
  stunt: t('Clean jump!', 'زبردست چھلانگ!', 'زبردست ٽپ!'),
  saveHome: t('Rest until morning', 'صبح تک آرام کریں', 'صبح تائين آرام ڪريو'),
  rested: t('You slept well.', 'آپ خوب سوئے۔', 'توهان سٺي ننڊ ڪئي.'),
  enter: t('Get in', 'بیٹھیں', 'ويهو'),
  leave: t('Get out', 'اتریں', 'لهو'),
  talk: t('Talk', 'بات کریں', 'ڳالهايو'),
  shop: t('Shop', 'خریداری', 'خريداري'),
  start: t('Start', 'شروع کریں', 'شروع ڪريو'),
  begin: t('Begin', 'شروع کریں', 'شروع ڪريو'),
} as const;

/** Reasons attached to a change of stars. */
export const CRIMES = {
  crash: 'Hit a vehicle', knockdown: 'Knocked someone down', theft: 'Took a vehicle', police_hit: 'Hit a police vehicle',
  speeding: 'Speeding in the bazaar', bribe: 'Offered a bribe', report: 'Mistaken report', cleared: 'Cleared', evaded: 'Out of sight',
} as const;

export const FAIL = {
  time: t('Time ran out.', 'وقت ختم ہو گیا۔', 'وقت ختم ٿي ويو.'),
  cargo: t('The cargo was lost.', 'سامان ضائع ہو گیا۔', 'سامان ضايع ٿي ويو.'),
  vehicle: t('The vehicle was wrecked.', 'گاڑی تباہ ہو گئی۔', 'گاڏي تباهه ٿي وئي.'),
  abandoned: t('You left the vehicle behind.', 'آپ گاڑی پیچھے چھوڑ آئے۔', 'توهان گاڏي پٺتي ڇڏي آيا.'),
  comfort: t('The passengers had enough of the ride.', 'مسافر اس سفر سے تنگ آ گئے۔', 'مسافر هن سفر مان تنگ ٿي پيا.'),
  busted: t('The police stopped you.', 'پولیس نے آپ کو روک لیا۔', 'پوليس توهان کي روڪي ورتو.'),
  score: t('The score was too low.', 'اسکور کم رہا۔', 'اسڪور گهٽ رهيو.'),
  safety: t('The crowd was put at risk.', 'لوگوں کو خطرہ ہوا۔', 'ماڻهن کي خطرو ٿيو.'),
  health: t('You passed out.', 'آپ بے ہوش ہو گئے۔', 'توهان بيهوش ٿي ويا.'),
  lost: t('You lost your guide.', 'آپ رہنما سے بچھڑ گئے۔', 'توهان رهنما کان وڇڙي ويا.'),
  aborted: t('You left the job.', 'آپ نے کام چھوڑ دیا۔', 'توهان ڪم ڇڏي ڏنو.'),
} as const satisfies Record<string, Localized>;
export type FailReason = keyof typeof FAIL;
