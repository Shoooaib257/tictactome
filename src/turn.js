// A page that curls as it turns. curlAngles is pure (and tested); turnPage
// builds the curling leaf in the browser and animates it.

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// The leaf is cut into nested strips, each turning a little further than the
// one before, so the free edge leads and the page bends. Returns each strip's
// angle relative to its parent, in degrees. progress runs 0..1.
export function curlAngles(progress, strips) {
  const turned = 180 * ease(progress);
  const bend = Math.sin(Math.PI * progress) * 75;
  // Thousandths of a degree, so the strips add up to exactly the outer edge's angle.
  const absolute = Array.from({ length: strips }, (_, i) => (
    Math.round(1000 * Math.min(180, turned + bend * (i / (strips - 1)) ** 1.4))));
  return absolute.map((angle, i) => (i ? angle - absolute[i - 1] : angle) / 1000);
}

const STRIPS = 10;
const DURATION = 900;

function box(className, styles = {}) {
  const el = document.createElement('div');
  el.className = className;
  Object.assign(el.style, styles);
  return el;
}

function slice(page, offset, width) {
  const face = page.cloneNode(true);
  face.removeAttribute('id');
  face.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
  Object.assign(face.style, { left: `${offset}px`, width: `${width}px` });
  return face;
}

const place = (el, rect) => Object.assign(el.style, {
  top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`, height: `${rect.height}px`,
});

// Turn the old page over onto the new one.
// next: the right-hand page turns leftwards. prev: the left-hand page turns rightwards.
// front/back are copies of the page on each side of the leaf; under is the copy
// that stays on the other side until the leaf lands. Returns a function that stops it.
export function turnPage({ spread, rects, front, back, under, direction, onDone = () => {} }) {
  const next = direction === 'next';
  const sheet = next ? rects.right : rects.left;
  const other = next ? rects.left : rects.right;
  const { width } = sheet;
  const strip = width / STRIPS;
  const sign = next ? -1 : 1;

  const keep = box('leaf under');
  place(keep, other);
  keep.append(under);

  const leaf = box('leaf curl');
  place(leaf, sheet);
  const cast = box('leaf cast');
  place(cast, other);

  const strips = [];
  let parent = leaf;
  for (let i = 0; i < STRIPS; i++) {
    const at = next ? i * strip : width - (i + 1) * strip;
    const s = box('strip', {
      width: `${strip + 0.6}px`,
      left: i === 0 ? `${at}px` : `${next ? strip : -strip}px`,
      transformOrigin: next ? 'left center' : 'right center',
    });
    const frontFace = box('face');
    frontFace.append(slice(front, -at, width));
    const backFace = box('face flip-side');
    backFace.append(slice(back, -(width - at - strip), width));
    const shades = [box('shade'), box('shade')];
    frontFace.append(shades[0]);
    backFace.append(shades[1]);
    s.append(frontFace, backFace);
    parent.append(s);
    strips.push({ s, shades });
    parent = s;
  }
  spread.append(keep, cast, leaf);

  let frame = 0;
  const started = performance.now();
  const step = (now) => {
    const progress = Math.min(1, (now - started) / DURATION);
    const angles = curlAngles(progress, STRIPS);
    let total = 0;
    strips.forEach(({ s, shades }, i) => {
      total += angles[i];
      s.style.transform = `rotateY(${sign * angles[i]}deg)`;
      const light = Math.sin((total * Math.PI) / 180);
      shades[0].style.opacity = (0.45 * light).toFixed(3);
      shades[1].style.opacity = (0.3 * light).toFixed(3);
    });
    cast.style.opacity = (0.55 * Math.sin(Math.PI * progress)).toFixed(3);
    if (progress < 1) frame = requestAnimationFrame(step);
    else stop(true);
  };
  function stop(finished = false) {
    cancelAnimationFrame(frame);
    [keep, cast, leaf].forEach((el) => el.remove());
    if (finished) onDone();
  }
  frame = requestAnimationFrame(step);
  return stop;
}

// On a phone the pages are stacked, so the old page simply lifts away upwards.
export function liftPage({ spread, rect, front }) {
  const leaf = box('leaf lift');
  place(leaf, rect);
  leaf.append(front);
  leaf.addEventListener('animationend', (event) => { if (event.target === leaf) leaf.remove(); });
  spread.append(leaf);
  return () => leaf.remove();
}
