// (Dec 7, owner: "Fix how hours and minutes are displayed") one way to say a length of time everywhere:
// "45 min", "3 h", "3 h 45 min", and from 10 h whole hours ("151 h"). long=true spells out hours for sentences.
export function hm(h, { long = false, floor = false, minMin = 15 } = {}) {
  const x = Number(h);
  if (!x || x <= 0) return long ? "0 hours" : "0 h";
  const H = (n) => long ? `${n.toLocaleString("en-US")} hour${n === 1 ? "" : "s"}` : `${n.toLocaleString("en-US")} h`;
  if (x >= 10) return H(floor ? Math.floor(x) : Math.round(x));
  if (x < 1) return Math.max(floor ? 5 : minMin, Math.round(x * 12) * 5) + " min";
  let m = floor ? Math.floor(x * 60 / 5) * 5 : Math.round(x * 60 / 15) * 15;   // readings are 15 minutes apart
  const hh = Math.floor(m / 60), mm = m % 60;
  return mm ? `${H(hh)} ${mm} min` : H(hh);
}
