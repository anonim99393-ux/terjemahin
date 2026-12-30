{
const $ = id => document.getElementById(id);
const BAHASA = { id: 'Indonesia', en: 'Inggris', zh: 'Mandarin', ja: 'Jepang', ko: 'Korea', ar: 'Arab', ms: 'Melayu', tl: 'Filipina (Tagalog)', th: 'Thailand', vi: 'Vietnam', hi: 'Hindi', es: 'Spanyol', fr: 'Prancis', de: 'Jerman', nl: 'Belanda', ru: 'Rusia', tr: 'Turki' };
const ada = Object.keys(BAHASA).filter(b => b === 'en' || (MODEL[b + '-en'] && MODEL['en-' + b]));
const OCR = { id: ['ind', 'eng'], en: ['eng'], ms: ['ind', 'eng'], zh: ['chi_sim'], ja: ['jpn'], ko: ['kor'] };
const CONTOH = [['en', 'id', 'Could you send me the report before Friday?'], ['id', 'en', 'Bro lu udah makan belum? Gua laper banget nih.'], ['id', 'ja', 'Di mana stasiun terdekat?']].filter(c => ada.includes(c[0]) && ada.includes(c[1]));
const teks = $('teks'), keluar = $('keluar'), dari = $('dari'), ke = $('ke'), status = $('status'), bar = status.querySelector('progress');
let pekerja, nomor = 0, jeda, tolak = '', ulang = 0, fotoKe = 0, ocr = null, ocrBahasa = '';

for (const s of [dari, ke]) for (const b of ada) s.add(new Option(BAHASA[b], b));
dari.value = 'en'; ke.value = 'id';
try {
  const [a, b] = (localStorage.getItem('terjemahin.bahasa') || '').split('>');
  if (ada.includes(a) && ada.includes(b) && a !== b) { dari.value = a; ke.value = b; }
} catch {}

function kabar(t = '', maju = null, gagal = false) {
  status.firstElementChild.textContent = t;
  status.classList.toggle('gagal', gagal);
  bar.hidden = maju === null;
  if (maju !== null) { bar.max = 1; bar.value = maju; }
}
const mb = n => Math.round(n / 1e6);

function tombol() {
  const n = teks.value.length;
  $('jumlah').textContent = n ? n.toLocaleString('id') + ' huruf' : '';
  $('hapus').disabled = !n;
  $('contoh').hidden = !!n;
  $('salin').disabled = !keluar.textContent;
  suara();
}

function mesin() {
  if (pekerja) return pekerja;
  pekerja = new Worker('mesin/terjemah.js');
  pekerja.onerror = e => { e.preventDefault(); rusak(); };
  pekerja.onmessage = ({ data: m }) => {
    if (m.id !== nomor) return;
    if (m.gagal) return rusak();
    if (m.total) {
      kabar(m.dapat < m.total ? `Menyiapkan bahasa: ${mb(m.dapat)} dari ${mb(m.total)} MB. Setelah ini langsung cepat.` : 'Menerjemahkan…', m.dapat / m.total);
      return;
    }
    keluar.textContent = m.hasil;
    keluar.classList.remove('lama');
    kabar(m.selesai ? '' : 'Masih menerjemahkan sisanya…');
    if (m.selesai) ulang = 0;
    tombol();
  };
  return pekerja;
}
// Kalau mesinnya mati (misalnya memori habis), nyalakan ulang dan coba sekali lagi.
function rusak() {
  pekerja?.terminate(); pekerja = null;
  if (!ulang++) return terjemah();
  keluar.textContent = ''; tombol();
  kabar('Bahasa gagal disiapkan. Periksa internet, lalu ubah teksnya untuk mencoba lagi.', null, true);
}

function terjemah() {
  clearTimeout(jeda);
  const t = teks.value;
  const id = ++nomor;
  if (!t.trim()) { keluar.textContent = ''; kabar(); tombol(); pekerja?.postMessage({ id, teks: '' }); return; }
  keluar.classList.add('lama');
  if (!keluar.textContent) kabar('Menerjemahkan…');
  mesin().postMessage({ id, dari: dari.value, ke: ke.value, teks: t });
}
function ganti() { ulang = 0; clearTimeout(jeda); jeda = setTimeout(terjemah, 350); saran(); tombol(); }

function tebak(t) {
  const h = r => (t.match(r) || []).length, huruf = h(/\p{L}/gu);
  if (huruf < 2) return '';
  if (h(/[\u3040-\u30ff]/g) > huruf * .1) return 'ja';
  for (const [b, r] of [['ko', /[\uac00-\ud7af]/g], ['zh', /[\u4e00-\u9fff]/g], ['ar', /[\u0600-\u06ff]/g], ['th', /[\u0e00-\u0e7f]/g], ['hi', /[\u0900-\u097f]/g], ['ru', /[\u0400-\u04ff]/g]]) if (h(r) > huruf * .4) return b;
  const id = h(/\b(yang|dan|di|ini|itu|tidak|saya|untuk|dengan|ada|bisa|mau|gua|lu|udah|sudah|apa|kamu|ke|dari|akan|berapa|mana|aja|ga|nggak)\b/gi);
  const en = h(/\b(the|and|is|are|you|to|of|for|with|this|that|it|have|what|where|please|my|your|can|not|how|was|be)\b/gi);
  return en > 1 && en > id * 2 ? 'en' : id > 1 && id > en * 2 ? 'id' : '';
}
function saran() {
  const b = tebak(teks.value.slice(0, 2000)), p = $('saran');
  // Melayu mirip Indonesia, jadi jangan disalahkan.
  const perlu = b && b !== dari.value && b !== tolak && ada.includes(b) && !(b === 'id' && dari.value === 'ms');
  p.hidden = !perlu;
  if (!perlu) return;
  p.firstElementChild.textContent = `Sepertinya ini bahasa ${BAHASA[b]}.`;
  p.lastElementChild.textContent = `Ganti ke ${BAHASA[b]}`;
  p.lastElementChild.onclick = () => { pilih(b, b === ke.value ? dari.value : ke.value); teks.focus(); };
}

function pilih(a, b) {
  dari.value = a; ke.value = b;
  try { localStorage.setItem('terjemahin.bahasa', a + '>' + b); } catch {}
  arah(); saran(); ulang = 0; keluar.textContent = ''; terjemah();
}
function arah() {
  teks.lang = dari.value; keluar.lang = ke.value;
  teks.dir = dari.value === 'ar' ? 'rtl' : 'ltr'; keluar.dir = ke.value === 'ar' ? 'rtl' : 'ltr';
}
let lama = [dari.value, ke.value];
const catat = () => lama = [dari.value, ke.value];
dari.onfocus = ke.onfocus = catat;
dari.onchange = () => { tolak = tebak(teks.value.slice(0, 2000)); pilih(dari.value, dari.value === ke.value ? lama[0] : ke.value); catat(); };
ke.onchange = () => { pilih(ke.value === dari.value ? lama[1] : dari.value, ke.value); catat(); };
$('tukar').onclick = () => {
  const t = keluar.classList.contains('lama') ? '' : keluar.textContent;
  if (t) teks.value = t;
  tolak = ''; pilih(ke.value, dari.value); catat();
};
teks.oninput = ganti;
$('hapus').onclick = () => { teks.value = ''; tolak = ''; fotoKe++; ganti(); terjemah(); teks.focus(); };
$('contoh').append(...CONTOH.map(([a, b, t]) => {
  const x = document.createElement('button');
  x.type = 'button'; x.textContent = t;
  x.onclick = () => { teks.value = t; pilih(a, b); catat(); tombol(); };
  return x;
}));

$('salin').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(keluar.textContent); b.textContent = 'Tersalin'; }
  catch { getSelection().selectAllChildren(keluar); b.textContent = 'Tekan Ctrl+C'; }
  setTimeout(() => b.textContent = 'Salin hasil', 1800);
};

