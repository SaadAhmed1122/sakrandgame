import * as THREE from 'three';
import { events } from './core/bus';
import type { Quality } from './core/contracts';
import { QUALITY } from './data/quality';
import { keepAwake } from './engine/awake';
import { InputManager } from './engine/input';
import { createSaves } from './engine/saves';
import { createSettings } from './engine/settings';
import { createStateMachine } from './engine/stateMachine';
import { createCollision } from './engine/collision';
import { createRoadGraph } from './engine/roadGraph';
import { Front } from './front';
import { Game } from './game';
import { PeopleRenderer } from './render/peopleRenderer';
import { filmLight } from './render/film';
import { detectQuality } from './render/quality';
import { blockForm } from './render/blockTexture';
import { loadTown, WorldRenderer } from './render/worldRenderer';
import { createCity } from './world/cityData';
import { addCityColliders } from './world/colliders';

/** Lets the browser draw and answer a tap between two long pieces of work. */
const breath = (): Promise<void> => new Promise((r) => { setTimeout(r, 0); });

function storage(): Storage | null {
  try { localStorage.setItem('sakrand.probe', '1'); localStorage.removeItem('sakrand.probe'); return localStorage; } catch { return null; }
}

function createRenderer(): { renderer: THREE.WebGLRenderer; detected: Quality } {
  // Phone graphics chips smooth edges inside their tile memory, which costs far less than drawing more pixels.
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.domElement.id = 'view'; renderer.domElement.setAttribute('aria-label', 'Sakrand City, 3D view');
  filmLight(renderer);
  return { renderer, detected: detectQuality(renderer.getContext() as WebGL2RenderingContext) };
}

async function main(): Promise<void> {
  const store = storage(), settings = createSettings(store, events), saves = createSaves(store), state = createStateMachine(events);
  keepAwake(events);
  const { renderer, detected } = createRenderer();
  const forced = new URLSearchParams(location.search).get('q') as Quality | null;
  const quality = forced ?? (settings.value.quality === 'auto' ? detected : settings.value.quality);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  document.querySelector('#stage')!.append(renderer.domElement);
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), QUALITY[quality].anisotropy), form = blockForm(renderer), base = `${import.meta.env.BASE_URL}assets/`;
  const town = await loadTown(base), city = createCity(town.json), collision = createCollision(), input = new InputManager(renderer.domElement, settings);
  const front = new Front({ root: document.querySelector<HTMLElement>('#ui')!, city, collision, settings, saves, input }, state);
  front.open();
  document.querySelector('#boot')?.remove();
  await breath(); // the menu and its photo go first
  const arriving = WorldRenderer.load(base, town, quality, anisotropy, form, (r) => front.progress(r));
  await breath();
  addCityColliders(town.json, town.manifest.colliders, collision);
  await breath();
  const roads = createRoadGraph(town.json), world = await arriving;
  await breath();
  const people = PeopleRenderer.create(world.pack, world.materials, quality);
  await breath();
  world.addCover(town.json, city, collision);
  const game = new Game({ renderer, quality, world, people, city, collision, roads, settings, saves, input, state, ui: front.ui });
  front.join(game);
  requestAnimationFrame(() => requestAnimationFrame(() => renderer.domElement.classList.add('on'))); // after the first picture
  if (new URLSearchParams(location.search).has('dev')) Object.assign(window, { game, events });
  // Playing works without them, so a broken connection here is no reason to stop the game.
  world.loadDetails(base, form).catch((err: unknown) => console.error('Landmarks keep their simple form', err));
}

const TROUBLE = [
  ['en', 'Sakrand City could not start. It needs the internet and an up-to-date browser. Reload the page to try again.'],
  ['ur', 'سکرنڈ سٹی شروع نہیں ہو سکی۔ اس کے لیے انٹرنیٹ اور نیا براؤزر چاہیے۔ صفحہ دوبارہ کھولیں۔'],
  ['sd', 'سڪرنڊ سٽي شروع ٿي نه سگهي۔ ان لاءِ انٽرنيٽ ۽ نئون برائوزر گهرجي۔ صفحو ٻيهر کوليو۔'],
] as const;

main().catch((err: unknown) => {
  console.error(err);
  const box = document.querySelector<HTMLElement>('#boot') ?? document.createElement('div');
  box.id = 'boot'; box.setAttribute('role', 'alert'); box.className = 'trouble';
  box.replaceChildren(...TROUBLE.map(([lang, text]) => { const p = document.createElement('p'); p.lang = lang; p.dir = 'auto'; p.textContent = text; return p; }));
  document.body.append(box);
});
