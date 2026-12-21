const BASE = "https://api.majidapi.ir/price/mobile";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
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
  if (Array.isArray(payload)) {
    for (const x of payload) collectObjects(x,predicate,out,seen);
    return out;
  }
  if (predicate(payload)) {
    const key = JSON.stringify([payload.id,payload.brand_id,payload.model,payload.name,payload.title,payload.price]);
    if (!seen.has(key)) { seen.add(key); out.push(payload); }
  }
  for (const value of Object.values(payload)) if (value && typeof value === "object") collectObjects(value,predicate,out,seen);
  return out;
}
function findArrays(payload, out = []) {
  if (!payload || typeof payload !== "object") return out;
  if (Array.isArray(payload)) {
    if (payload.length && payload.some(x => x && typeof x === "object")) out.push(payload);
    for (const item of payload) findArrays(item,out);
    return out;
  }
  for (const value of Object.values(payload)) if (value && typeof value === "object") findArrays(value,out);
  return out;
}
function pageInfo(payload) {
  const objects = collectObjects(payload, o =>
    ["current_page","currentPage","last_page","lastPage","total_pages","totalPages","has_more","hasMore","next_page","nextPage"].some(k => o[k] !== undefined)
  );
  for (const o of objects) {
    const current = asNumber(first(o,["current_page","currentPage","page"]));
    const last = asNumber(first(o,["last_page","lastPage","total_pages","totalPages"]));
    const hasMore = first(o,["has_more","hasMore","has_next","hasNext"]);
    const next = first(o,["next_page","nextPage"]);
    if (hasMore === false || hasMore === 0 || hasMore === "false") return { done:true };
    if (last && current && current >= last) return { done:true };
    if (next === null || next === false || next === "") return { done:true };
    if (last && current && current < last) return { done:false };
    if (hasMore === true || hasMore === 1 || hasMore === "true" || next) return { done:false };
  }
  return null;
}
async function requestApi(params) {
  const token = process.env.MAJID_API_TOKEN;
  if (!token) throw new Error("MAJID_TOKEN_MISSING");
  const url = new URL(BASE);
  for (const [k,v] of Object.entries(params)) url.searchParams.set(k,String(v));
  url.searchParams.set("token", token);

  let lastError;
  for (let attempt=0; attempt<4; attempt++) {
    try {
      const response = await fetch(url,{
        headers:{Accept:"application/json"},
        cache:"no-store",
        signal:AbortSignal.timeout(22000)
      });
      if (response.status === 429) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter*1000,12000)
          : Math.min(1800*(attempt+1),9000);
        lastError = new Error("MAJID_RATE_LIMIT");
        if (attempt < 3) { await sleep(wait); continue; }
        throw lastError;
      }
      if (!response.ok) throw new Error(response.status === 401 ? "MAJID_TOKEN_INVALID" : "Majid API HTTP "+response.status);
      return await response.json();
    } catch (error) {
      lastError = error;
      if (error?.name === "TimeoutError" && attempt < 2) { await sleep(900*(attempt+1)); continue; }
      throw error;
    }
  }
  throw lastError || new Error("MAJID_API_FAILED");
}
function brandObjects(data) {
  const nameKeys=["brand","brand_name","brandName","brand_title","brandTitle","name","title","label","manufacturer","fa_name","en_name"];
  const idKeys=["id","brand_id","brandId","brandID","value","code"];
  const candidates=collectObjects(data,o=>{
    const name=first(o,nameKeys),id=first(o,idKeys);
    return name!==undefined && id!==undefined && !first(o,["model","model_name","product_name","mobile_name"]);
  });
  if(candidates.length)return candidates;
  // Some Majid responses wrap the list under a named property or use a key/value map.
  const out=[],seen=new Set();
  const walk=value=>{
    if(!value||typeof value!=="object")return;
    if(Array.isArray(value)){
      for(const entry of value){
        if(typeof entry==="string"&&entry.trim()){
          const name=entry.trim(),key=name.toLowerCase();
          if(!seen.has(key)){seen.add(key);out.push({id:name,name});}
        }else if(entry&&typeof entry==="object"){
          const name=first(entry,nameKeys),id=first(entry,idKeys);
          if(name!==undefined){
            const key=String(id??name).toLowerCase();
            if(!seen.has(key)){seen.add(key);out.push({...entry,id:id??name,name});}
          }
          walk(entry);
        }
      }
      return;
    }
    for(const [key,val] of Object.entries(value)){
      if(val&&typeof val==="object")walk(val);
      else if(typeof val==="string"&&/(brand|برند)/i.test(key)){
        const name=val.trim(),id=first(value,idKeys)??name;
        if(name){const k=String(id).toLowerCase();if(!seen.has(k)){seen.add(k);out.push({id,name});}}
      }
    }
  };
  walk(data);
  return out;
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
    const explicitVariant=first(o,["variant","configuration","version"]);
    const ram=first(o,["ram","ram_size","ramSize","memory_ram"]);
    const storage=first(o,["storage","capacity","rom","internal_storage","memory","storage_size"]);
    const variant=String(explicitVariant || [ram?String(ram).toUpperCase().includes("RAM")?String(ram):String(ram)+" RAM":"",storage?String(storage):""].filter(Boolean).join(" / ") || first(o,["memory","storage","ram","capacity"]) || "");
    const imageUrl=first(o,["image","image_url","imageUrl","photo","photo_url","thumbnail","picture"]);
    const id=[brand,model,variant].join("-").toLowerCase().replace(/[^a-z0-9آ-ی]+/g,"-");
    return {id,brand,model,variant,priceToman:price,imageUrl:imageUrl?String(imageUrl):null,specifications:specs,raw:o};
  }).filter(x=>x.priceToman);
}
function getArraySize(payload) {
  const arrays=findArrays(payload);
  if (!arrays.length) return 0;
  arrays.sort((a,b)=>b.length-a.length);
  return arrays[0].length;
}

