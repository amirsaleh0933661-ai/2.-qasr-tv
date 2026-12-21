export async function GET() {
 try {
  const r = await fetch("https://nerkhara.com/api/v1/latest/usd.json",{next:{revalidate:600}});
  if(!r.ok) throw new Error("market source unavailable");
  const d = await r.json();
  return Response.json({price:Number(d.price)||null,updated:d.updated_utc||null,stale:!!d.stale});
 } catch { return Response.json({price:null,updated:null,stale:true},{status:200}); }
}