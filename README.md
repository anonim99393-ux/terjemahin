# Terjemahin

Penerjemah teks dan foto yang bekerja langsung di browser. Teks dan foto tidak dikirim ke server.

Bahasa: Indonesia, Inggris, Mandarin, Jepang, Korea, Arab, Melayu, Tagalog, Thailand, Vietnam.

## Komponen pihak ketiga

- `mesin/bergamot-translator-worker.*`: [Bergamot Translator](https://github.com/browsermt/bergamot-translator), MPL 2.0.
- `model/`: model [Firefox Translations](https://github.com/mozilla/translations) dari Mozilla, MPL 2.0. Berkas dipotong dan dikompres ulang, isinya tidak diubah.
- `foto/`: [Tesseract.js](https://github.com/naptha/tesseract.js) 7.0.0 dan datanya, Apache 2.0. Satu baris di `worker.min.js` diubah: nama bahasa diambil dari `code`, bukan `data`.
