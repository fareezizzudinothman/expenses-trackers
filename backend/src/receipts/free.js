// Free reader: Tesseract text recognition on the server (English + Malay).
const { spawn } = require('child_process');
const parseReceipt = require('./parse');

function ocr(buffer) {
  return new Promise((resolve, reject) => {
    const p = spawn('tesseract', ['stdin', 'stdout', '-l', 'eng+msa', '--psm', '6']);
    let out = '', err = '';
    const timer = setTimeout(() => p.kill('SIGKILL'), 45000);
    p.stdout.on('data', (c) => (out += c));
    p.stderr.on('data', (c) => (err += c));
    p.on('error', reject);
    p.on('close', (code) => { clearTimeout(timer); code === 0 ? resolve(out) : reject(new Error('tesseract failed: ' + err.slice(0, 200))); });
    p.stdin.end(buffer);
  });
}

module.exports = async function readFree(buffer, today) {
  const text = await ocr(buffer);
  return { ...parseReceipt(text, today), text };
};
