import type { Objective } from '../missionTypes';
import type { TaskRunner } from '../taskRunner';
import type { World } from '../world';
import { CollectLogic, LoseWantedLogic, MinigameLogic, PhotoLogic, SurviveLogic, WaitLogic } from './actions';
import type { ObjectiveLogic } from './base';
import { EscortLogic, FollowLogic, TalkLogic } from './social';
import { CheckpointsLogic, DeliverLogic, DriveToLogic, EnterVehicleLogic, GotoLogic } from './travel';

/** The one place that connects objective types with their behaviour. */
export function createLogic(t: TaskRunner, w: World, o: Objective): ObjectiveLogic {
  switch (o.type) {
    case 'goto': return new GotoLogic(t, w, o);
    case 'enter_vehicle': return new EnterVehicleLogic(t, w, o);
    case 'drive_to': return new DriveToLogic(t, w, o);
    case 'deliver': return new DeliverLogic(t, w, o);
    case 'follow': return new FollowLogic(t, w, o);
    case 'collect': return new CollectLogic(t, w, o);
    case 'checkpoints': return new CheckpointsLogic(t, w, o);
    case 'escort': return new EscortLogic(t, w, o);
    case 'wait': return new WaitLogic(t, w, o);
    case 'talk': return new TalkLogic(t, w, o);
    case 'photo': return new PhotoLogic(t, w, o);
    case 'lose_wanted': return new LoseWantedLogic(t, w, o);
    case 'survive': return new SurviveLogic(t, w, o);
    case 'minigame': return new MinigameLogic(t, w, o);
  }
}
