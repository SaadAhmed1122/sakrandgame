import type { Localized, VehicleId } from '../core/contracts';

export type ShopEffect =
  | { type: 'food'; food: number; health: number }
  | { type: 'outfit'; cloth: number }
  | { type: 'fuel' }
  | { type: 'repair' }
  | { type: 'paint' }
  | { type: 'livery'; variant: number }
  | { type: 'vehicle'; vehicle: VehicleId }
  | { type: 'property'; property: string };

export interface ShopItemDef { id: string; name: Localized; price: number; effect: ShopEffect }
export interface ShopDef {
  id: string; place: string; title: Localized;
  hours: 'day' | 'bazaar' | 'always';
  /** Works from the driver's seat, at the roadside. */
  drive: boolean;
  items: readonly ShopItemDef[];
}

const TEA: ShopItemDef = { id: 'tea', name: { en: 'Doodh patti tea', ur: 'دودھ پتی چائے', sd: 'کير پتي چانهه' }, price: 50, effect: { type: 'food', food: 0.15, health: 0.1 } };
const BIRYANI: ShopItemDef = { id: 'biryani', name: { en: 'Sindhi biryani', ur: 'سندھی بریانی', sd: 'سنڌي برياني' }, price: 250, effect: { type: 'food', food: 0.8, health: 0.5 } };
const JUICE: ShopItemDef = { id: 'juice', name: { en: 'Fresh cane juice', ur: 'گنے کا تازہ رس', sd: 'ڪمند جي تازي رس' }, price: 120, effect: { type: 'food', food: 0.3, health: 0.25 } };
const PAKORA: ShopItemDef = { id: 'pakora', name: { en: 'Hot pakoras', ur: 'گرم پکوڑے', sd: 'گرم پڪوڙا' }, price: 100, effect: { type: 'food', food: 0.3, health: 0.15 } };
const LASSI: ShopItemDef = { id: 'lassi', name: { en: 'Cold lassi', ur: 'ٹھنڈی لسی', sd: 'ٿڌي لسي' }, price: 100, effect: { type: 'food', food: 0.25, health: 0.2 } };
const BISCUITS: ShopItemDef = { id: 'biscuits', name: { en: 'Packet of biscuits', ur: 'بسکٹ کا پیکٹ', sd: 'بسڪيٽ جو پيڪيٽ' }, price: 40, effect: { type: 'food', food: 0.12, health: 0.05 } };
const DATES: ShopItemDef = { id: 'dates', name: { en: 'Bag of dates', ur: 'کھجور کا تھیلا', sd: 'کجور جي ٿيلهي' }, price: 180, effect: { type: 'food', food: 0.45, health: 0.3 } };
const JALEBI: ShopItemDef = { id: 'jalebi', name: { en: 'Hot jalebi', ur: 'گرم جلیبی', sd: 'گرم جليبي' }, price: 150, effect: { type: 'food', food: 0.4, health: 0.15 } };
const FULL_TANK: ShopItemDef = { id: 'fuel', name: { en: 'Fill the tank', ur: 'ٹینکی فل کریں', sd: 'ٽانڪي ڀريو' }, price: 1_500, effect: { type: 'fuel' } };

const fuelShop = (id: string, place: string, title: Localized): ShopDef => ({ id, place, title, hours: 'always', drive: true, items: [FULL_TANK, TEA] });

