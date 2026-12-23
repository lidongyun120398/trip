let reverseFlow: (() => void) | undefined;
let fadeTimer: number | undefined;
let preparedMap: { width: number; height: number; url: string } | undefined;

function createArrivalMap() {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 840 / Math.max(innerWidth, innerHeight));
  const width = Math.round(innerWidth * scale);
  const height = Math.round(innerHeight * scale);
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context || !width || !height) return;

  const arrival = new Float32Array(width * height);
  const span = Math.min(width, height * 1.5);

  function varyFlow(size: number, strength: number) {
    const cell = Math.max(1, Math.round(size * span));
    const stride = Math.ceil(width / cell) + 1;
    const field = new Float32Array(stride * (Math.ceil(height / cell) + 1));
    for (let index = 0; index < field.length; index++) field[index] = (Math.random() - .5) * strength * span;
    const weights = new Float32Array(cell);
    for (let index = 0; index < cell; index++) {
      const offset = index / cell;
      weights[index] = offset * offset * (3 - 2 * offset);
    }
    for (let row = 0; row < height; row++) {
      const start = Math.floor(row / cell) * stride;
      const blend = weights[row % cell];
      let left = field[start] + blend * (field[start + stride] - field[start]);
      let pixel = row * width;
      const end = pixel + width;
      for (let corner = start + 1; pixel < end; corner++) {
        const right = field[corner] + blend * (field[corner + stride] - field[corner]);
        for (let offset = 0; offset < cell && pixel < end; offset++) {
          arrival[pixel++] += left + weights[offset] * (right - left);
        }
        left = right;
      }
    }
  }

  function drop(centerX: number, centerY: number, radius: number, lead: number) {
    const left = Math.max(0, Math.floor(centerX - radius));
    const top = Math.max(0, Math.floor(centerY - radius));
    for (let row = top; row <= centerY + radius && row < height; row++) {
      for (let column = left; column <= centerX + radius && column < width; column++) {
        const distanceSquared = ((column - centerX) ** 2 + (row - centerY) ** 2) / (radius * radius);
        if (distanceSquared >= 1) continue;
        const index = row * width + column;
        arrival[index] = Math.min(arrival[index], -lead * (1 - distanceSquared));
      }
    }
  }

  for (let cluster = 0; cluster < 32 * width * height / (span * span); cluster++) {
    const centerX = Math.random() * width;
    const centerY = Math.random() * height;
    const radius = (.018 + Math.random() * .048) * span;
    const lead = (.07 + Math.random() * .085) * span * Math.min(1, .45 + centerX / (.2 * span));
    drop(centerX, centerY, radius, lead);
    for (let lobe = 0; lobe < 5; lobe++) {
      const angle = Math.random() * 2 * Math.PI;
      const reach = radius * (.4 + Math.random() * .42);
      drop(centerX + Math.cos(angle) * reach, centerY + Math.sin(angle) * reach,
        radius * (.25 + Math.random() * .32), lead * (.45 + Math.random() * .34));
    }
    for (let speck = 0; speck < 14; speck++) {
      const angle = Math.random() * 2 * Math.PI;
      const reach = radius * (1 + Math.random() * 1.7);
      drop(centerX + Math.cos(angle) * reach, centerY + Math.sin(angle) * reach,
        1 + radius * .24 * Math.random() ** 3, lead * (.3 + Math.random() * .55));
    }
  }
  varyFlow(.31, .23);
  varyFlow(.14, .13);
  varyFlow(.06, .066);
  varyFlow(.022, .033);
  varyFlow(.008, .019);
  varyFlow(.003, .012);

  let first = Infinity;
  let last = -Infinity;
  for (let index = 0; index < arrival.length; index++) {
    const time = arrival[index] + index % width + (Math.random() - .5) * span * .009;
    arrival[index] = time;
    first = Math.min(first, time);
    last = Math.max(last, time);
  }
  const image = context.createImageData(width, height);
  for (let index = 0; index < arrival.length; index++) {
    image.data[index * 4 + 3] = 255 * (last - arrival[index]) / (last - first);
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export function prepareInk() {
  if (typeof document.startViewTransition !== 'function' || typeof requestIdleCallback !== 'function') return;
  requestIdleCallback(() => {
    if (reverseFlow || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (preparedMap?.width === innerWidth && preparedMap.height === innerHeight) return;
    const url = createArrivalMap();
    if (url) preparedMap = { width: innerWidth, height: innerHeight, url };
  });
}

export async function revealTheme(button: HTMLButtonElement, applyTheme: () => void) {
  const root = document.documentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (reverseFlow) {
    reverseFlow();
    return;
  }
  if (reducedMotion.matches || document.hidden) {
    applyTheme();
    return;
  }

  const texture = document.querySelector<SVGFEImageElement>('#ink-arrival');
  const flow = document.querySelector<SVGFEFuncAElement>('#ink-flow');
  const cached = preparedMap?.width === innerWidth && preparedMap.height === innerHeight ? preparedMap.url : undefined;
  const map = typeof document.startViewTransition === 'function' && flow && texture && (cached ?? createArrivalMap());
  if (!map || !texture || !flow) {
    window.clearTimeout(fadeTimer);
    root.classList.add('ink-fade');
    applyTheme();
    fadeTimer = window.setTimeout(() => root.classList.remove('ink-fade'), 340);
    return;
  }

  preparedMap = undefined;
  texture.setAttribute('href', map);
  root.classList.add('ink-reveal');
  let transition: ViewTransition;
  try {
    transition = document.startViewTransition(applyTheme);
  } catch {
    root.classList.remove('ink-reveal');
    texture.removeAttribute('href');
    applyTheme();
    return;
  }

  let reversed = false;
  let animation: Animation | undefined;
  let frame = 0;
  const skip = () => transition.skipTransition();
  reverseFlow = () => {
    reversed = !reversed;
    if (animation) animation.reverse();
    else skip();
  };
  const onRootClick = (event: MouseEvent) => {
    if (event.target !== root || !button.isConnected) return;
    const { left, right, top, bottom } = button.getBoundingClientRect();
    if (event.clientX >= left && event.clientX < right && event.clientY >= top && event.clientY < bottom) {
      reverseFlow?.();
    }
  };
  root.addEventListener('click', onRootClick);
  reducedMotion.addEventListener('change', skip);
  try {
    await transition.ready;
    animation = document.getAnimations().find(item => item instanceof CSSAnimation && item.animationName === 'ink-settle');
    if (!animation) return skip();
    const paint = () => {
      const progress = animation?.effect?.getComputedTiming().progress ?? 0;
      const spread = progress + .6 * progress * (1 - progress) * (2 * progress - .6);
      flow.intercept.baseVal = 22 * spread - 21;
      frame = requestAnimationFrame(paint);
    };
    paint();
    await transition.finished;
  } catch {
    skip();
    await transition.finished;
  } finally {
    cancelAnimationFrame(frame);
    reverseFlow = undefined;
    root.removeEventListener('click', onRootClick);
    reducedMotion.removeEventListener('change', skip);
    if (reversed) applyTheme();
    root.classList.remove('ink-reveal');
    flow.intercept.baseVal = -21;
    texture.removeAttribute('href');
    prepareInk();
  }
}
