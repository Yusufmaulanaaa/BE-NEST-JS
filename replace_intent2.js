const fs = require('fs');
let content = fs.readFileSync('src/chat/legal-qa.service.ts', 'utf8');

// Replace the entire detectIntent function body from the array definition to the end of the loop
const oldArray = `    const kataSapaan = [
      'hai', 'halo', 'hello', 'hi',
      'selamat pagi', 'selamat siang',
      'selamat sore', 'selamat malam',
      'siapa kamu', 'siapa anda', 'kamu siapa', 'anda siapa',
      'dengan siapa', 'berbicara sama', 'ngobrol',
      'aku bicara sama siapa', 'saya bicara sama siapa',
      'bicara sama siapa', 'ngobrol sama siapa',
    ];
    const kataKonsultasi = [
      'saya mau konsultasi',
      'aku mau konsultasi',
      'ingin konsultasi',
      'mau konsultasi',
      'bisa konsultasi',
      'saya ingin bertanya',
    ];
    const kataAdvokat = [
      'advokat', 'pengacara',
      'bantuan hukum',
      'lembaga bantuan hukum',
      'lbh', 'cari pengacara',
    ];

    for (const kata of kataSapaan) {
      if (new RegExp(\`(?<!\\\\w)\${this.escapeRe(kata)}(?!\\\\w)\`, 'u').test(text)) return 'sapaan';
    }`;

const newBlock = `    // Single-word sapaan (dengan batas kata)
    const kataSapaanTunggal = [
      'hai', 'halo', 'hello', 'hi',
    ];
    // Frasa sapaan / identitas bot (cocokkan substring sederhana)
    const frasaSapaan = [
      'selamat pagi', 'selamat siang',
      'selamat sore', 'selamat malam',
      'siapa kamu', 'siapa anda', 'kamu siapa', 'anda siapa',
      'dengan siapa', 'berbicara sama',
      'aku bicara sama siapa', 'saya bicara sama siapa',
      'bicara sama siapa', 'ngobrol sama siapa',
      'ngobrol',
    ];

    for (const kata of kataSapaanTunggal) {
      if (new RegExp(\`(?<!\\\\w)\${this.escapeRe(kata)}(?!\\\\w)\`, 'u').test(text)) return 'sapaan';
    }
    for (const frasa of frasaSapaan) {
      if (text.includes(frasa)) return 'sapaan';
    }`;

if (!content.includes(oldArray)) {
  console.log('OLD ARRAY NOT FOUND');
  // Debug: show what's around kataSapaan
  const idx = content.indexOf('kataSapaan');
  console.log('Found at:', idx);
  console.log('Context:', JSON.stringify(content.substring(idx - 50, idx + 500)));
  process.exit(1);
}
content = content.replace(oldArray, newBlock);
fs.writeFileSync('src/chat/legal-qa.service.ts', content);
console.log('Replaced successfully');
