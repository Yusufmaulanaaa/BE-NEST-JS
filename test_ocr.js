const http = require('http');
const fs = require('fs');
const boundary = '----FormBoundary' + Math.random().toString(36).slice(2);
const fileData = fs.readFileSync('./test_doc.png');

let body = '';
body += '--' + boundary + '\r\n';
body += 'Content-Disposition: form-data; name="file"; filename="test_doc.png"\r\n';
body += 'Content-Type: image/png\r\n\r\n';

const bodyBuffer = Buffer.concat([
  Buffer.from(body, 'utf8'),
  fileData,
  Buffer.from('\r\n--' + boundary + '--\r\n', 'utf8'),
]);

const req = http.request({
  hostname: '127.0.0.1',
  port: 3000,
  path: '/api/documents/scan?lang=ind',
  method: 'POST',
  headers: {
    'Content-Type': 'multipart/form-data; boundary=' + boundary,
    'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkMzEzNWMyZi1iNjdhLTRhMTUtOWYwZi05YmRlNGQ5YjE5YjYiLCJlbWFpbCI6ImRlbW9AaHVrdW1pbi50ZXN0Iiwicm9sZSI6ImNsaWVudCIsImlhdCI6MTc5ODUyMjczMywiZXhwIjoxNzk5MTI3NTMzfQ.NFnepdHjNKFbBC9wB0Cs46eYg3O7tOrzYOr4D42svL4',
    'Content-Length': bodyBuffer.length,
  },
}, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log('STATUS:', res.statusCode);
    try {
      const parsed = JSON.parse(data);
      console.log('OCR status:', parsed.ocr.status);
      console.log('OCR confidence:', parsed.ocr.confidence);
      console.log('OCR language:', parsed.ocr.language);
      console.log('OCR message:', parsed.ocr.message);
      console.log('OCR text:', parsed.text);
      console.log('Detected category:', parsed.detectedCategory);
      console.log('Quality label:', parsed.qualityLabel);
    } catch (e) {
      console.log('Response:', data.slice(0, 500));
    }
  });
});
req.on('error', (e) => console.error('Error:', e.message));
req.write(bodyBuffer);
req.end();
