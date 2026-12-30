// Mesin terjemahan: jalan di dalam browser (Web Worker). Teks tidak dikirim ke mana pun.
// Mesin: Bergamot (MPL-2.0). Model: Firefox Translations, Mozilla.
importScripts('../model/daftar.js');
var Module = {};
const FALLBACK = {
  int8_prepare_a: 'int8PrepareAFallback', int8_prepare_b: 'int8PrepareBFallback',
  int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback',
  int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback',
  int8_prepare_bias: 'int8PrepareBiasFallback',
  int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback',
  int8_select_columns_of_b: 'int8SelectColumnsOfBFallback'
};
const CONFIG = `beam-size: 1
normalize: 1.0
word-penalty: 0
cpu-threads: 0
gemm-precision: int8shiftAlphaAll
skip-cost: true
alignment: soft
quiet: true
quiet-translation: true
max-length-break: 128
mini-batch-words: 1024
workspace: 128
max-length-factor: 2.0
`;
let service, siap;
const loaded = new Map();
const MAKS_MODEL = 2; // memori mesin terbatas; satu jalur butuh paling banyak dua model

function mulai() {
  return siap ||= (async () => {
    const r = await fetch('bergamot-translator-worker.wasm');
    if (!r.ok) throw new Error('mesin ' + r.status);
    const wasm = await r.arrayBuffer();
    await new Promise((ok, gagal) => {
      Module.instantiateWasm = (info, terima) => {
        const wasm_gemm = {};
        for (const k in FALLBACK) wasm_gemm[k] = (...a) => Module.asm[FALLBACK[k]](...a);
        WebAssembly.instantiate(wasm, { ...info, wasm_gemm }).then(x => terima(x.instance)).catch(gagal);
        return {};
      };
      Module.onRuntimeInitialized = ok;
      importScripts('bergamot-translator-worker.js');
    });
    service = new Module.BlockingService({ cacheSize: 0 });
  })().catch(e => { siap = null; throw e; });
}

const ukuran = p => Object.values(MODEL[p]).flat().reduce((s, [, n]) => s + n, 0);

async function ambil(bagian, maju) {
  const out = new Uint8Array(bagian.reduce((s, [, n]) => s + n, 0));
  let at = 0;
  for (const [nama, n] of bagian) {
    const r = await fetch('../model/' + nama);
    if (!r.ok) throw new Error('model ' + r.status);
    const rd = r.body.pipeThrough(new DecompressionStream('gzip')).getReader();
    const awal = at;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      if (at + value.length > awal + n) throw new Error('ukuran model salah');
      out.set(value, at); at += value.length; maju(value.length);
    }
    if (at !== awal + n) throw new Error('model terpotong');
  }
  return out;
}

function memori(bytes, rata) {
  const m = new Module.AlignedMemory(bytes.length, rata);
  m.getByteArrayView().set(bytes);
  return m;
}

async function muat(p, maju, jalur) {
  if (loaded.has(p)) return loaded.get(p);
  const f = MODEL[p];
  const model = await ambil(f.model, maju), lex = await ambil(f.lex, maju);
  const vocab = [];
  for (const k of ['vocab', 'src', 'trg']) if (f[k]) vocab.push(await ambil(f[k], maju));
  for (const [k, m] of [...loaded]) if (loaded.size >= MAKS_MODEL && !jalur.includes(k)) { loaded.delete(k); m.delete(); }
  const list = new Module.AlignedMemoryList();
  vocab.forEach(v => list.push_back(memori(v, 64)));
  const m = new Module.TranslationModel(CONFIG, memori(model, 256), memori(lex, 64), list, null);
  loaded.set(p, m);
  return m;
}

function terjemah(model, baris) {
  const input = new Module.VectorString(), opsi = new Module.VectorResponseOptions();
  baris.forEach(t => { input.push_back(t); opsi.push_back({ alignment: false, html: false, qualityScores: false }); });
  const res = model.length > 1
    ? service.translateViaPivoting(model[0], model[1], input, opsi)
    : service.translate(model[0], input, opsi);
  const out = baris.map((_, i) => res.get(i).getTranslatedText());
  input.delete(); opsi.delete(); res.delete();
  return out;
}

