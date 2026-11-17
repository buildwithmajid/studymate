// Membuat PDF uji untuk pipeline ingest:
//   test/fixtures/graf-50hlm.pdf  50 halaman teks (header/footer berulang, kata terpotong tanda hubung)
//   test/fixtures/scan.pdf        5 halaman tanpa lapisan teks (meniru hasil scan)
//   test/fixtures/bukan-pdf.pdf   file teks yang diberi ekstensi .pdf
// Jalankan: node scripts/make-fixtures.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const outDir = path.join(process.cwd(), "test", "fixtures");
mkdirSync(outDir, { recursive: true });

const topics = [
  ["Graf dan simpul", "Graf G = (V, E) terdiri dari himpunan simpul V yang tidak kosong dan himpunan sisi E yang menghubungkan pasangan simpul."],
  ["Derajat simpul", "Derajat sebuah simpul adalah jumlah sisi yang bersisian dengan simpul tersebut. Jumlah derajat semua simpul selalu dua kali jumlah sisi."],
  ["Lintasan", "Lintasan dari simpul u ke simpul v adalah barisan simpul dan sisi yang berselang-seling, dimulai dari u dan berakhir di v."],
  ["Graf terhubung", "Graf G disebut terhubung jika untuk setiap pasang simpul u dan v terdapat lintasan dari u ke v."],
  ["Komponen terhubung", "Komponen terhubung adalah subgraf terhubung maksimal dari G. Graf tidak terhubung memiliki lebih dari satu komponen."],
  ["Sirkuit Euler", "Graf terhubung memiliki sirkuit Euler jika dan hanya jika setiap simpulnya berderajat genap."],
  ["Lintasan Euler", "Graf terhubung memiliki lintasan Euler jika dan hanya jika tepat nol atau dua simpulnya berderajat ganjil."],
  ["Graf Hamilton", "Sirkuit Hamilton melewati setiap simpul tepat satu kali lalu kembali ke simpul asal. Belum ada syarat perlu dan cukup yang sederhana."],
  ["Pohon", "Pohon adalah graf terhubung yang tidak mengandung sirkuit. Pohon dengan n simpul selalu memiliki n - 1 sisi."],
  ["Pohon merentang", "Pohon merentang dari graf terhubung G adalah subgraf yang merupakan pohon dan memuat semua simpul G."],
  ["Algoritma Kruskal", "Algoritma Kruskal membentuk pohon merentang minimum dengan memilih sisi berbobot terkecil yang tidak membentuk sirkuit."],
  ["Algoritma Prim", "Algoritma Prim menumbuhkan pohon merentang minimum dari satu simpul dengan selalu menambahkan sisi termurah yang keluar dari pohon."],
  ["Graf bipartit", "Graf bipartit adalah graf yang simpulnya dapat dibagi menjadi dua himpunan sehingga setiap sisi menghubungkan simpul dari himpunan berbeda."],
  ["Pewarnaan graf", "Bilangan kromatik adalah jumlah warna minimum untuk mewarnai simpul sehingga simpul bertetangga memiliki warna berbeda."],
  ["Graf planar", "Graf planar dapat digambar pada bidang datar tanpa ada sisi yang bersilangan. Rumus Euler: n - e + f = 2."],
  ["Lintasan terpendek", "Algoritma Dijkstra mencari lintasan terpendek dari satu simpul sumber ke semua simpul lain pada graf berbobot tidak negatif."],
];

const filler =
  "Pembahasan ini disertai contoh soal yang sering keluar pada ujian tengah semester. Perhatikan definisi dengan teliti, " +
  "karena banyak kesalahan terjadi akibat tertukarnya istilah lintasan, sirkuit, dan jalur. Untuk latihan, gambarkan graf " +
  "kecil dengan lima sampai tujuh simpul lalu periksa sifatnya satu per satu.";

function wrap(text, font, size, width) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

async function textBook() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (let i = 0; i < 50; i++) {
    const page = pdf.addPage([595, 842]);
    const [title, def] = topics[i % topics.length];
    page.drawText("IF2120 Matematika Diskrit - Bab 3 Graf", { x: 56, y: 800, size: 9, font, color: rgb(0.4, 0.4, 0.4) });
    page.drawText(`${i + 1}. ${title}`, { x: 56, y: 750, size: 18, font: bold });
    let y = 715;
    const body = [
      `Definisi (hlm. ${i + 1}). ${def}`,
      filler,
      `Contoh ${i + 1}: misalkan graf memiliki ${i + 4} simpul dan ${i + 6} sisi. Tentukan apakah graf tersebut terhubung, lalu hitung derajat setiap simpulnya.`,
    ];
    for (const para of body) {
      for (const line of wrap(para, font, 11, 480)) {
        page.drawText(line, { x: 56, y, size: 11, font });
        y -= 16;
      }
      y -= 10;
    }
    // Kata terpotong tanda hubung di akhir baris (harus disambung saat ekstraksi).
    page.drawText("Konsep ini akan dipakai lagi pada pembahasan algo-", { x: 56, y, size: 11, font });
    page.drawText(`ritma penelusuran untuk topik ${title.toLowerCase()}.`, { x: 56, y: y - 16, size: 11, font });
    page.drawText(`Halaman ${i + 1} dari 50`, { x: 260, y: 40, size: 9, font, color: rgb(0.4, 0.4, 0.4) });
  }
  return pdf.save();
}

async function scanned() {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 5; i++) {
    const page = pdf.addPage([595, 842]);
    for (let r = 0; r < 30; r++) {
      page.drawRectangle({ x: 56, y: 760 - r * 22, width: 300 + ((r * 37) % 180), height: 8, color: rgb(0.2, 0.2, 0.2) });
    }
  }
  return pdf.save();
}

writeFileSync(path.join(outDir, "graf-50hlm.pdf"), await textBook());
writeFileSync(path.join(outDir, "scan.pdf"), await scanned());
writeFileSync(path.join(outDir, "bukan-pdf.pdf"), "Ini bukan PDF, hanya teks biasa.\n");
console.log("Fixture dibuat di", outDir);
