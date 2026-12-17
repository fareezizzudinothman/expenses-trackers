// Exchange rates from frankfurter.app (free, no key). Rate = 1 `from` in `to`.
const cache = new Map();

module.exports = async function getRate(from, to, date) {
  from = from.toUpperCase(); to = to.toUpperCase();
  if (from === to) return 1;
  const key = `${date}|${from}|${to}`;
  if (cache.has(key)) return cache.get(key);
  const r = await fetch(`https://api.frankfurter.app/${date}?from=${from}&to=${to}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('rate_unavailable');
  const rate = (await r.json()).rates?.[to];
  if (!rate) throw new Error('rate_unavailable');
  cache.set(key, rate);
  return rate;
};
