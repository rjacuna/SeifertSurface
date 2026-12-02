// Shared thickness profile and spectral lookup for both renderers.
(function () {
'use strict';
const FILM_N = 1.333, LUT_MAX_NM = 1500, LUT_N = 512;
function newtonColours() {
  // Wyman, Sloan, Shirley (2013): analytic fits of the CIE 1931 colour matching functions
  const g = (x, mu, s1, s2) => { const t = (x - mu) / (x < mu ? s1 : s2); return Math.exp(-0.5 * t * t); };
  const xbar = l => 1.056 * g(l, 599.8, 37.9, 31.0) + 0.362 * g(l, 442.0, 16.0, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2);
  const ybar = l => 0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1);
  const zbar = l => 1.217 * g(l, 437.0, 11.8, 36.0) + 0.681 * g(l, 459.0, 26.0, 13.8);
  const rho2 = Math.pow((FILM_N - 1) / (FILM_N + 1), 2), Rmax = 4 * rho2 / Math.pow(1 + rho2, 2);
  const data = new Uint8Array(4 * LUT_N); let X0 = 0, Y0 = 0, Z0 = 0;
  for (let l = 380; l <= 730; l += 2) { X0 += xbar(l); Y0 += ybar(l); Z0 += zbar(l); }   // a flat spectrum
  for (let i = 0; i < LUT_N; i++) {
    const d = LUT_MAX_NM * i / (LUT_N - 1); let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 730; l += 2) {
      const c = Math.cos(4 * Math.PI * FILM_N * d / l), R = 2 * rho2 * (1 - c) / (1 + rho2 * rho2 - 2 * rho2 * c) / Rmax;
      X += R * xbar(l); Y += R * ybar(l); Z += R * zbar(l);
    }
    X /= X0; Y /= Y0; Z /= Z0;                            // relative to the flat spectrum, so R ≡ 1 is white
    let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, gg = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, b = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;   // XYZ (D65 white) to linear sRGB
    const m = Math.max(r, gg, b, 1);
    data[4 * i] = Math.round(255 * Math.max(0, r / m)); data[4 * i + 1] = Math.round(255 * Math.max(0, gg / m)); data[4 * i + 2] = Math.round(255 * Math.max(0, b / m)); data[4 * i + 3] = 255;
  }
  return data;
}
function thickness(mesh, Minimal, dmin = 100, maximum = 800) {
  const V = mesh.pos.length / 3, p = mesh.pos, dmax = Math.max(maximum, dmin + 10);
  let zmin = Infinity, zmax = -Infinity; for (let v = 0; v < V; v++) { zmin = Math.min(zmin, p[3 * v + 2]); zmax = Math.max(zmax, p[3 * v + 2]); }
  const h0 = (zmin + zmax) / 2, sc = 0.25 * (zmax - zmin) + 1e-9, d0 = new Float64Array(V);
  for (let v = 0; v < V; v++) {
    const x = p[3 * v], y = p[3 * v + 1], z = p[3 * v + 2];
    const sig = 1 / (1 + Math.exp((z - h0) / sc)), eta = Math.sin(3.1 * x + 1.7) * Math.sin(2.3 * y - 0.4) * Math.cos(2.9 * z + 0.9) + 0.5 * Math.sin(5.3 * x - 2.1 * y + 1.2 * z);
    d0[v] = mesh.fixed[v] ? dmax : dmin + (dmax - dmin) * sig + 0.05 * (dmax - dmin) * eta;
  }
  if (!mesh.topo) Minimal.prepare(mesh);
  const l = Minimal.meanEdgeLength(mesh), r = Minimal.solve(mesh, d0, { dims: 1, dt: 8 * l * l, positive: true, tol: 1e-6 });
  return Float32Array.from(r.x, value => Math.max(dmin, Math.min(dmax, value)));
}

const spectrum = newtonColours();
function color(thickness, cosine) {
  const cosFilm = Math.sqrt(1 - (1 - cosine*cosine) / (FILM_N*FILM_N));
  const coordinate = Math.max(0, Math.min(LUT_N - 1, thickness * cosFilm / LUT_MAX_NM * LUT_N - 0.5));
  const i = Math.floor(coordinate), next = Math.min(i + 1, LUT_N - 1);
  const fraction = coordinate - i;
  return [0, 1, 2].map(channel =>
    (spectrum[4*i+channel] * (1-fraction) + spectrum[4*next+channel] * fraction) / 255);
}
const SoapFilm = { spectrum, LUT_N, LUT_MAX_NM, thickness, color };
if (typeof module !== 'undefined' && module.exports) module.exports = SoapFilm;
else window.SoapFilm = SoapFilm;
})();