// Hanya suara yang terpasang di perangkat. Suara daring mengirim teks ke pembuatnya, jadi tidak dipakai.
function cariSuara() {
  const k = { tl: 'fil' }[ke.value] || ke.value;
  return self.speechSynthesis?.getVoices().find(v => v.localService && v.lang.toLowerCase().startsWith(k));
}
function suara() { $('baca').hidden = !keluar.textContent || !cariSuara(); }
self.speechSynthesis?.addEventListener?.('voiceschanged', suara);
$('baca').onclick = () => {
  if (speechSynthesis.speaking) return speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(keluar.textContent), v = cariSuara();
  if (!v) return;
  u.voice = v; u.lang = v.lang; speechSynthesis.speak(u);
};

// Foto
const muatSkrip = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
const alamat = f => new URL(f, document.baseURI).href;
async function siapkan(gambar) {
  const g = await createImageBitmap(gambar), besar = Math.max(g.width, g.height);
  const k = besar > 2600 ? 2600 / besar : besar < 1400 ? Math.min(2.5, 1800 / besar) : 1;
  const c = document.createElement('canvas');
  c.width = Math.round(g.width * k); c.height = Math.round(g.height * k);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high'; x.drawImage(g, 0, 0, c.width, c.height);
  return c;
}
async function bacaFoto(f) {
  if (!f) return;
  if (!f.type.startsWith('image/')) return kabar('File itu bukan gambar. Pilih foto atau screenshot.', null, true);
  const ini = ++fotoKe, bahasa = OCR[dari.value];
  if (!bahasa) return kabar(`Foto berbahasa ${BAHASA[dari.value]} belum bisa dibaca. Ketik atau tempel teksnya.`, null, true);
  clearTimeout(jeda); nomor++;
  kabar('Membaca tulisan di foto…', 0);
  try {
    const c = await siapkan(f);
    if (!self.Tesseract) await muatSkrip('foto/tesseract.min.js');
    if (ocrBahasa !== bahasa.join()) {
      await ocr?.terminate(); ocr = null; ocrBahasa = '';
      const data = await Promise.all(bahasa.map(async code => {
        const r = await fetch(`foto/${code}.bin`);
        if (!r.ok) throw new Error(r.status);
        return { code, data: new Uint8Array(await r.arrayBuffer()) };
      }));
      ocr = await Tesseract.createWorker(data, 1, {
        workerPath: alamat('foto/worker.min.js'), workerBlobURL: false, corePath: alamat('foto/tesseract-core-simd-lstm.wasm.js'), cacheMethod: 'none',
        logger: m => { if (ini === fotoKe && m.status === 'recognizing text') kabar('Membaca tulisan di foto…', m.progress); }
      });
      ocrBahasa = bahasa.join();
    }
    const { data } = await ocr.recognize(c, {}, { text: true, blocks: true });
    if (ini !== fotoKe) return;
    const cjk = ['zh', 'ja'].includes(dari.value);
    const hasil = (data.blocks || []).flatMap(b => b.paragraphs).filter(p => p.confidence > 35)
      .map(p => p.lines.map((l, i, semua) => l.text.trim() + (i === semua.length - 1 ? '' : l.bbox.x1 < p.bbox.x1 - (p.bbox.x1 - p.bbox.x0) * .2 ? '\n' : cjk ? '' : ' ')).join('').replace(/(\p{Ll})- (?=\p{Ll})/gu, '$1'))
      .map(t => cjk ? t.replace(/(?<=[^\x00-\x7f]) (?=[^\x00-\x7f])/g, '') : t).filter(t => /[\p{L}\p{N}]/u.test(t)).join('\n');
    if (!hasil) return kabar(`Tidak ada tulisan ${BAHASA[dari.value]} yang terbaca. Coba foto yang lebih terang dan lurus, atau ganti bahasa asal.`, null, true);
    teks.value = hasil; ulang = 0; saran(); tombol(); terjemah();
  } catch {
    if (ini === fotoKe) kabar('Foto gagal dibaca. Coba lagi, atau pakai gambar JPG atau PNG.', null, true);
  }
}
$('foto').onclick = () => $('berkas').click();
$('berkas').onchange = e => { bacaFoto(e.target.files[0]); e.target.value = ''; };
addEventListener('paste', e => {
  const f = [...e.clipboardData?.files || []].find(f => f.type.startsWith('image/'));
  if (f && !e.clipboardData.getData('text/plain')) { e.preventDefault(); bacaFoto(f); }
});
addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); document.body.classList.add('jatuh'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('jatuh'); });
addEventListener('drop', e => { document.body.classList.remove('jatuh'); if (e.dataTransfer.files[0]) { e.preventDefault(); bacaFoto(e.dataTransfer.files[0]); } });

arah(); tombol();
}