// Bahasa gaul -> baku, karena modelnya dilatih dengan bahasa Indonesia baku.
const GAUL = Object.fromEntries(`gua:saya gue:saya gw:saya gwe:saya aku:saya lu:kamu lo:kamu loe:kamu elu:kamu elo:kamu
ga:tidak gak:tidak nggak:tidak enggak:tidak ngga:tidak engga:tidak kagak:tidak tdk:tidak udah:sudah udh:sudah dah:sudah sdh:sudah
blm:belum belom:belum laper:lapar cape:lelah capek:lelah pengen:ingin pengin:ingin pgn:ingin mo:mau bikin:membuat bikinin:buatkan
gimana:bagaimana gmn:bagaimana gmna:bagaimana kenapa:mengapa knp:mengapa kalo:kalau klo:kalau kl:kalau krn:karena karna:karena
soalnya:karena tp:tapi tpi:tapi yg:yang dgn:dengan sm:dengan ama:dengan utk:untuk buat:untuk bgt:sekali banget:sekali bngt:sekali
emang:memang emg:memang cuma:hanya cuman:hanya aja:saja aj:saja doang:saja gitu:begitu gini:begini kayak:seperti kyk:seperti kaya:seperti
sampe:sampai pake:memakai pakai:memakai dapet:mendapat dpt:mendapat liat:lihat ngeliat:melihat denger:dengar bener:benar cepet:cepat
temen:teman tmn:teman org:orang jg:juga jgn:jangan bs:bisa bsa:bisa dmn:di_mana dimana:di_mana kmn:ke_mana kemana:ke_mana kpn:kapan
skrg:sekarang skrng:sekarang bsk:besok kmrn:kemarin kmarin:kemarin tlg:tolong mksh:terima_kasih makasih:terima_kasih trims:terima_kasih
ntar:nanti ngopi:minum_kopi entar:nanti ngopi:minum_kopi nyari:mencari nanya:bertanya ngomong:berbicara ngerti:mengerti ngasih:memberi kasi:beri nunggu:menunggu
tau:tahu gatau:tidak_tahu duit:uang bokap:ayah nyokap:ibu brp:berapa hrs:harus lg:sedang lagi:sedang dr:dari pd:pada spt:seperti`
  .split(/\s+/).map(x => x.split(':')).map(([a, b]) => [a, b.replaceAll('_', ' ')]));
// Kata yang juga punya arti baku: jangan diganti.
for (const k of ['aku', 'buat', 'kaya', 'lagi', 'pakai', 'kenapa', 'soalnya', 'dah', 'mo', 'kl', 'pd', 'dr']) delete GAUL[k];
const SISIPAN = /\s+(?:nih|sih|deh|dong|kok|loh|lho|tuh|yah)(?=\s*(?:[.,!?]|$))/gi;
function baku(t) {
  return t.replace(SISIPAN, '').replace(/\blagi(?= (?:di|ke|me|nge|ng|ny)\p{L}*)/giu, 'sedang').replace(/\bkopi\b/gi, 'coffee').replace(/(?<![\p{L}\p{N}@#./_-])\p{L}+(?![\p{L}\p{N}@_-])/gu, w => {
    if (w.length > 1 && w === w.toUpperCase()) return w; // singkatan
    const g = Object.hasOwn(GAUL, w.toLowerCase()) ? GAUL[w.toLowerCase()] : null;
    return !g ? w : w[0] !== w[0].toLowerCase() ? g[0].toUpperCase() + g.slice(1) : g;
  });
}
// Mesin hanya memotong kalimat bertitik latin; untuk aksara lain dipotong di sini.
const POTONG = new Set(['zh', 'ja', 'ko', 'ar', 'hi', 'th']);
function kalimat(t, dari) {
  if (dari === 'id') t = baku(t);
  t = t.trim();
  if (!POTONG.has(dari)) return [t];
  return (t.match(/[^。！？!?؟।]+[。！？!?؟।]*[」』”）)]*|[。！？!?؟।]+/g) || [t]).map(x => x.trim()).filter(Boolean);
}

let antre = Promise.resolve(), terbaru = 0;
onmessage = ({ data }) => {
  terbaru = data.id;
  antre = antre.then(() => kerja(data));
};
async function kerja({ id, dari, ke, teks }) {
  if (id !== terbaru || !teks) return;
  try {
    const jalur = dari === 'en' || ke === 'en' ? [`${dari}-${ke}`] : [`${dari}-en`, `en-${ke}`];
    const perlu = jalur.filter(p => !loaded.has(p));
    const total = perlu.reduce((s, p) => s + ukuran(p), 0);
    let dapat = 0, lapor = 0;
    const maju = n => {
      dapat += n;
      if (dapat === total || Date.now() - lapor > 80) { lapor = Date.now(); postMessage({ id, dapat, total }); }
    };
    if (total) postMessage({ id, dapat, total });
    await mulai();
    const model = [];
    for (const p of jalur) model.push(await muat(p, maju, jalur));
    // Tiap baris diterjemahkan sendiri supaya susunan paragraf tetap sama.
    const baris = teks.split('\n'), out = [...baris];
    const isi = baris.map((t, i) => [i, t]).filter(([, t]) => /[\p{L}\p{N}]/u.test(t));
    const T = 4;
    for (let a = 0; a < isi.length; a += T) {
      if (a) await new Promise(r => setTimeout(r));
      if (id !== terbaru) return;
      const potong = isi.slice(a, a + T);
      const k = potong.map(([, t]) => kalimat(t, dari));
      const h = terjemah(model, k.flat());
      let n = 0;
      potong.forEach(([i], j) => out[i] = h.slice(n, n += k[j].length).join(ke === 'zh' || ke === 'ja' ? '' : ' '));
      postMessage({ id, hasil: out.slice(0, potong.at(-1)[0] + 1).join('\n'), selesai: a + T >= isi.length });
    }
    if (!isi.length) postMessage({ id, hasil: teks, selesai: true });
  } catch (e) {
    postMessage({ id, gagal: String(e && e.message || e) });
  }
}
