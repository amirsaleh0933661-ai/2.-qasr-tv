export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOBILE_BASE = "https://api.mobileapi.dev";
const MAJID_BASE = "https://api.majidapi.ir/price/mobile";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const first = (o, keys) => {
  for (const k of keys) if (o?.[k] !== undefined && o?.[k] !== null && o?.[k] !== "") return o[k];
  return undefined;
};
const english = v => String(v ?? "").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
const number = v => { const n=Number(english(v).replace(/[^0-9.]/g,"")); return Number.isFinite(n)&&n>0?n:null; };
function rowsOf(payload, predicate) {
  const out=[], seen=new Set();
  const walk=v=>{
    if(!v||typeof v!=="object")return;
    if(Array.isArray(v)){for(const x of v)walk(x);return;}
    if(predicate(v)){
      const key=String(v.id??v.name??v.model??JSON.stringify(v).slice(0,100));
      if(!seen.has(key)){seen.add(key);out.push(v);}
    }
    for(const x of Object.values(v))if(x&&typeof x==="object")walk(x);
  };
  walk(payload); return out;
}
function listFrom(payload) {
  if(Array.isArray(payload))return payload;
  for(const key of ["results","manufacturers","devices","data","items"]) if(Array.isArray(payload?.[key]))return payload[key];
  return rowsOf(payload,o=>o&&typeof o==="object"&&(o.id!==undefined)&&(o.name||o.manufacturer_name));
}
function imageOf(d) {
  const b64=first(d,["main_image_b64","image_b64","thumbnail_b64"]);
  if(b64)return String(b64).startsWith("data:")?b64:"data:image/jpeg;base64,"+b64;
  return first(d,["image_url","main_image","image","photo_url","thumbnail"])||null;
}
function specOf(d) {
  const specs={
    "نمایشگر":first(d,["display","screen","screen_size","screen_resolution"]),
    "پردازنده":first(d,["hardware","chipset","processor"]),
    "رم":first(d,["ram","ram_size"]),
    "حافظه":first(d,["storage","internal_storage","memory"]),
    "دوربین":first(d,["camera","main_camera"]),
    "دوربین سلفی":first(d,["selfie_camera"]),
    "باتری":first(d,["battery_capacity","battery"]),
    "سیستم عامل":first(d,["os","platform"]),
    "شبکه":first(d,["technology","network"]),
    "وزن":first(d,["weight"]),
    "رنگ‌ها":first(d,["colors"]),
    "تاریخ عرضه":first(d,["release_date"])
  };
  for(const [k,v] of Object.entries(d||{})){
    if(v!==null&&v!==undefined&&typeof v!=="object"&&!["id","name","full_name","manufacturer_name","device_type","main_image_b64","image_b64"].includes(k)&&!Object.values(specs).includes(v))specs[k]=v;
  }
  return Object.fromEntries(Object.entries(specs).filter(([,v])=>v!==undefined&&v!==null&&v!==""));
}
function normalizeDevice(d, brandName) {
  const model=String(first(d,["name","full_name","model","title","device_name"])||"").trim();
  if(!model)return null;
  const brand=String(d.manufacturer_name||d.brand?.name||d.brand||brandName||"نامشخص");
  const ram=first(d,["ram","ram_size"]);
  const storage=first(d,["storage","internal_storage","memory"]);
  const variant=[ram?String(ram).toUpperCase().includes("RAM")?String(ram):String(ram)+" RAM":"",storage?String(storage):""].filter(Boolean).join(" / ");
  const id=String(d.id??[brand,model,variant].join("-").toLowerCase().replace(/[^a-z0-9آ-ی]+/g,"-"));
  return {id,brand,model,variant,priceToman:null,imageUrl:imageOf(d),specifications:specOf(d),deviceId:d.id??null,source:"MobileAPI",raw:d};
}
async function mobileRequest(path, params={}) {
  const key=process.env.MOBILEAPI_KEY;
  if(!key)throw new Error("MOBILEAPI_KEY_MISSING");
  const url=new URL(path,MOBILE_BASE);
  for(const [k,v] of Object.entries(params))if(v!==undefined&&v!==null&&v!=="")url.searchParams.set(k,String(v));
  const response=await fetch(url,{headers:{Authorization:"Token "+key,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(25000)});
  const payload=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(payload?.detail||payload?.error||"MobileAPI HTTP "+response.status);
  return payload;
}
async function majidSearch(model) {
  const token=process.env.MAJID_API_TOKEN;
  if(!token)throw new Error("MAJID_TOKEN_MISSING");
  const url=new URL(MAJID_BASE);url.searchParams.set("action","search");url.searchParams.set("model",model);url.searchParams.set("page","1");url.searchParams.set("token",token);
  const response=await fetch(url,{headers:{Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(18000)});
  if(!response.ok)throw new Error("Majid API HTTP "+response.status);
  return response.json();
}
function errorResponse(error) {
  const missing=error?.message==="MOBILEAPI_KEY_MISSING";
  const message=missing?"کلید MOBILEAPI_KEY در تنظیمات Vercel ثبت نشده است.":error?.message==="MAJID_TOKEN_MISSING"?"توکن MAJID_API_TOKEN ثبت نشده است.":error?.message||"دریافت اطلاعات ناموفق بود.";
  return Response.json({ok:false,error:message},{status:missing?503:502,headers:{"Cache-Control":"no-store"}});
}
export async function GET(request) {
  const {searchParams}=new URL(request.url);
  const mode=searchParams.get("mode")||"search";
  try {
    if(mode==="brands"){
      const page=Math.max(1,Math.min(1000,Number(searchParams.get("page")||1)));
      const payload=await mobileRequest("/manufacturers/",{page,limit:50});
      const brands=listFrom(payload).map(x=>({id:String(x.id??x.name??x.manufacturer_name),name:String(x.name??x.manufacturer_name??x.title??"").trim()})).filter(x=>x.name);
      if(!brands.length)throw new Error("فهرست سازندگان در پاسخ MobileAPI پیدا نشد.");
      return Response.json({ok:true,source:"MobileAPI",page,brands,total:payload?.count??payload?.total??null,totalPages:payload?.total_pages??payload?.totalPages??null,hasMore:payload?.has_next??payload?.hasNext??Boolean(payload?.next),next:payload?.next??null},{headers:{"Cache-Control":"no-store"}});
    }
    if(mode==="brand"){
      const brandName=(searchParams.get("brandName")||searchParams.get("brand")||"").trim();
      const page=Math.max(1,Math.min(1000,Number(searchParams.get("page")||1)));
      if(!brandName)return Response.json({ok:false,error:"نام سازنده وارد نشده است."},{status:400});
      const payload=await mobileRequest("/devices/by-manufacturer/",{manufacturer:brandName,page,limit:50});
      const devices=listFrom(payload).map(x=>normalizeDevice(x,brandName)).filter(Boolean);
      return Response.json({ok:true,source:"MobileAPI",brand:brandName,page,items:devices,count:devices.length,total:payload?.count??payload?.total??null,totalPages:payload?.total_pages??payload?.totalPages??null,hasMore:payload?.has_next??payload?.hasNext??Boolean(payload?.next),next:payload?.next??null},{headers:{"Cache-Control":"no-store"}});
    }
    if(mode==="latest"||mode==="year"){
      const page=Math.max(1,Math.min(1000,Number(searchParams.get("page")||1)));
      const year=Math.max(2020,Math.min(2030,Number(searchParams.get("year")||new Date().getFullYear())));
      const payload=await mobileRequest("/devices/by-year/",{year,page,limit:50});
      const items=listFrom(payload).map(x=>normalizeDevice(x)).filter(Boolean).map(x=>({...x,releaseDate:x.raw?.release_date||x.raw?.releaseDate||String(year)}));
      return Response.json({ok:true,source:"MobileAPI",year,page,items,total:payload?.count??payload?.total??null,totalPages:payload?.total_pages??payload?.totalPages??null,hasMore:payload?.has_next??payload?.hasNext??Boolean(payload?.next),next:payload?.next??null},{headers:{"Cache-Control":"no-store"}});
    }
    const model=(searchParams.get("model")||"").trim();
    if(model.length<2||model.length>100)return Response.json({ok:false,error:"نام مدل را وارد کنید."},{status:400});
    if(searchParams.get("price")==="true"){
      const data=await majidSearch(model);
      return Response.json({ok:true,source:"Majid API",data},{headers:{"Cache-Control":"no-store"}});
    }
    const payload=await mobileRequest("/devices/search/",{name:model});
    const devices=listFrom(payload).map(x=>normalizeDevice(x)).filter(Boolean);
    return Response.json({ok:true,source:"MobileAPI",data:devices},{headers:{"Cache-Control":"no-store"}});
  }catch(error){console.error("Qasr catalog error:",error?.message);return errorResponse(error);}
}
