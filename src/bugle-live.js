// bugle-live.js (14) — live Daily Bugle front pages for the current run, painted by city.js into
// atlas slot G4 ({N} player, {K} km, {R} ghost rival, {D} rival metres). bugle-logic.js stays the
// approved 11.3 catalogue, byte for byte.

export const LIVE = {
  km: [['CANLI', "{N} {K} KM'Yİ GEÇTİ: TEHDİT Mİ?", 'Jameson: "Durdurun şunu!"', 'spidey'],
    ['CANLI', '{K} KM VE HÂLÂ KOŞUYOR', 'Bugle muhabiri nefes nefese', 'spidey'],
    ['SON DAKİKA', "{N} {K} KM'DE: VENOM YORULDU", 'Simbiyot mola istedi', 'venom']],
  ghost: [['YARIŞ', 'HAYALET GERİDE KALDI!', "{R} {D} m'de pes etti · {N} koşuyor", 'spidey']],
  style: [['STİL', 'KIL PAYI USTASI: {N}', 'Trenler bile şaşırdı', 'spidey']],
};

// [kicker, headline, sub, photo] of LIVE[kind], row n (wraps), placeholders filled
export function liveRow(kind, n, v) {
  const list = LIVE[kind], row = list[((n % list.length) + list.length) % list.length];
  return row.map((t, i) => (i === 3 ? t : t.replaceAll('{N}', v.name).replaceAll('{K}', String(v.km ?? ''))
    .replaceAll('{R}', v.rival ?? '').replaceAll('{D}', (v.dist ?? 0).toLocaleString('tr-TR'))));
}
