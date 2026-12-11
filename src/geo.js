// (Dec 10) a longitude/latitude -> the home map's x, y (src/mdmap.js): the same Lambert conformal conic d3 used to draw the counties
// (scripts/make_mdmap.mjs: parallels 38.3 and 39.45, rotated to -77, fitted to 720 x 380). Checked against d3 to within 1e-11 px.
import { MAP_W, MAP_H } from "./mdmap.js";
const R = Math.PI / 180, K = 11681.756598491771, TX = 400.81416603185346, TY = 8710.596976759938;
const y0 = 38.3 * R, y1 = 39.45 * R, tany = y => Math.tan((Math.PI / 2 + y) / 2);
const N = Math.log(Math.cos(y0) / Math.cos(y1)) / Math.log(tany(y1) / tany(y0)), F = Math.cos(y0) * Math.pow(tany(y0), N) / N;
export function project(lon, lat) {
  const x = (Number(lon) + 77) * R, y = Number(lat) * R, r = F / Math.pow(tany(y), N);
  return [Math.round((TX + K * r * Math.sin(N * x)) * 10) / 10, Math.round((TY - K * (F - r * Math.cos(N * x))) * 10) / 10];
}
export const onMap = ([x, y]) => x >= 0 && y >= 0 && x <= MAP_W && y <= MAP_H;
