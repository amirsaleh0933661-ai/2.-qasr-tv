export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOROB = "https://api.torob.com/v4";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const first = (o, keys) => {
  for (const k of keys) if (o?.[k] !== undefined && o?.[k] !== null && o?.[k] !== "") return o[k];
  return undefined;
};
const digits = v => String(v ?? "").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
const priceOf = v => { const n=Number(digits(v).replace(/[^0-9.]/g,"")); return Number.isFinite(n)&&n>0?n:null; };
const listOf = p => Array.isArray(p) ? p : Array.isArray(p?.results) ? p.results : Array.isArray(p?.data) ? p.data : [];
const imageOf = d => {
  const urls=first(d,["media_urls","images","image_urls"]);
  if(Array.isArray(urls)) return urls.find(x=>typeof x==="string"&&/^https?:\/\//i.test(x))||null;
  return first(d,["image_url","image","thumbnail","thumbnail_url","main_image"])||null;
};
const specsOf = d => {
  const out={};
  const source=d?.structural_specs||d?.key_specs||d?.specifications||d?.specs||{};
  if(Array.isArray(source)) for(const x of source){const k=x.title||x.name||x.key,v=x.value||x.value_text;if(k&&v)out[String(k)]=String(v);}
  else if(source&&typeof source==="object") for(const [k,v] of Object.entries(source)) if(v!==null&&v!==""&&typeof v!=="object")out[k.replace(/_/g," ")]=String(v);
  for(const [k,v] of Object.entries(d||{})) if(/ram|storage|memory|camera|battery|display|screen|chipset|processor|weight|os|network/i.test(k)&&v!==null&&v!==""&&typeof v!=="object")out[k.replace(/_/g," ")]=String(v);
  return out;
};
function normalize(d, brandHint="") {
  const raw=String(first(d,["name1","name2","name","title","model"])||"").trim();
  if(!raw)return null;
  const title=raw.toLowerCase();
  const known=["Samsung","Apple","Xiaomi","Redmi","POCO","Honor","Huawei","Motorola","Nothing","Google","OnePlus","Realme","Oppo","Vivo","Nokia","Sony"];
  const brand=String(first(d,["brand","brand_name","manufacturer"])||known.find(b=>title.includes(b.toLowerCase()))||brandHint||"نامشخص");
  if(/macbook|ipad|tablet|watch|buds|airpods|headphone|earphone|charger|شارژر|هدفون|هندزفری|پاوربانک|power ?bank|قاب|گلس|کابل|اسپیکر|لپ.?تاپ|لوازم جانبی|tab a\d/i.test(title))return null;
  let model=raw;
  const patterns=[
    [/\b(?:samsung\s*)?(?:galaxy\s*)?((?:a|s|m|f)\d{1,3}(?:\s?(?:5g|fe|ultra|plus))?|z\s?(?:fold|flip)\s?\d*)\b/i,"Samsung"],
    [/\b(iphone\s*\d{1,2}(?:\s*(?:pro\s*max|pro|max|plus|mini))?)\b/i,"Apple"],
    [/\b((?:redmi\s*(?:note\s*)?\d{1,2}(?:\s*(?:pro|plus|5g))?)|(?:poco\s*[a-z]?\d{1,2}(?:\s*(?:pro|plus|x))?)|(?:xiaomi\s*\d{1,2}(?:\s*(?:t|pro|ultra))?))\b/i,"Xiaomi"],
    [/\b(nokia\s*\d{2,4})\b/i,"Nokia"]
  ];
  for(const [re,group] of patterns){const m=raw.match(re);if(m&&((group==="Samsung"&&/samsung/i.test(brand))||(group==="Apple"&&/apple/i.test(brand))||(group==="Xiaomi"&&/xiaomi|redmi|poco/i.test(brand))||(group==="Nokia"&&/nokia/i.test(brand)))){model=m[1].replace(/\s+/g," ").trim();break;}}
  const variant=String(first(d,["variant","memory","storage","specification"])||raw.match(/\b(64|128|256|512|1024)\s*\/\s*(3|4|6|8|12|16)\b/i)?.[0]||"");
  const price=priceOf(d.price??d.min_price);
  return {id:String(d.random_key||d.prk||d.id||model),brand,model,variant,priceToman:price,marketPriceToman:price,imageUrl:imageOf(d),specifications:specsOf(d),productUrl:d.random_key||d.prk?"https://torob.com/p/"+(d.random_key||d.prk)+"/":null,torobId:d.random_key||d.prk||null,source:"Torob",releaseDate:d.release_date||d.releaseDate||"",rawTitle:raw};
}
async function torob(path, params={}) {
  const url=new URL(TOROB+path);
  for(const [k,v] of Object.entries(params)) if(v!==undefined&&v!==null&&v!=="")url.searchParams.set(k,String(v));
  const res=await fetch(url,{headers:{Accept:"application/json","User-Agent":"Mozilla/5.0 (compatible; QasrMobileCatalog/1.0)"},cache:"no-store",signal:AbortSignal.timeout(18000)});
  const payload=await res.json().catch(()=>null);
  if(!res.ok)throw new Error(payload?.detail||payload?.message||"Torob HTTP "+res.status);
  return payload;
}
async function search(q,page=0,size=24,sort="popularity") {
  const payload=await torob("/base-product/search/",{q,page,size,sort,source:"torob_search"});
  return {payload,items:listOf(payload).filter(x=>!x.is_adv).map(x=>normalize(x)).filter(Boolean)};
}
export async function GET(request) {
  const {searchParams}=new URL(request.url);
  const mode=searchParams.get("mode")||"search";
  try {
    if(mode==="brands") {
      return Response.json({ok:true,source:"Torob",brands:["Apple","Samsung","Xiaomi","Redmi","POCO","Honor","Huawei","Motorola","Nothing","Google","OnePlus"].map(name=>({id:name,name}))},{headers:{"Cache-Control":"no-store"}});
    }
    const page=Math.max(0,Math.min(100,Number(searchParams.get("page")||0)));
    if(mode==="latest"||mode==="year") {
      const year=Math.max(2020,Math.min(2030,Number(searchParams.get("year")||new Date().getFullYear())));
      const q=searchParams.get("q")||"گوشی موبایل "+year;
      const {payload,items}=await search(q,page,48,"-date");
      return Response.json({ok:true,source:"Torob",year,page,items,total:payload?.count??null,totalPages:null,hasMore:listOf(payload).length>=48,next:null},{headers:{"Cache-Control":"no-store"}});
    }
    const model=(searchParams.get("model")||searchParams.get("q")||"").trim();
    if(model.length<2||model.length>100)return Response.json({ok:false,error:"نام مدل را وارد کنید."},{status:400});
    const {payload,items}=await search(model,page,24,searchParams.get("price")==="true"?"price":"popularity");
    return Response.json({ok:true,source:"Torob",data:items,total:payload?.count??null,correctedQuery:payload?.spellcheck?.corrected_query||null},{headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    console.error("Qasr Torob catalog error:",error?.message);
    return Response.json({ok:false,error:"دریافت اطلاعات از ترب ناموفق بود: "+(error?.message||"خطای نامشخص")},{status:502,headers:{"Cache-Control":"no-store"}});
  }
}
