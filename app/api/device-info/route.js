export const runtime = "nodejs";
export async function GET(request) {
  const key = process.env.MOBILEAPI_KEY;
  if (!key) return Response.json({ ok:false, error:"MOBILEAPI_KEY_MISSING" }, { status:503 });
  const { searchParams } = new URL(request.url);
  const name = (searchParams.get("name") || "").trim();
  if (name.length < 2 || name.length > 100) return Response.json({ok:false,error:"نام مدل معتبر نیست."},{status:400});
  const response = await fetch("https://api.mobileapi.dev/devices/search/?name="+encodeURIComponent(name), {
    headers:{ Authorization:"Token "+key, Accept:"application/json" },
    cache:"force-cache", next:{revalidate:86400}
  });
  const payload = await response.json().catch(()=>null);
  if (!response.ok) return Response.json({ok:false,error:payload?.detail || "دریافت مشخصات از پایگاه دستگاه‌ها ناموفق بود."},{status:response.status});
  const candidates = Array.isArray(payload) ? payload : Array.isArray(payload?.results) ? payload.results : Array.isArray(payload?.data) ? payload.data : payload?.device ? [payload.device] : payload && typeof payload==="object" ? [payload] : [];
  const clean = candidates.slice(0,8).map(d=>{
    const image = d.main_image_b64 ? (String(d.main_image_b64).startsWith("data:")?d.main_image_b64:"data:image/jpeg;base64,"+d.main_image_b64) : d.main_image || d.image_url || d.image || null;
    const specs = {
      display:d.display || d.screen || d.screen_size || d.screen_resolution,
      chipset:d.hardware || d.chipset || d.processor,
      ram:d.ram || d.ram_size,
      storage:d.storage || d.internal_storage || d.memory,
      rearCamera:d.camera || d.main_camera,
      selfieCamera:d.selfie_camera,
      battery:d.battery_capacity || d.battery,
      network:d.technology || d.network,
      os:d.os || d.platform
    };
    return {id:d.id,name:d.name || d.model || name,brand:d.brand?.name || d.brand || "",image,specifications:Object.fromEntries(Object.entries(specs).filter(([,v])=>v!==null&&v!==undefined&&v!=="")),raw:d};
  });
  return Response.json({ok:true,devices:clean},{headers:{"Cache-Control":"s-maxage=86400, stale-while-revalidate=604800"}});
}
