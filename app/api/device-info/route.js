export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOROB="https://api.torob.com/v4";
const clean=v=>String(v??"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
const listOf=p=>Array.isArray(p)?p:Array.isArray(p?.results)?p.results:Array.isArray(p?.data)?p.data:[];
async function torob(path,params={}) {
 const url=new URL(TOROB+path);
 for(const [k,v] of Object.entries(params))if(v!==undefined&&v!==null&&v!=="")url.searchParams.set(k,String(v));
 const r=await fetch(url,{headers:{Accept:"application/json","User-Agent":"Mozilla/5.0 (compatible; QasrMobileCatalog/1.0)"},cache:"no-store",signal:AbortSignal.timeout(18000)});
 const p=await r.json().catch(()=>null);
 if(!r.ok)throw new Error(p?.detail||p?.message||"Torob HTTP "+r.status);
 return p;
}
function urlFrom(x) {
 if(typeof x==="string"&&/^https?:\/\//i.test(x))return x;
 if(x&&typeof x==="object")return x.url||x.image_url||x.src||x.original||x.full||x.large||null;
 return null;
}
function imagesOf(d) {
 const raw=[...(Array.isArray(d?.media_urls)?d.media_urls:[]),...(Array.isArray(d?.images)?d.images:[]),...(Array.isArray(d?.image_urls)?d.image_urls:[])];
 const urls=raw.map(urlFrom).filter(x=>typeof x==="string"&&/^https?:\/\//i.test(x));
 const main=urlFrom(d?.image_url)||urlFrom(d?.image)||urlFrom(d?.thumbnail);
 return [...new Set([main,...urls].filter(Boolean))].slice(0,8);
}
function specsOf(d) {
 const out={},s=d?.structural_specs||d?.key_specs||d?.specifications||d?.specs||{};
 const add=(obj,prefix="")=>{
  if(Array.isArray(obj)){for(const x of obj){const k=x.title||x.name||x.key,v=x.value||x.value_text;if(k&&v)out[prefix+clean(k)]=clean(v);}return;}
  if(obj&&typeof obj==="object")for(const [k,v] of Object.entries(obj)){if(v===null||v==="")continue;if(typeof v==="object")add(v,prefix+clean(k.replace(/_/g," "))+" / ");else out[prefix+clean(k.replace(/_/g," "))]=clean(v);}
 };
 add(s);return out;
}
function variantGroups(detail) {
 const groups=Array.isArray(detail?.variants)?detail.variants:[];
 return groups.map(g=>({
  title:clean(g.title||g.name||"تنوع محصول"),
  items:listOf(g.items||g.values||[]).map(v=>{
   const title=clean(v.name1||v.name2||v.title||v.variant||v.subtitle||"");
   const price=Number(String(v.price??v.min_price??"").replace(/[^0-9]/g,""))||null;
   const prk=v.random_key||v.prk||null;
   return {id:String(prk||title),title,priceToman:price,price,productUrl:prk?"https://torob.com/p/"+prk+"/":null,images:imagesOf(v),available:v.stock_status!=="ناموجود"};
  }).filter(v=>v.title||v.priceToman)
 })).filter(g=>g.items.length);
}
export async function GET(request) {
 const {searchParams}=new URL(request.url),name=(searchParams.get("name")||"").trim();
 if(name.length<2||name.length>100)return Response.json({ok:false,error:"نام مدل معتبر نیست."},{status:400});
 try {
  const results=await torob("/base-product/search/",{q:name,page:0,size:8,sort:"popularity",source:"torob_search"});
  const candidates=listOf(results).filter(x=>!x.is_adv&&x.random_key).slice(0,5);
  const devices=await Promise.all(candidates.map(async item=>{
   let detail={};
   try{detail=await torob("/base-product/details/",{prk:item.random_key});}catch{}
   const merged={...item,...detail};
   const price=Number(merged.price||merged.min_price)||null;
   const images=imagesOf(merged);
   const variants=variantGroups(merged);
   return {
    id:String(item.random_key),name:clean(merged.name1||merged.name2||name),
    brand:clean(merged.brand||merged.brand_name||""),
    image:images[0]||null,images,specifications:specsOf(merged),
    priceToman:price,price,variants,minPrice:Number(merged.min_price)||price,maxPrice:Number(merged.max_price)||price,
    sellerCount:clean(merged.shop_text||""),productUrl:"https://torob.com/p/"+item.random_key+"/",
    source:"Torob",raw:{name2:merged.name2||"",availability:merged.availability??null,stock_status:merged.stock_status||""}
   };
  }));
  return Response.json({ok:true,source:"Torob",devices},{headers:{"Cache-Control":"no-store"}});
 } catch(error) {
  console.error("Qasr Torob device info:",error?.message);
  return Response.json({ok:false,error:"دریافت اطلاعات ترب ناموفق بود: "+(error?.message||"")},{status:502,headers:{"Cache-Control":"no-store"}});
 }
}
