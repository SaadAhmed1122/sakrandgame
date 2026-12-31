import * as THREE from 'three';
import { events } from './core/bus';
import type { Quality } from './core/contracts';
import { QUALITY } from './data/quality';
import { keepAwake } from './engine/awake';
import { InputManager } from './engine/input';
import { createSaves } from './engine/saves';
import { createSettings } from './engine/settings';
import { createStateMachine } from './engine/stateMachine';
import { buildStatics, Game } from './game';
import { PeopleRenderer } from './render/peopleRenderer';
import { filmLight } from './render/film';
import { detectQuality } from './render/quality';
import { blockForm } from './render/blockTexture';
import { WorldRenderer } from './render/worldRenderer';

const bootBar = document.querySelector<HTMLElement>('#boot-bar i'), boot = document.querySelector<HTMLElement>('#boot');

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
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), QUALITY[quality].anisotropy);
  const { world, json } = await WorldRenderer.load(`${import.meta.env.BASE_URL}assets/`, quality, anisotropy, blockForm(renderer), (r) => { if (bootBar) bootBar.style.transform = `scaleX(${r})`; });
  const people = await PeopleRenderer.load(world.pack, world.materials, quality);
  const input = new InputManager(renderer.domElement, settings);
  const statics = buildStatics(world, json);
  world.addCover(json, statics.city, statics.collision);
  const game = new Game({ renderer, quality, world, people, ...statics, settings, saves, input, state }, document.querySelector<HTMLElement>('#ui')!);
  game.start();
  boot?.remove();
  if (new URLSearchParams(location.search).has('dev')) Object.assign(window, { game, events });
}

main().catch((err: unknown) => {
  console.error(err);
  const p = document.querySelector('#boot p');
  if (p) p.textContent = 'Sakrand City could not start. It needs a browser with WebGL 2 and a network connection. Reload to try again.';
});
