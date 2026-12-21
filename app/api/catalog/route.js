const BASE = "https://api.majidapi.ir/price/mobile";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const model = (searchParams.get("model") || "").trim();
  if (!model || model.length < 2 || model.length > 80) {
    return Response.json({ ok: false, error: "نام مدل را وارد کنید." }, { status: 400 });
  }

  try {
    const url = new URL(BASE);
    url.searchParams.set("action", "search");
    url.searchParams.set("model", model);
    url.searchParams.set("page", "1");

    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      return Response.json(
        { ok: false, error: `منبع قیمت پاسخ مناسب نداد (HTTP ${response.status}).` },
        { status: 502 }
      );
    }
    const data = await response.json();
    return Response.json({
      ok: true,
      source: "Majid API",
      sourceUrl: url.toString(),
      fetchedAt: new Date().toISOString(),
      data,
    });
  } catch (error) {
    return Response.json({
      ok: false,
      error: error?.name === "TimeoutError"
        ? "زمان پاسخ منبع رایگان تمام شد."
        : "اتصال به منبع قیمت فعلاً برقرار نشد.",
    }, { status: 502 });
  }
}
