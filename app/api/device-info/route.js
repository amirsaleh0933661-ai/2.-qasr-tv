export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOROB="https://api.torob.com/v4";
const clean=v=>String(v??"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
const listOf=p=>Array.isArray(p)?p:Array.isArray(p?.results)?p.results:Array.isArray(p?.data)?p.data:[];
async function torob(path,params={}) {
 const url=new URL(path,TOROB+"/");
 for(const [k,v] of Object.entries(params))if(v!==undefined&&v!==null&&v!=="")url.searchParams.set(k,String(v));
 const r=await fetch(url,{headers:{Accept:"application/json","User-Agent":"Mozilla/5.0 (compatible; QasrMobileCatalog/1.0)"},cache:"no-store",signal:AbortSignal.timeout(18000)});
 const p=await r.json().catch(()=>null);
 if(!r.ok)throw new Error(p?.detail||p?.message||"Torob HTTP "+r.status);
 return p;
}
function imageOf(d) {
 const arr=d?.media_urls||d?.images||d?.image_urls;
 if(Array.isArray(arr)){const u=arr.find(x=>typeof x==="string"&&/^https?:\/\//i.test(x));if(u)return u;}
 return d?.image_url||d?.image||d?.thumbnail||d?.thumbnail_url||null;
}
function specsOf(d) {
 const out={},s=d?.structural_specs||d?.key_specs||d?.specifications||d?.specs||{};
 if(Array.isArray(s))for(const x of s){const k=x.title||x.name||x.key,v=x.value||x.value_text;if(k&&v)out[clean(k)]=clean(v);}
 else if(s&&typeof s==="object")for(const [k,v] of Object.entries(s))if(v!==null&&v!==""&&typeof v!=="object")out[clean(k.replace(/_/g," "))]=clean(v);
 return out;
}
export async function GET(request) {
 const {searchParams}=new URL(request.url),name=(searchParams.get("name")||"").trim();
 if(name.length<2||name.length>100)return Response.json({ok:false,error:"نام مدل معتبر نیست."},{status:400});
 try {
  const results=await torob("/base-product/search/",{q:name,page:0,size:8,sort:"popularity",source:"torob_search"});
  const candidates=listOf(results).filter(x=>!x.is_adv).slice(0,6);
  const devices=await Promise.all(candidates.map(async item=>{
   const prk=item.random_key||item.prk;
   let detail={};
   if(prk)try{detail=await torob("/base-product/details/",{prk});}catch{}
   const merged={...item,...detail};
   const rawSpecs=specsOf(merged);
   const sellerPrice=Number(merged.price||merged.min_price)||null;
   return {id:String(prk||item.id||item.name1),name:clean(item.name1||item.name2||name),brand:clean(item.brand||item.brand_name||""),image:imageOf(merged),specifications:rawSpecs,priceToman:sellerPrice,price:sellerPrice,productUrl:prk?"https://torob.com/p/"+prk+"/":null,source:"Torob",raw:merged};
  }));
  return Response.json({ok:true,source:"Torob",devices},{headers:{"Cache-Control":"no-store"}});
 } catch(error) {
  console.error("Qasr Torob device info:",error?.message);
  return Response.json({ok:false,error:"دریافت عکس و مشخصات از ترب ناموفق بود: "+(error?.message||"")},{status:502,headers:{"Cache-Control":"no-store"}});
 }
}