export const SHOPS: readonly ShopDef[] = [
  { id: 'tea_stall', place: 'bus_stop', title: { en: 'Highway tea stall', ur: 'ہائی وے چائے خانہ', sd: 'هاءِ وي چانهه گهر' }, hours: 'always', drive: false, items: [TEA, PAKORA] },
  { id: 'white_rose', place: 'white_rose', title: { en: 'White Rose Restaurant', ur: 'وائٹ روز ریسٹورنٹ', sd: 'وائيٽ روز ريسٽورنٽ' }, hours: 'always', drive: false, items: [BIRYANI, TEA, JUICE] },
  { id: 'faqeer', place: 'faqeer_grocery', title: { en: 'Faqeer Mohammad Grocery Shop', ur: 'فقیر محمد گروسری شاپ', sd: 'فقير محمد گروسري شاپ' }, hours: 'day', drive: false, items: [BISCUITS, DATES, LASSI, TEA] },
  { id: 'dilshad', place: 'dilshad_hotel', title: { en: 'Dilshad Hotel', ur: 'دلشاد ہوٹل', sd: 'دلشاد هوٽل' }, hours: 'always', drive: false, items: [TEA, BIRYANI, LASSI] },
  { id: 'haji_sweets', place: 'haji_sweets', title: { en: 'Haji Sweets & Bakers', ur: 'حاجی سویٹس اینڈ بیکرز', sd: 'حاجي سوئيٽس ۽ بيڪرز' }, hours: 'day', drive: false, items: [JALEBI, BISCUITS] },
  { id: 'chowk_juice', place: 'cinema_chowk', title: { en: 'Cinema Chowk juice corner', ur: 'سنیما چوک جوس کارنر', sd: 'سئنيما چوڪ جوس ڪارنر' }, hours: 'bazaar', drive: false, items: [JUICE, PAKORA, TEA] },
  { id: 'shahi_food', place: 'shahi_bazaar', title: { en: 'Shahi Bazaar food street', ur: 'شاہی بازار فوڈ اسٹریٹ', sd: 'شاهي بازار فوڊ اسٽريٽ' }, hours: 'bazaar', drive: false, items: [BIRYANI, PAKORA, TEA] },
  {
    id: 'madina_clothes', place: 'madina_center', title: { en: 'Madina clothes', ur: 'مدینہ کلاتھ', sd: 'مدينه ڪپڙا' }, hours: 'day', drive: false,
    items: [
      { id: 'outfit_white', name: { en: 'White shalwar kameez', ur: 'سفید شلوار قمیص', sd: 'اڇو سلوار قميص' }, price: 800, effect: { type: 'outfit', cloth: 1 } },
      { id: 'outfit_sky', name: { en: 'Sky blue suit', ur: 'آسمانی سوٹ', sd: 'آسماني وڳو' }, price: 1_200, effect: { type: 'outfit', cloth: 2 } },
      { id: 'outfit_green', name: { en: 'Bottle green suit', ur: 'گہرا سبز سوٹ', sd: 'گهرو سائو وڳو' }, price: 1_800, effect: { type: 'outfit', cloth: 3 } },
      { id: 'outfit_festival', name: { en: 'Festival maroon suit', ur: 'میلے کا عنابی سوٹ', sd: 'ميلي وارو عنابي وڳو' }, price: 3_500, effect: { type: 'outfit', cloth: 4 } },
    ],
  },
  fuelShop('fuel_five_star', 'cng_five_star', { en: 'Five Star fuel', ur: 'فائیو اسٹار فیول', sd: 'فائيو اسٽار فيول' }),
  fuelShop('fuel_bajwa', 'fuel_bajwa', { en: 'Bajwa Petroleum', ur: 'باجوہ پیٹرولیم', sd: 'باجوه پيٽروليم' }),
  fuelShop('fuel_khanzada', 'fuel_khanzada', { en: 'Khanzada Petrol Station', ur: 'خانزادہ پیٹرول', sd: 'خانزاده پيٽرول' }),
  fuelShop('fuel_south', 'fuel_south', { en: 'Sakrand South Fuel', ur: 'ساؤتھ فیول', sd: 'ڏکڻ فيول' }),
  {
    id: 'garage', place: 'garage', title: { en: 'Bismillah Motor Workshop', ur: 'بسم اللہ موٹر ورکشاپ', sd: 'بسم الله موٽر ورڪشاپ' }, hours: 'day', drive: true,
    items: [
      { id: 'repair', name: { en: 'Full repair', ur: 'مکمل مرمت', sd: 'مڪمل مرمت' }, price: 400, effect: { type: 'repair' } },
      { id: 'paint', name: { en: 'New paint, next colour', ur: 'نیا رنگ، اگلا رنگ', sd: 'نئون رنگ، ايندڙ رنگ' }, price: 2_500, effect: { type: 'paint' } },
      { id: 'livery_peacock', name: { en: 'Peacock truck art', ur: 'مور والا ٹرک آرٹ', sd: 'مور وارو ٽرڪ آرٽ' }, price: 6_000, effect: { type: 'livery', variant: 1 } },
      { id: 'livery_indus', name: { en: 'Indus river truck art', ur: 'دریائے سندھ ٹرک آرٹ', sd: 'سنڌو درياءَ ٽرڪ آرٽ' }, price: 9_000, effect: { type: 'livery', variant: 2 } },
      { id: 'livery_ajrak', name: { en: 'Ajrak pattern art', ur: 'اجرک نقش و نگار', sd: 'اجرڪ جي چٽسالي' }, price: 12_000, effect: { type: 'livery', variant: 3 } },
    ],
  },
  {
    id: 'dealer', place: 'nawabshah_mor', title: { en: 'Nawabshah Mor motors', ur: 'نوابشاہ موڑ موٹرز', sd: 'نوابشاهه موڙ موٽرز' }, hours: 'day', drive: false,
    items: [
      { id: 'buy_motorbike', name: { en: 'Motorbike', ur: 'موٹر سائیکل', sd: 'موٽر سائيڪل' }, price: 45_000, effect: { type: 'vehicle', vehicle: 'motorbike' } },
      { id: 'buy_rickshaw', name: { en: 'Rickshaw', ur: 'رکشہ', sd: 'رڪشو' }, price: 90_000, effect: { type: 'vehicle', vehicle: 'rickshaw' } },
      { id: 'buy_chingchi', name: { en: 'Chingchi rickshaw', ur: 'چنگچی رکشہ', sd: 'چنگچي رڪشو' }, price: 110_000, effect: { type: 'vehicle', vehicle: 'chingchi' } },
      { id: 'buy_van', name: { en: 'Van', ur: 'وین', sd: 'وين' }, price: 220_000, effect: { type: 'vehicle', vehicle: 'van' } },
      { id: 'buy_loader', name: { en: 'Loader pickup', ur: 'لوڈر پک اپ', sd: 'لوڊر پڪ اپ' }, price: 240_000, effect: { type: 'vehicle', vehicle: 'loader' } },
      { id: 'buy_hatchback', name: { en: 'Small car', ur: 'چھوٹی کار', sd: 'ننڍي ڪار' }, price: 320_000, effect: { type: 'vehicle', vehicle: 'hatchback' } },
      { id: 'buy_sedan', name: { en: 'Car', ur: 'کار', sd: 'ڪار' }, price: 480_000, effect: { type: 'vehicle', vehicle: 'sedan' } },
    ],
  },
  {
    id: 'estate_shop', place: 'khanzada_market', title: { en: 'Shop for sale, Khanzada Market', ur: 'خانزادہ مارکیٹ، دکان برائے فروخت', sd: 'خانزاده مارڪيٽ، دڪان وڪري لاءِ' }, hours: 'day', drive: false,
    items: [{ id: 'property_shop', name: { en: 'Corner shop, earns Rs 2,000 a day', ur: 'کونے کی دکان، روزانہ 2,000 روپے آمدن', sd: 'ڪنڊ وارو دڪان، روزانو 2,000 رپيا آمدني' }, price: 60_000, effect: { type: 'property', property: 'shop' } }],
  },
  {
    id: 'estate_house', place: 'district:hussainabad', title: { en: 'House for sale, Hussainabad', ur: 'حسین آباد، مکان برائے فروخت', sd: 'حسين آباد، گهر وڪري لاءِ' }, hours: 'day', drive: false,
    items: [{ id: 'property_house', name: { en: 'House with a courtyard', ur: 'صحن والا مکان', sd: 'اڱڻ وارو گهر' }, price: 150_000, effect: { type: 'property', property: 'house' } }],
  },
];
