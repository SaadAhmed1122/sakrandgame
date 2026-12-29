import type { CommsId } from '../../core/battle';
import type { LineDef } from '../missionTypes';
import { say } from './make';

/** Quick messages of the battle, each spoken by a man and by a woman. The Sindhi text comes from story.sd.txt like that of the story. */
export const COMMS: Readonly<Record<CommsId, { man: LineDef; woman: LineDef }>> = {
  enemy: {
    man: say('comms_man', 'Enemy ahead!', 'سامنے دشمن ہے!'),
    woman: say('comms_woman', 'Enemy ahead!', 'سامنے دشمن ہے!'),
  },
  help: {
    man: say('comms_man', 'I need help!', 'مجھے مدد چاہیے!'),
    woman: say('comms_woman', 'I need help!', 'مجھے مدد چاہیے!'),
  },
  follow: {
    man: say('comms_man', 'Come with me.', 'میرے ساتھ آؤ۔'),
    woman: say('comms_woman', 'Come with me.', 'میرے ساتھ آؤ۔'),
  },
  wait: {
    man: say('comms_man', 'Wait here.', 'یہیں رکو۔'),
    woman: say('comms_woman', 'Wait here.', 'یہیں رکو۔'),
  },
  need_ammo: {
    man: say('comms_man', 'I need ammunition.', 'مجھے گولیاں چاہییں۔'),
    woman: say('comms_woman', 'I need ammunition.', 'مجھے گولیاں چاہییں۔'),
  },
  need_heal: {
    man: say('comms_man', 'I need bandages.', 'مجھے پٹی چاہیے۔'),
    woman: say('comms_woman', 'I need bandages.', 'مجھے پٹی چاہیے۔'),
  },
  thanks: {
    man: say('comms_man', 'Thank you!', 'شکریہ!'),
    woman: say('comms_woman', 'Thank you!', 'شکریہ!'),
  },
  loot: {
    man: say('comms_man', 'There are good things here.', 'یہاں اچھا سامان ہے۔'),
    woman: say('comms_woman', 'There are good things here.', 'یہاں اچھا سامان ہے۔'),
  },
  zone: {
    man: say('comms_man', 'The circle is closing, move!', 'دائرہ چھوٹا ہو رہا ہے، چلو!'),
    woman: say('comms_woman', 'The circle is closing, move!', 'دائرہ چھوٹا ہو رہا ہے، چلو!'),
  },
  yes: {
    man: say('comms_man', 'Yes, all right.', 'ہاں، ٹھیک ہے۔'),
    woman: say('comms_woman', 'Yes, all right.', 'ہاں، ٹھیک ہے۔'),
  },
  no: {
    man: say('comms_man', 'No.', 'نہیں۔'),
    woman: say('comms_woman', 'No.', 'نہیں۔'),
  },
  well_played: {
    man: say('comms_man', 'Well played!', 'بہت خوب کھیلا!'),
    woman: say('comms_woman', 'Well played!', 'بہت خوب کھیلا!'),
  },
};
