const BASE = "https://api.majidapi.ir/price/mobile";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const first = (o, keys) => {
  for (const k of keys) if (o?.[k] !== undefined && o?.[k] !== null && o?.[k] !== "") return o[k];
  return undefined;
};
const asNumber = value => {
  if (typeof value === "number") return value;
  const s = String(value ?? "").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[^0-9.]/g,"");
  const n = Number(s); return Number.isFinite(n) && n > 0 ? n : null;
};
function collectObjects(payload, predicate, out = [], seen = new Set()) {
  if (!payload || typeof payload !== "object") return out;
  if (Array.isArray(payload)) { for (const x of payload) collectObjects(x,predicate,out,seen); return out; }
  if (predicate(payload)) {
    const key = JSON.stringify([payload.id,payload.brand_id,payload.model,payload.name,payload.title,payload.price]);
    if (!seen.has(key)) { seen.add(key); out.push(payload); }
  }
  for (const value of Object.values(payload)) if (value && typeof value === "object") collectObjects(value,predicate,out,seen);
  return out;
}
async function requestApi(params) {
  const token = process.env.MAJID_API_TOKEN;
  if (!token) throw new Error("MAJID_TOKEN_MISSING");
  const url = new URL(BASE);
  for (const [k,v] of Object.entries(params)) url.searchParams.set(k,String(v));
  url.searchParams.set("token", token);
  const response = await fetch(url,{headers:{Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(18000)});
  if (!response.ok) throw new Error(response.status === 401 ? "MAJID_TOKEN_INVALID" : "Majid API HTTP "+response.status);
  return response.json();
}
function brandObjects(data) {
  return collectObjects(data, o => {
    const name=first(o,["brand","brand_name","name","title","manufacturer"]);
    const id=first(o,["id","brand_id","brandId"]);
    return name && id !== undefined && !first(o,["model","product_name","mobile_name"]);
  });
}
function phoneObjects(data, brandName) {
  return collectObjects(data, o => {
    const model=first(o,["model","model_name","mobile_name","product_name","title","name"]);
    const price=first(o,["price","amount","current_price","final_price","price_toman","priceToman"]);
    return typeof model==="string" && model.trim().length>2 && price !== undefined;
  }).map(o => {
    const model=String(first(o,["model","model_name","mobile_name","product_name","title","name"])).trim();
    const price=asNumber(first(o,["price_toman","priceToman","current_price","final_price","price","amount"]));
    const brand=String(first(o,["brand","brand_name","manufacturer"]) || brandName || "نامشخص");
    const specs={};
    for (const [k,v] of Object.entries(o)) {
      if (["model","model_name","mobile_name","product_name","title","name","brand","brand_name","manufacturer","price","amount","current_price","final_price","price_toman","priceToman","id","brand_id"].includes(k)) continue;
      if (v !== null && v !== undefined && typeof v !== "object") specs[k]=v;
    }
    const variant=String(first(o,["variant","memory","storage","ram","capacity"]) || "");
    const id=String(first(o,["id","product_id","mobile_id"]) || [brand,model,variant].join("-")).toLowerCase().replace(/[^a-z0-9آ-ی]+/g,"-");
    return {id,brand,model,variant,priceToman:price,specifications:specs,raw:o};
  }).filter(x=>x.priceToman);
}

export async function GET(request) {
  const {searchParams}=new URL(request.url);
  const model=(searchParams.get("model")||"").trim();
  const mode=searchParams.get("mode")||"search";
  try {
    if (mode==="latest") {
      const brandsData=await requestApi({action:"brands"});
      const brands=brandObjects(brandsData);
      if (!brands.length) return Response.json({ok:false,error:"فهرست برندها از مجید API دریافت شد، اما ساختار پاسخ قابل شناسایی نبود."},{status:502});
      const selected=brands.slice(0,30);
      const results=await Promise.allSettled(selected.map(async b=>{
        const id=first(b,["id","brand_id","brandId"]);
        const name=String(first(b,["brand","brand_name","name","title","manufacturer"])||"نامشخص");
        const data=await requestApi({action:"brand",brand:id,page:1});
        return phoneObjects(data,name);
      }));
      const items=results.flatMap(r=>r.status==="fulfilled"?r.value:[]);
      const failed=results.filter(r=>r.status==="rejected").length;
      const unique=new Map();
      for(const item of items) unique.set(item.id,item);
      return Response.json({ok:true,source:"Majid API",fetchedAt:new Date().toISOString(),brands:brands.length,items:[...unique.values()],failedBrands:failed});
    }
    if (!model || model.length<2 || model.length>80) return Response.json({ok:false,error:"نام مدل را وارد کنید."},{status:400});
    const data=await requestApi({action:"search",model,page:1});
    return Response.json({ok:true,source:"Majid API",fetchedAt:new Date().toISOString(),data});
  } catch(error) {
    console.error("Majid API catalog error:",error?.message);
    const message = error?.message === "MAJID_TOKEN_MISSING"
      ? "توکن مجید API در تنظیمات سرور ثبت نشده است."
      : error?.message === "MAJID_TOKEN_INVALID"
        ? "توکن مجید API نامعتبر یا غیرفعال است."
        : error?.name === "TimeoutError"
          ? "پاسخ مجید API بیش از حد طول کشید."
          : "دریافت اطلاعات از مجید API ناموفق بود.";
    return Response.json({ok:false,error:message},{status:error?.message==="MAJID_TOKEN_MISSING"?503:502});
  }
}
