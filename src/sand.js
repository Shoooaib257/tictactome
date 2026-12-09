// The sand over the buried book. The bookkeeping is pure (and tested);
// mountSand draws it on a canvas in the browser.

export const DIG_THRESHOLD = 0.55;
const COLS = 14;
const ROWS = 10;
const RADIUS = 0.17;

// Tracks which parts of the book are uncovered, on a coarse grid. x and y run 0..1.
export function createDig() {
  const open = new Set();
  return {
    scoop(x, y) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const dx = (c + 0.5) / COLS - x;
          const dy = (r + 0.5) / ROWS - y;
          if (dx * dx + dy * dy <= RADIUS * RADIUS) open.add(r * COLS + c);
        }
      }
    },
    cleared: () => open.size / (COLS * ROWS),
    done: () => open.size / (COLS * ROWS) >= DIG_THRESHOLD,
  };
}

// Where the n-th keyboard scoop lands: a spiral out from the middle.
export function digSpot(n) {
  const turn = n * 2.399963; // golden angle
  const reach = Math.min(0.42, 0.09 * Math.sqrt(n + 1));
  return [0.5 + reach * Math.cos(turn), 0.5 + reach * Math.sin(turn) * 0.9]
    .map((v) => Math.min(1, Math.max(0, v)));
}

// Paints sand on the canvas; scoop(x, y) clears a soft hole and throws grains.
// With { image, place } the sand is cut from the beach photo, placed so it lines
// up with the same photo behind the canvas; without it, sand is drawn by hand.
export function mountSand(canvas, { calm = false, image = null, place = null } = {}) {
  const ctx = canvas.getContext('2d');
  const dig = createDig();
  const { width, height } = canvas;

  ctx.globalCompositeOperation = 'source-over';
  if (image && place) paintPhoto(ctx, width, height, image, place);
  else paintSand(ctx, width, height);

  function scoop(x, y) {
    dig.scoop(x, y);
    const cx = x * width;
    const cy = y * height;
    const r = RADIUS * Math.min(width, height) * 1.6;
    ctx.globalCompositeOperation = 'destination-out';
    const hole = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r);
    hole.addColorStop(0, '#000');
    hole.addColorStop(1, '#0000');
    ctx.fillStyle = hole;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    if (!calm) throwGrains(canvas, cx, cy);
  }

  return { scoop, done: dig.done, cleared: dig.cleared };
}

function throwGrains(canvas, x, y) {
  const parent = canvas.parentElement;
  if (!parent) return;
  const scale = canvas.getBoundingClientRect().width / canvas.width || 1;
  for (let i = 0; i < 14; i++) {
    const grain = document.createElement('i');
    grain.className = 'grain';
    const angle = Math.random() * Math.PI * 2;
    const distance = 30 + Math.random() * 60;
    grain.style.left = `${canvas.offsetLeft + x * scale}px`;
    grain.style.top = `${canvas.offsetTop + y * scale}px`;
    grain.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    grain.style.setProperty('--dy', `${Math.sin(angle) * distance - 40}px`);
    grain.addEventListener('animationend', () => grain.remove());
    parent.append(grain);
  }
}

function paintPhoto(ctx, width, height, image, place) {
  ctx.drawImage(image, place.x, place.y, place.width, place.height);
  // Light from the top left, shade at the foot: the flat photo reads as a heap.
  const light = ctx.createLinearGradient(0, 0, width * 0.3, height);
  light.addColorStop(0, '#fff3dc40');
  light.addColorStop(0.55, '#fff3dc00');
  light.addColorStop(1, '#5a3c1a38');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
}

function paintSand(ctx, width, height) {
  const grains = ['#c8a676', '#b8925f', '#d9bc8c', '#a98352', '#e3cba0'];
  ctx.fillStyle = '#c8a676';
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < (width * height) / 18; i++) {
    ctx.fillStyle = grains[i % grains.length];
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.6, 1.6);
  }
  // A few ripples where the wind has combed the sand.
  ctx.strokeStyle = '#a9855433';
  ctx.lineWidth = 3;
  for (let y = 18; y < height; y += 26) {
    ctx.beginPath();
    for (let x = 0; x <= width; x += 12) ctx.lineTo(x, y + Math.sin(x / 40 + y) * 4);
    ctx.stroke();
  }
}
