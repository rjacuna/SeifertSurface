const add = (a, b) => a.map((value, i) => value + b[i]);
const subtract = (a, b) => a.map((value, i) => value - b[i]);
const scale = (a, amount) => a.map(value => value * amount);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const cross = ([x, y, z], [u, v, w]) => [y*w-z*v, z*u-x*w, x*v-y*u];
const unit = vector => scale(vector, 1 / (Math.hypot(...vector) || 1));
const vector = (array, vertex) => Array.from(array.subarray(3*vertex, 3*vertex+3));
// Tachyon's screen basis uses the opposite handedness from three.js.
const coordinates = ([x, y, z]) => [x, y, -z].map(value => value.toFixed(6)).join(' ');

export function previewCamera(positions) {
  const direction = unit([-1, 0.72, -0.57]);
  const right = unit(cross(direction, [0, 0, 1]));
  const up = cross(right, direction);
  let left = Infinity, bottom = Infinity, edge = -Infinity, top = -Infinity;
  for (let i = 0; i < positions.length / 3; i++) {
    const point = vector(positions, i), x = dot(point, right), y = dot(point, up);
    left = Math.min(left, x); edge = Math.max(edge, x);
    bottom = Math.min(bottom, y); top = Math.max(top, y);
  }
  const target = add(scale(right, (left+edge)/2), scale(up, (top+bottom)/2));
  let radius = 0;
  for (let i = 0; i < positions.length / 3; i++) {
    const point = subtract(vector(positions, i), target);
    radius = Math.max(radius, Math.hypot(dot(point, right), dot(point, up)));
  }
  return { eye: subtract(target, scale(direction, 3*radius)), direction, up, zoom: 0.42/radius, orthographic: true };
}

export function tachyonScene(mesh, { camera = previewCamera(mesh.pos), width = 640, height = width,
  samples = 12, showWire = true, wireRadius = 0.033, soap } = {}) {
  const { pos, tri, loops } = mesh;
  const normals = new Float64Array(pos.length);
  for (let i = 0; i < tri.length; i += 3) {
    const vertices = tri.subarray(i, i+3);
    const [a, b, c] = Array.from(vertices, v => vector(pos, v));
    const normal = cross(subtract(b, a), subtract(c, a));
    for (const v of vertices) for (let axis = 0; axis < 3; axis++) normals[3*v+axis] += normal[axis];
  }
  const points = Array.from({length:pos.length/3}, (_, i) => coordinates(vector(pos, i)));
  const unitNormals = points.map((_, i) => coordinates(unit(vector(normals, i))));
  const { eye, direction, up, zoom, orthographic } = camera;
  const right = unit(cross(direction, up));
  const key = unit(add(direction, add(scale(right, 0.65), scale(up, -0.95))));
  const rim = unit(add(scale(direction, 0.5), add(scale(right, -1), scale(up, 0.35))));
  const scene = [
    'BEGIN_SCENE', 'RESOLUTION ' + width + ' ' + height,
    'CAMERA', 'PROJECTION ' + (orthographic ? 'ORTHOGRAPHIC' : 'PERSPECTIVE'),
    'ZOOM ' + zoom, 'ASPECTRATIO 1', 'ANTIALIASING ' + samples, 'RAYDEPTH 8',
    'CENTER ' + coordinates(eye), 'VIEWDIR ' + coordinates(direction), 'UPDIR ' + coordinates(up), 'END_CAMERA',
    'BACKGROUND 0.974 0.980 0.989',
    'DIRECTIONAL_LIGHT DIRECTION ' + coordinates(key) + ' COLOR 0.92 0.91 0.86',
    'DIRECTIONAL_LIGHT DIRECTION ' + coordinates(rim) + ' COLOR 0.38 0.45 0.54',
    'TEXDEF wire AMBIENT 0.27 DIFFUSE 0.67 SPECULAR 0.13 OPACITY 1' +
      ' PHONG METAL 0.75 PHONG_SIZE 48 COLOR 0.78 0.47 0.11 TEXFUNC 0'
  ];
  const optics = points.map((_, i) => {
    const view = orthographic ? direction : unit(subtract(vector(pos, i), eye));
    const cosine = Math.min(1, Math.abs(dot(unit(vector(normals, i)), view)));
    const opacity = soap.opacity + (1 - soap.opacity) * (1 - cosine)**4;
    const fringe = soap.color(soap.thickness[i], cosine);
    const color = fringe.map(value => (0.74 * opacity * value**0.8).toFixed(5)).join(' ');
    return { opacity, color };
  });
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i], b = tri[i+1], c = tri[i+2];
    const opacity = ((optics[a].opacity + optics[b].opacity + optics[c].opacity) / 3).toFixed(5);
    scene.push('VCSTRI V0 ' + points[a] + ' V1 ' + points[b] + ' V2 ' + points[c] +
      ' N0 ' + unitNormals[a] + ' N1 ' + unitNormals[b] + ' N2 ' + unitNormals[c] +
      ' C0 ' + optics[a].color + ' C1 ' + optics[b].color + ' C2 ' + optics[c].color +
      ' AMBIENT 0.84 DIFFUSE 0.18 SPECULAR 0 OPACITY ' + opacity + ' VCST');
  }
  if (showWire) for (const loop of loops) {
    for (let i = 0; i < loop.length; i++) {
      const from = points[loop[i]], to = points[loop[(i+1) % loop.length]];
      if (from !== to) scene.push('FCYLINDER BASE ' + from + ' APEX ' + to + ' RAD ' + wireRadius + ' wire');
      scene.push('SPHERE CENTER ' + from + ' RAD ' + wireRadius + ' wire');
    }
  }
  return scene.concat('END_SCENE', '').join('\n');
}
