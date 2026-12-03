import {createScene} from './scene.mjs';
import {bindInput} from './input-controls.mjs';

const canvas = document.querySelector('#scene');
const scene = createScene(canvas);
const count = document.querySelector('#pieces');
const status = document.querySelector('#status');
let cuts = 0;

const controls = bindInput(canvas, scene, {
  onStatus: message => { status.textContent = message; },
  onStroke: (a, b) => {
    const hit = scene.cut(a, b) > 0;
    if (hit) count.textContent = '已切开 ' + (++cuts) + ' 次';
    status.textContent = hit ? '切中了！换个角度，再划一次。' : '划线已识别。试着划过石塔的两边。';
  }
});

document.querySelector('#reset').addEventListener('click', () => {
  controls.cancelStroke();
  scene.reset();
  cuts = 0;
  count.textContent = '已切开 0 次';
  status.textContent = '石塔已重建。';
});
