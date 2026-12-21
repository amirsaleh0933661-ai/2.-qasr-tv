export function calculateDisplayPrice(marketPrice, rule = {}) {
  const base = Number(marketPrice);
  if (!Number.isFinite(base) || base < 0) return 0;
  const percent = Math.max(0, Number(rule.percent) || 0);
  const fixed = Math.max(0, Number(rule.fixedToman) || 0);
  const raw = base * (1 + percent / 100) + fixed;
  const step = Math.max(1, Number(rule.roundTo) || 10000);
  return Math.ceil(raw / step) * step;
}
export function normalizeCandidate(input, source = "manual") {
  const name = String(input?.model || input?.name || "").trim();
  const brand = String(input?.brand || "").trim();
  const variant = String(input?.variant || input?.memory || "").trim();
  const price = Number(input?.priceToman ?? input?.price ?? 0);
  if (!name || !brand) throw new Error("نام مدل و برند الزامی است.");
  return {
    id: input.id || `${brand}-${name}-${variant}`.toLowerCase().replace(/[^a-z0-9آ-ی]+/g,"-"),
    brand, model:name, variant, marketPriceToman:Number.isFinite(price)&&price>0?price:null,
    image:input.image || "", source, status:"pending",
    discoveredAt:new Date().toISOString()
  };
}