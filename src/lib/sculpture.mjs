// A swept, twisted ribbon: build-time SVG and progressive canvas rendering share
// the same geometry. No mesh downloads, textures, or animation framework.
export function ribbonFaces(progress = 0, pointerX = 0, pointerY = 0, variant = 'copper') {
  const faces = [];
  const count = 160;
  const turn = -.33 + progress * .8 + pointerX * .12;
  const tilt = .47 + pointerY * .12;
  const rotate = ([x, y, z]) => {
    const xx = x * Math.cos(turn) + z * Math.sin(turn);
    const zz = -x * Math.sin(turn) + z * Math.cos(turn);
    const yy = y * Math.cos(tilt) - zz * Math.sin(tilt);
    const depth = y * Math.sin(tilt) + zz * Math.cos(tilt);
    const perspective = 780 / (780 + depth);
    return [360 + xx * perspective, 350 + yy * perspective, depth];
  };
  function point(t, edge) {
    const twist = t * 1.5 + progress * .45;
    const radius = 186 + Math.cos(t * 3 + progress) * 23;
    const width = 47 + Math.sin(t * 2) * 9;
    return rotate([
      (radius + edge * width * Math.cos(twist)) * Math.cos(t),
      (radius + edge * width * Math.cos(twist)) * Math.sin(t),
      Math.sin(t * 3) * 57 + edge * width * Math.sin(twist),
    ]);
  }
  for (let i = 0; i < count; i++) {
    const t = i / count * Math.PI * 2;
    const next = (i + 1) / count * Math.PI * 2;
    const points = [point(t, -1), point(next, -1), point(next, 1), point(t, 1)];
    const light = Math.max(0, Math.min(1, .47 + .28 * Math.cos(t * 1.5 - .4) + .24 * Math.sin(t * 3 + progress)));
    const hue = variant === 'coffee' ? 29 : 22;
    const saturation = 62 + light * 15;
    const luminance = 13 + light * 64;
    faces.push({ points, depth: points.reduce((sum, p) => sum + p[2], 0) / 4,
      fill: `hsl(${hue} ${saturation}% ${luminance}%)`,
      path: points.map((p, j) => `${j ? 'L' : 'M'}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join('') + 'Z' });
  }
  return faces.sort((a, b) => b.depth - a.depth);
}
