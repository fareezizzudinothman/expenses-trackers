// Finds the total, date and shop name in text read from a receipt (free reader).
const MONTHS = { jan: 1, feb: 2, mar: 3, mac: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, ogo: 8, ogos: 8, sep: 9, sept: 9, oct: 10, okt: 10, nov: 11, dec: 12, dis: 12 };
const AMOUNT = /(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d+)[.,](\d{2})(?![\d])/g;
const TOTAL_WORDS = /\b(grand\s*total|jumlah\s*besar|nett?\s*total|net\s*amount|amount\s*due|total\s*(amount|due|payable|sales|rm|myr)?|jumlah|to\s*pay|perlu\s*dibayar)\b/i;
const STRONG_TOTAL = /\b(grand\s*total|jumlah\s*besar|nett?\s*total|net\s*amount|amount\s*due|total\s*(due|payable)|to\s*pay|perlu\s*dibayar)\b/i;
const NOT_TOTAL = /sub\s*-?\s*total|total\s*(qty|quantity|items?|disc\w*|saving\w*|tax|sst|gst)|\b(tax|gst|sst|service\s*charge|change|baki|cash|tunai|tendered|rounding|pembundaran|discount|diskaun|qty)\b/i;

// Lines whose amount is money handed over, not the bill.
const PAYMENT = /\b(cash|tunai|change|baki|tendered|visa|master\w*|card|kad|debit|credit|e-?wallet|tng)\b/i;
const amountsIn = (line) => [...line.matchAll(AMOUNT)].map((m) => Number(m[1].replace(/,/g, '') + '.' + m[2]));

function findTotal(lines) {
  const picks = [];
  lines.forEach((line, i) => {
    if (!TOTAL_WORDS.test(line) || NOT_TOTAL.test(line)) return;
    let nums = amountsIn(line);
    if (!nums.length && lines[i + 1] && !NOT_TOTAL.test(lines[i + 1])) nums = amountsIn(lines[i + 1]);
    if (nums.length) picks.push({ value: nums[nums.length - 1], strong: STRONG_TOTAL.test(line), i });
  });
  const strong = picks.filter((p) => p.strong);
  const best = (strong.length ? strong : picks).at(-1); // the last one is usually after rounding
  if (best) return best.value;
  const sub = lines.filter((l) => /sub\s*-?\s*total/i.test(l)).flatMap(amountsIn).at(-1);
  if (sub) return sub;
  const all = lines.filter((l) => !PAYMENT.test(l) && !/tax|sst|gst|rounding|pembundaran|disc/i.test(l)).flatMap(amountsIn).filter((n) => n > 0 && n < 100000);
  return all.length ? Math.max(...all) : null;
}

function validDate(y, m, d, today) {
  if (y < 100) y += 2000;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1 || y < 2000) return null;
  const iso = dt.toISOString().slice(0, 10);
  return iso <= today ? iso : null; // a receipt is never from the future
}

function findDate(text, today) {
  let m;
  const iso = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/g;
  while ((m = iso.exec(text))) { const d = validDate(+m[1], +m[2], +m[3], today); if (d) return d; }
  // Malaysian receipts write day first: 05/12/2026, 5-12-26
  const dmy = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/g;
  while ((m = dmy.exec(text))) {
    let [day, mon] = [+m[1], +m[2]];
    if (mon > 12 && day <= 12) [day, mon] = [mon, day];
    const d = validDate(+m[3], mon, day, today); if (d) return d;
  }
  const words = /\b(\d{1,2})\s*([a-z]{3,4})[a-z]*[\s,-]*(\d{2,4})\b|\b([a-z]{3,4})[a-z]*\s+(\d{1,2}),?\s+(\d{4})\b/gi;
  while ((m = words.exec(text))) {
    const [day, mon, year] = m[1] ? [m[1], m[2], m[3]] : [m[5], m[4], m[6]];
    const mo = MONTHS[mon.toLowerCase()];
    if (mo) { const d = validDate(+year, mo, +day, today); if (d) return d; }
  }
  return null;
}

// Lines that are not the shop name: headings, contact details, addresses (start with a street word or hold a postcode), item and total lines.
const SKIP = /receipt|resit|invoice|invois|tax|cukai|\btel\b|phone|fax|www\.|@|\.com|^no[.:\s]|gst|sst|reg\b|address|welcome|selamat|thank|terima kasih|^(jalan|jln|lot|lorong|taman)\b|\b\d{5}\b|total|jumlah|qty|date|tarikh|time|masa|\d+[.,]\d{2}\b/i;
const titleCase = (s) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s(/&-])(\p{L})/gu, (a, b, c) => b + c.toUpperCase()) : s);

function findMerchant(lines) {
  for (const raw of lines.slice(0, 6)) {
    const line = raw.replace(/[|_*=~#]+/g, ' ').replace(/\s+/g, ' ').trim();
    const letters = (line.match(/\p{L}/gu) || []).length;
    if (line.length < 3 || line.length > 45 || letters < 3 || letters / line.length < 0.5 || SKIP.test(line)) continue;
    const name = line.replace(/\((m|\d+-?\w?)\)|\b(sdn\.?\s*bhd\.?|berhad|bhd\.?)/gi, '').replace(/\s+/g, ' ').replace(/[\s,.-]+$/, '').trim();
    if (name.length >= 3) return titleCase(name).slice(0, 60);
  }
  return null;
}

module.exports = function parseReceipt(text, today) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return { merchant: findMerchant(lines), date: findDate(text, today), total: findTotal(lines), currency: null, category: null };
};
