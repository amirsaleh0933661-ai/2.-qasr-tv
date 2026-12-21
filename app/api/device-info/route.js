export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOROB = "https://api.torob.com/v4";
const DIGIKALA = "https://api.digikala.com";
const clean = v => String(v ?? "").replace(/<[^>]*>/g, " ").replace(/\\s+/g, " ").trim();
const digits = v => String(v ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const numeric = v => {
  const n = Number(digits(v).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const listOf = p => Array.isArray(p) ? p : Array.isArray(p?.results) ? p.results : Array.isArray(p?.data) ? p.data : [];
async function requestJson(base, path, params = {}) {
  const url = new URL(base + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; QasrMobileCatalog/1.0)" }, cache: "no-store", signal: AbortSignal.timeout(16000) });
  const p = await r.json().catch(() => null);
  if (!r.ok) throw new Error(p?.detail || p?.message || "HTTP " + r.status);
  return p;
}
const torob = (path, params) => requestJson(TOROB, path, params);
const digikala = (path, params) => requestJson(DIGIKALA, path, params);

function urlFrom(x) {
  if (typeof x === "string" && /^https?:\\/\\//i.test(x)) return x;
  if (x && typeof x === "object") return x.url || x.image_url || x.src || x.original || x.full || x.large || null;
  return null;
}
function imagesOf(d) {
  const raw = [...(Array.isArray(d?.media_urls) ? d.media_urls : []), ...(Array.isArray(d?.images) ? d.images : []), ...(Array.isArray(d?.image_urls) ? d.image_urls : [])];
  const urls = raw.map(urlFrom).filter(x => typeof x === "string" && /^https?:\\/\\//i.test(x));
  const main = urlFrom(d?.image_url) || urlFrom(d?.image) || urlFrom(d?.thumbnail);
  return [...new Set([main, ...urls].filter(Boolean))].slice(0, 8);
}
function digikalaImages(root) {
  const found = new Set();
  const visit = (value, depth = 0) => {
    if (!value || depth > 9) return;
    if (Array.isArray(value)) { for (const item of value) visit(item, depth + 1); return; }
    if (typeof value !== "object") return;
    for (const [key, val] of Object.entries(value)) {
      if (/image|gallery|media|photo/i.test(key)) {
        const direct = urlFrom(val);
        if (direct) found.add(direct);
      }
      if (typeof val === "object") visit(val, depth + 1);
    }
  };
  visit(root);
  return [...found].slice(0, 8);
}
function digikalaProducts(payload) {
  const found = [], seen = new Set();
  const visit = (value, depth = 0) => {
    if (!value || depth > 8) return;
    if (Array.isArray(value)) { for (const x of value) visit(x, depth + 1); return; }
    if (typeof value !== "object") return;
    const id = value.id || value.product_id || value.productId;
    const title = value.title_fa || value.title || value.name_fa || value.name;
    if (id && title && !seen.has(String(id))) { seen.add(String(id)); found.push(value); }
    for (const [key, child] of Object.entries(value)) if (typeof child === "object" && /product|result|data|item|widget/i.test(key)) visit(child, depth + 1);
  };
  visit(payload);
  return found;
}
function pickDigikalaProduct(payload, modelName) {
  const products = digikalaProducts(payload);
  const terms = clean(modelName).toLowerCase().split(/\\s+/).filter(x => x.length > 1);
  return products.map(p => {
    const title = clean(p.title_fa || p.title || p.name_fa || p.name).toLowerCase();
    const score = terms.reduce((n, t) => n + (title.includes(t) ? 1 : 0), 0);
    return { p, score };
  }).sort((a, b) => b.score - a.score)[0]?.p || null;
}
function specsOf(d) {
  const out = {}, s = d?.structural_specs || d?.key_specs || d?.specifications || d?.specs || {};
  const add = (obj, prefix = "") => {
    if (Array.isArray(obj)) { for (const x of obj) { const k = x.title || x.name || x.key, v = x.value || x.value_text; if (k && v) out[prefix + clean(k)] = clean(v); } return; }
    if (obj && typeof obj === "object") for (const [k, v] of Object.entries(obj)) { if (v === null || v === "") continue; if (typeof v === "object") add(v, prefix + clean(k.replace(/_/g, " ")) + " / "); else out[prefix + clean(k.replace(/_/g, " "))] = clean(v); }
  };
  add(s); return out;
}
function variantGroups(detail) {
  const groups = Array.isArray(detail?.variants) ? detail.variants : [];
  return groups.map(g => ({
    title: clean(g.title || g.name || "تنوع محصول"),
    items: listOf(g.items || g.values || []).map(v => {
      const title = clean(v.name1 || v.name2 || v.title || v.variant || v.subtitle || "");
      const price = numeric(v.price ?? v.min_price);
      const prk = v.random_key || v.prk || null;
      return { id: String(prk || title), title, priceToman: price, price, productUrl: prk ? "https://torob.com/p/" + prk + "/" : null, available: v.stock_status !== "ناموجود" };
    }).filter(v => v.title || v.priceToman)
  })).filter(g => g.items.length);
}
export async function GET(request) {
  const { searchParams } = new URL(request.url), name = (searchParams.get("name") || "").trim();
  if (name.length < 2 || name.length > 100) return Response.json({ ok: false, error: "نام مدل معتبر نیست." }, { status: 400 });
  try {
    const results = await torob("/base-product/search/", { q: name, page: 0, size: 8, sort: "popularity", source: "torob_search" });
    const candidates = listOf(results).filter(x => !x.is_adv && x.random_key).slice(0, 5);
    const devices = await Promise.all(candidates.map(async item => {
      let detail = {};
      try { detail = await torob("/base-product/details/", { prk: item.random_key }); } catch {}
      const merged = { ...item, ...detail };
      const price = numeric(merged.price || merged.min_price);
      const variants = variantGroups(merged);
      let gallery = [];
      let digikalaProductUrl = null;
      try {
        const searchPayload = await digikala("/v1/search/", { q: clean(merged.name1 || merged.name2 || name), page: 1 });
        const product = pickDigikalaProduct(searchPayload, merged.name1 || merged.name2 || name);
        const productId = product?.id || product?.product_id || product?.productId;
        if (productId) {
          digikalaProductUrl = "https://www.digikala.com/product/dkp-" + productId + "/";
          try {
            const detailPayload = await digikala("/v2/product/" + productId + "/");
            gallery = digikalaImages(detailPayload);
          } catch {
            gallery = digikalaImages(product);
          }
        }
      } catch (e) {
        console.warn("Qasr Digikala gallery unavailable:", e?.message);
      }
      return {
        id: String(item.random_key), name: clean(merged.name1 || merged.name2 || name),
        brand: clean(merged.brand || merged.brand_name || ""),
        image: gallery[0] || null, images: gallery, imageSource: gallery.length ? "Digikala" : null,
        digikalaProductUrl, specifications: specsOf(merged),
        priceToman: price, price, variants, minPrice: numeric(merged.min_price) || price, maxPrice: numeric(merged.max_price) || price,
        sellerCount: clean(merged.shop_text || ""), productUrl: "https://torob.com/p/" + item.random_key + "/",
        source: "Torob", raw: { name2: merged.name2 || "", availability: merged.availability ?? null, stock_status: merged.stock_status || "" }
      };
    }));
    return Response.json({ ok: true, source: "Torob", imageSource: "Digikala", devices }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Qasr device info:", error?.message);
    return Response.json({ ok: false, error: "دریافت اطلاعات ناموفق بود: " + (error?.message || "") }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
