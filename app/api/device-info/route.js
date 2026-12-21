export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cleanText = value => String(value || "").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
async function wikipediaFallback(name) {
  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.searchParams.set("action","query");
  url.searchParams.set("generator","search");
  url.searchParams.set("gsrsearch",name+" smartphone");
  url.searchParams.set("gsrnamespace","0");
  url.searchParams.set("gsrlimit","6");
  url.searchParams.set("prop","pageimages|extracts");
  url.searchParams.set("piprop","thumbnail");
  url.searchParams.set("pithumbsize","700");
  url.searchParams.set("exintro","1");
  url.searchParams.set("explaintext","1");
  url.searchParams.set("format","json");
  const response=await fetch(url,{headers:{"User-Agent":"QasrTV/1.0 (device catalog)","Accept":"application/json"},next:{revalidate:86400},signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error("پایگاه اطلاعات عمومی پاسخ نداد.");
  const data=await response.json();
  const pages=Object.values(data?.query?.pages||{}).sort((a,b)=>Number(Boolean(b.thumbnail?.source))-Number(Boolean(a.thumbnail?.source)));
  return pages.slice(0,5).map(p=>({
    id:String(p.pageid),name:p.title,image:p.thumbnail?.source||null,
    specifications:p.extract?{"معرفی":cleanText(p.extract).slice(0,900)}:{},
    source:"Wikipedia"
  }));
}
export async function GET(request) {
  const {searchParams}=new URL(request.url);
  const name=(searchParams.get("name")||"").trim();
  if(name.length<2||name.length>100)return Response.json({ok:false,error:"نام مدل معتبر نیست."},{status:400});
  const key=process.env.MOBILEAPI_KEY;
  if(!key){
    try{
      const devices=await wikipediaFallback(name);
      return Response.json({ok:true,source:"Wikipedia",notice:"برای مشخصات تخصصی‌تر، MOBILEAPI_KEY را در Vercel تنظیم کنید.",devices},{headers:{"Cache-Control":"s-maxage=86400, stale-while-revalidate=604800"}});
    }catch(error){
      return Response.json({ok:false,error:"دریافت تصویر و اطلاعات عمومی ناموفق بود. "+(error?.message||"")},{status:502});
    }
  }
  try{
    const response=await fetch("https://api.mobileapi.dev/devices/search/?name="+encodeURIComponent(name),{
      headers:{Authorization:"Token "+key,Accept:"application/json"},
      cache:"no-store",signal:AbortSignal.timeout(15000)
    });
    const payload=await response.json().catch(()=>null);
    if(!response.ok)throw new Error(payload?.detail||"پایگاه اطلاعات دستگاه‌ها پاسخ نامعتبر داد.");
    const candidates=Array.isArray(payload)?payload:Array.isArray(payload?.results)?payload.results:Array.isArray(payload?.data)?payload.data:payload?.device?[payload.device]:payload&&typeof payload==="object"?[payload]:[];
    const devices=candidates.slice(0,8).map(d=>{
      const b64=d.main_image_b64||d.image_b64||d.thumbnail_b64;
      const image=b64?(String(b64).startsWith("data:")?b64:"data:image/jpeg;base64,"+b64):d.main_image||d.image_url||d.image||null;
      const specifications={};
      const ignored=new Set(["id","device_id","name","full_name","model","brand","brand_name","manufacturer_name","device_type","main_image_b64","image_b64","thumbnail_b64","image_url","main_image","image","raw"]);
      const add=(prefix,obj)=>{
        if(!obj||typeof obj!=="object")return;
        for(const [key,value] of Object.entries(obj)){
          if(value===null||value===undefined||value==="")continue;
          if(typeof value==="object"&&!Array.isArray(value)){add(prefix?prefix+" / "+key:key,value);continue;}
          if(ignored.has(key))continue;
          const label=prefix?prefix+" / "+key:key.replace(/_/g," ");
          specifications[label]=Array.isArray(value)?value.join(", "):String(value);
        }
      };
      add("",d);
      const brand=typeof d.brand==="object"?d.brand?.name:d.brand;
      return {id:d.id,name:d.name||d.full_name||d.model||name,brand:brand||d.brand_name||"",image,specifications,raw:d,source:"MobileAPI"};
    });
    return Response.json({ok:true,source:"MobileAPI",devices},{headers:{"Cache-Control":"s-maxage=86400, stale-while-revalidate=604800"}});
  }catch(error){
    return Response.json({ok:false,error:error?.message||"دریافت مشخصات ناموفق بود."},{status:502});
  }
}
