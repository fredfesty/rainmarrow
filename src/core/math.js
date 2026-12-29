// Small maths toolbox: scalars, column-major mat4, row-major 3x4 rigid transforms.
export const { PI, sin, cos, abs, min, max, sqrt, floor, atan2, pow, exp, hypot, sign, ceil, round } = Math;
export const TAU = PI * 2;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt));
export const wrapA = a => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; };
export const approach = (a, b, s) => a < b ? min(a + s, b) : max(a - s, b);
export const easeOut = t => 1 - (1 - t) * (1 - t) * (1 - t);
export const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2;
export function makeRng(seed) { let s = (seed * 2654435761) >>> 0 || 1; const f = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; f.range = (a, b) => a + (b - a) * f(); f.int = n => floor(f() * n); f.pick = a => a[floor(f() * a.length)]; f.sign = () => f() < 0.5 ? -1 : 1; f.get = () => s; f.set = v => { s = v; }; return f; }
export const hash1 = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); };
export const vnoise = x => { const i = floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u) * 2 - 1; };

// ---- mat4, column major
export const m4 = () => new Float64Array(16);
export function perspective(o, fovy, aspect, n, f) { const t = 1 / Math.tan(fovy / 2); o.fill(0); o[0] = t / aspect; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; }
export function ortho(o, l, r, b, t, n, f) { o.fill(0); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; }
export function lookAt(o, e, c, u) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = 1 / hypot(zx, zy, zz); zx *= l; zy *= l; zz *= l;
  let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = 1 / (hypot(xx, xy, xz) || 1); xx *= l; xy *= l; xz *= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0; o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0; o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
  o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]); o[15] = 1; return o;
}
export function mul4(o, a, b) { for (let c = 0; c < 4; c++) { const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3]; for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[r + 4] * y + a[r + 8] * z + a[r + 12] * w; } return o; }
export function inv4(o, m) {
  const [a, b, c, d, e, f, g, h, i, j, k, l, n, p, q, r] = m, A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, G = i * p - j * n, H = i * q - k * n, I = i * r - l * n, J = j * q - k * p, K = j * r - l * p, L = k * r - l * q, t = 1 / (A * L - B * K + C * J + D * I - E * H + F * G);
  o[0] = (f * L - g * K + h * J) * t; o[1] = (c * K - b * L - d * J) * t; o[2] = (p * F - q * E + r * D) * t; o[3] = (k * E - j * F - l * D) * t; o[4] = (g * I - e * L - h * H) * t; o[5] = (a * L - c * I + d * H) * t; o[6] = (q * C - n * F - r * B) * t; o[7] = (i * F - k * C + l * B) * t; o[8] = (e * K - f * I + h * G) * t; o[9] = (b * I - a * K - d * G) * t; o[10] = (n * E - p * C + r * A) * t; o[11] = (j * C - i * E - l * A) * t; o[12] = (f * H - e * J - g * G) * t; o[13] = (a * J - b * H + c * G) * t; o[14] = (p * B - n * D - q * A) * t; o[15] = (i * D - j * B + k * A) * t; return o;
}
export function xf4(m, x, y, z) { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w]; }

// ---- 3x4 rigid transforms as flat arrays of 12 (row major): [r00 r01 r02 tx, r10 r11 r12 ty, r20 r21 r22 tz]
// yaw about z, then pitch about y, then roll about x (all radians), uniform scale
export function trs(x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1, sy = s, sz = s) {
  const cz = cos(yaw), Sz = sin(yaw), cy = cos(pitch), Sy = sin(pitch), cx = cos(roll), Sx = sin(roll);
  return [cz * cy * s, (cz * Sy * Sx - Sz * cx) * sy, (cz * Sy * cx + Sz * Sx) * sz, x, Sz * cy * s, (Sz * Sy * Sx + cz * cx) * sy, (Sz * Sy * cx - cz * Sx) * sz, y, -Sy * s, cy * Sx * sy, cy * cx * sz, z];
}
export function mulT(a, b) {
  return [
    a[0] * b[0] + a[1] * b[4] + a[2] * b[8], a[0] * b[1] + a[1] * b[5] + a[2] * b[9], a[0] * b[2] + a[1] * b[6] + a[2] * b[10], a[0] * b[3] + a[1] * b[7] + a[2] * b[11] + a[3],
    a[4] * b[0] + a[5] * b[4] + a[6] * b[8], a[4] * b[1] + a[5] * b[5] + a[6] * b[9], a[4] * b[2] + a[5] * b[6] + a[6] * b[10], a[4] * b[3] + a[5] * b[7] + a[6] * b[11] + a[7],
    a[8] * b[0] + a[9] * b[4] + a[10] * b[8], a[8] * b[1] + a[9] * b[5] + a[10] * b[9], a[8] * b[2] + a[9] * b[6] + a[10] * b[10], a[8] * b[3] + a[9] * b[7] + a[10] * b[11] + a[11]];
}
export const xfT = (a, x, y, z) => [a[0] * x + a[1] * y + a[2] * z + a[3], a[4] * x + a[5] * y + a[6] * z + a[7], a[8] * x + a[9] * y + a[10] * z + a[11]];
// transform whose +x axis points from a to b, "up" close to u, optional length scale
export function alongT(ax, ay, az, bx, by, bz, ux = 0, uy = 0, uz = 1, s = 1, sx = s) {
  let dx = bx - ax, dy = by - ay, dz = bz - az, l = hypot(dx, dy, dz) || 1e-6; dx /= l; dy /= l; dz /= l;
  let vx = uy * dz - uz * dy, vy = uz * dx - ux * dz, vz = ux * dy - uy * dx; l = hypot(vx, vy, vz); if (l < 1e-5) { vx = 0; vy = 1; vz = 0; l = 1; } vx /= l; vy /= l; vz /= l;
  const wx = dy * vz - dz * vy, wy = dz * vx - dx * vz, wz = dx * vy - dy * vx;
  return [dx * sx, vx * s, wx * s, ax, dy * sx, vy * s, wy * s, ay, dz * sx, vz * s, wz * s, az];
}
