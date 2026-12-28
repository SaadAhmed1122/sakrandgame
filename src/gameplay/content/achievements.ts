import type { Achievement } from '../progress';

/** Those with a stat unlock by themselves; the others are unlocked by missions and shops. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'welcome_home', title: { en: 'Welcome Home', ur: 'گھر واپسی مبارک', sd: 'گهر ڀليڪار' } },
  { id: 'bazaar_regular', title: { en: 'Bazaar Regular', ur: 'بازار کا اپنا', sd: 'بازار جو پنهنجو' } },
  { id: 'cane_king', title: { en: 'Cane King', ur: 'گنے کا بادشاہ', sd: 'ڪمند جو بادشاهه' } },
  { id: 'heritage_keeper', title: { en: 'Heritage Keeper', ur: 'ورثے کا نگہبان', sd: 'ورثي جو سنڀاليندڙ' } },
  { id: 'lifeline', title: { en: 'Lifeline', ur: 'زندگی کی ڈور', sd: 'زندگيءَ جي ڏور' } },
  { id: 'power_restored', title: { en: 'Power Restored', ur: 'بجلی بحال', sd: 'بجلي بحال' } },
  { id: 'festival_lead', title: { en: 'Festival Lead', ur: 'میلے کے میزبان', sd: 'ميلي جو ميزبان' } },
  { id: 'fifty_fares', title: { en: '50 Fares', ur: '۵۰ سواریاں', sd: '۵۰ سواريون' }, stat: 'fares', goal: 50 },
  { id: 'clean_driver', title: { en: 'Clean Driver', ur: 'محتاط ڈرائیور', sd: 'محتاط ڊرائيور' }, stat: 'clean_missions', goal: 3 },
  { id: 'all_ajraks', title: { en: 'All Ajraks', ur: 'ساری اجرکیں', sd: 'سڀ اجرڪون' }, stat: 'ajraks', goal: 25 },
  { id: 'shutterbug', title: { en: 'Shutterbug', ur: 'تصویر کے شوقین', sd: 'فوٽو جو شوقين' }, stat: 'photo_spots', goal: 12 },
  { id: 'century', title: { en: 'Century', ur: 'سنچری', sd: 'سينچري' }, stat: 'runs', goal: 100 },
  { id: 'big_catch', title: { en: 'Big Catch', ur: 'بڑی مچھلی', sd: 'وڏي مڇي' }, stat: 'best_fish', goal: 450 },
  { id: 'shop_owner', title: { en: 'Shop Owner', ur: 'دکان کے مالک', sd: 'دڪان جو مالڪ' } },
  { id: 'honest_citizen', title: { en: 'Honest Citizen', ur: 'ایماندار شہری', sd: 'ايماندار شهري' }, stat: 'fines_paid', goal: 5 },
];