export async function GET(request) {
  const {searchParams}=new URL(request.url);
  const model=(searchParams.get("model")||"").trim();
  const mode=searchParams.get("mode")||"search";
  try {
    if (mode==="brands") {
      const data=await requestApi({action:"brands"});
      const brands=brandObjects(data);
      const unique=[...new Map(brands.map(b=>{
        const id=first(b,["id","brand_id","brandId","brandID","value","code"]);
        const name=String(first(b,["brand","brand_name","brandName","brand_title","brandTitle","name","title","label","manufacturer","fa_name","en_name"])||"نامشخص");
        return [String(id),{id:String(id),name}];
      })).values()];
      if(!unique.length)return Response.json({ok:false,error:"فهرست برندهای مجید API قابل تشخیص نیست."},{status:502});
      return Response.json({ok:true,brands:unique},{headers:{"Cache-Control":"no-store"}});
    }
    if (mode==="brand") {
      const brandId=(searchParams.get("brand")||"").trim();
      const page=Math.max(1,Math.min(20,Number(searchParams.get("page")||1)));
      const brandName=(searchParams.get("brandName")||"").trim()||"نامشخص";
      if(!brandId)return Response.json({ok:false,error:"شناسه برند وارد نشده است."},{status:400});
      const data=await requestApi({action:"brand",brand:brandId,page});
      const items=phoneObjects(data,brandName);
      return Response.json({ok:true,brand:brandName,page,items,pageInfo:pageInfo(data),count:getArraySize(data)},{headers:{"Cache-Control":"no-store"}});
    }
    if (mode==="latest") {
      const brandsData=await requestApi({action:"brands"});
      const brands=brandObjects(brandsData);
      if (!brands.length) return Response.json({ok:false,error:"پاسخ فهرست برندهای مجید API دریافت شد، اما نام و شناسه برندها استخراج نشد.",debugKeys:Object.keys(brandsData||{}),sampleType:Array.isArray(brandsData)?"array":typeof brandsData, sampleKeys:brandsData&&typeof brandsData==="object"&&!Array.isArray(brandsData)?Object.keys(brandsData).slice(0,12):[]},{status:502});

      const uniqueBrands=[...new Map(brands.map(b=>{
        const id=first(b,["id","brand_id","brandId","brandID","value","code"]);
        const name=String(first(b,["brand","brand_name","brandName","brand_title","brandTitle","name","title","label","manufacturer","fa_name","en_name"])||"نامشخص");
        return [String(id),{id,name}];
      })).values()];

      const itemsById=new Map();
      const failedBrands=[];
      // Majid API is rate-limited: process one brand at a time instead of firing 30 requests in parallel.
      for (const b of uniqueBrands) {
        try {
          for (let page=1; page<=10; page++) {
            const data=await requestApi({action:"brand",brand:b.id,page});
            for (const item of phoneObjects(data,b.name)) itemsById.set(item.id,item);
            const info=pageInfo(data);
            const count=getArraySize(data);
            if (info?.done || (info===null && count>0 && count<10) || count===0) break;
            if (page===10) failedBrands.push({brand:b.name,reason:"PAGE_LIMIT"});
            await sleep(1100);
          }
        } catch(error) {
          failedBrands.push({brand:b.name,reason:error?.message==="MAJID_RATE_LIMIT"?"RATE_LIMIT":error?.message||"REQUEST_FAILED"});
          // Give the upstream service a breather after throttling before moving on.
          if (error?.message==="MAJID_RATE_LIMIT") await sleep(5000);
        }
        await sleep(900);
      }
      return Response.json({
        ok:true,source:"Majid API",fetchedAt:new Date().toISOString(),
        brands:uniqueBrands.length,items:[...itemsById.values()],
        failedBrands:failedBrands.length,failedBrandDetails:failedBrands
      },{headers:{"Cache-Control":"no-store"}});
    }
    if (!model || model.length<2 || model.length>80) return Response.json({ok:false,error:"نام مدل را وارد کنید."},{status:400});
    const data=await requestApi({action:"search",model,page:1});
    return Response.json({ok:true,source:"Majid API",fetchedAt:new Date().toISOString(),data},{headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    console.error("Majid API catalog error:",error?.message);
    const message = error?.message === "MAJID_TOKEN_MISSING"
      ? "توکن مجید API در تنظیمات سرور ثبت نشده است."
      : error?.message === "MAJID_TOKEN_INVALID"
        ? "توکن مجید API نامعتبر یا غیرفعال است."
        : error?.message === "MAJID_RATE_LIMIT"
          ? "مجید API موقتاً محدودیت درخواست اعمال کرده است؛ چند دقیقه دیگر دوباره تلاش کنید."
          : error?.name === "TimeoutError"
            ? "پاسخ مجید API بیش از حد طول کشید."
            : "دریافت اطلاعات از مجید API ناموفق بود.";
    return Response.json({ok:false,error:message},{status:error?.message==="MAJID_TOKEN_MISSING"?503:502,headers:{"Cache-Control":"no-store"}});
  }
}
