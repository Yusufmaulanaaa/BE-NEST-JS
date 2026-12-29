const sharp = require('sharp');
const fs = require('fs');
(async() => {
  const svg = '<svg width="400" height="200"><rect width="400" height="200" fill="white"/><text x="20" y="50" font-size="24" fill="black">Penipuan online transfer</text><text x="20" y="90" font-size="20" fill="black">Rp 5000000</text><text x="20" y="130" font-size="20" fill="black">Bukti transfer bank</text></svg>';
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  fs.writeFileSync('./test_doc.png', buf);
  console.log('OK', buf.length);
})();
