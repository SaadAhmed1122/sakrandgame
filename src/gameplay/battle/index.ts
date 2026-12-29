import type { SimDeps } from '../../core/contracts';
import { BattleSimulation } from './battleSim';
import { createBody } from './body/body';
import { createBots } from './bots/bots';
import { createCombat } from './combat/combat';
import { createBag } from './inventory/bag';
import { createLoot } from './loot/loot';
import { createPlanes } from './planes/planes';
import { createZone } from './zone/zone';

/** One match with all its real parts. */
export const createBattle = (deps: SimDeps): BattleSimulation =>
  new BattleSimulation(deps, { bag: createBag, zone: createZone, loot: createLoot, planes: createPlanes, combat: createCombat, body: createBody, bots: createBots });
