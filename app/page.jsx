"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Activity, Smartphone, TrendingUp, TrendingDown, Wifi, Clock3, Search,
  Settings2, BarChart3, ArrowUpRight, ArrowDownRight, Globe2, Zap,
  Radio, Signal, Cpu, Camera, Battery, Monitor, ShieldCheck, ChevronUp,
  ChevronDown, RefreshCw
} from "lucide-react";
import Link from "next/link";
import { calculateDisplayPrice } from "../lib/pricing";
import "./qasr-light.css";

const toman = n => new Intl.NumberFormat("fa-IR").format(n) + " تومان";
const isPhoneEntry = x => {
  const brand=String(x?.brand||"").toLowerCase();
  const model=String(x?.model||"").toLowerCase();
  const full=brand+" "+model;
  if(/macbook|ipad|tablet|tab\s?\w*|watch|buds|airpods|headphone|earphone|charger|شارژر|هدفون|هندزفری|پاوربانک|power ?bank|case|قاب|گلس|محافظ|کابل|اسپیکر|speaker|لپ.?تاپ|لوازم جانبی/.test(full)) return false;
  if(/samsung/.test(brand)) return /^(galaxy\s*)?(a|s|m|f)\d{1,3}\b|^(galaxy\s*)?(z\s*(fold|flip))|^note\s?\d/i.test(model);
  if(/apple|iphone/.test(brand)) return /iphone\s*\d|^\d{1,2}\s*(pro|max|plus|mini)?\b/i.test(model);
  if(/xiaomi|redmi|poco/.test(brand)) return /^(redmi|poco|xiaomi|note\s?\d|\d{1,2}\s?(t|x|c|pro))/i.test(model);
  if(/nokia/.test(brand)) return /^(\d{2,4}|g\d{1,2}|c\d{1,2}|xr\d)/i.test(model);
  if(/honor|huawei|motorola|nothing|google|oneplus|realme|oppo|vivo|sony/.test(brand)) return !/watch|pad|book|buds|band/i.test(model);
  return /iphone|galaxy\s*[aszmf]|redmi|poco|nokia\s*\d|honor\s*[xmagic]|huawei\s*[pym]|moto\s*[gedge]|oneplus\s*\d/i.test(full);
};

const fmt = n => new Intl.NumberFormat("fa-IR").format(n);
const chartLine = "M0 174 C24 165 32 182 54 155 S89 150 106 162 S137 129 157 139 S190 111 210 125 S244 93 266 108 S299 78 322 91 S350 65 375 80 S409 51 432 67 S462 39 488 52 S520 28 548 42 S581 20 610 34 S646 12 672 24 S710 4 740 17";
const candles = [
  [18,116,24,28,12],[48,104,28,34,11],[78,112,22,18,14],[108,91,34,22,15],
  [138,99,26,18,12],[168,78,32,28,13],[198,86,24,18,10],[228,67,35,23,14],
  [258,73,25,18,11],[288,54,31,24,13],[318,62,24,19,10],[348,42,33,23,12],
  [378,49,26,18,11],[408,32,32,24,13],[438,39,23,17,10],[468,22,31,23,12],
  [498,29,25,18,11],[528,15,28,21,10],[558,20,24,17,9],[588,8,27,19,11]
];

function MarketChart() {
  return <div className="chartCanvas">
    <div className="chartLegend"><span><i className="legendLine"/> روند شاخص</span><span><i className="legendCandle"/> کندل‌استیک</span><span className="chartDemo">نمای شماتیک · تاریخچه بازار متصل نیست</span></div>
    <svg viewBox="0 0 760 220" role="img" aria-label="نمودار شماتیک روند بازار">
      <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#00e5ff" stopOpacity=".22"/><stop offset="100%" stopColor="#00e5ff" stopOpacity="0"/></linearGradient></defs>
      {[35,75,115,155,195].map(y=><line key={y} x1="0" x2="760" y1={y} y2={y} stroke="#1b3040" strokeDasharray="3 6"/>)}
      {[80,180,280,380,480,580,680].map(x=><line key={x} x1={x} x2={x} y1="0" y2="205" stroke="#142838" strokeDasharray="2 7"/>)}
      <path d={chartLine+" L740 205 L0 205 Z"} fill="url(#chartFill)"/>
      {candles.map(([x,y,h,w,wick],i)=><g key={i} opacity=".82"><line x1={x+10} x2={x+10} y1={y-wick} y2={y+h+wick} stroke={i%4===2?"#ff5b78":"#00dba0"} strokeWidth="1.5"/><rect x={x} y={y} width="20" height={h} rx="1" fill={i%4===2?"#ff5b78":"#00dba0"} opacity=".78"/></g>)}
      <path d={chartLine} fill="none" stroke="#00e5ff" strokeWidth="2.6" strokeLinecap="round"/>
      <circle cx="740" cy="17" r="4" fill="#00e5ff"/><circle cx="740" cy="17" r="9" fill="none" stroke="#00e5ff" opacity=".3"/>
    </svg>
    <div className="chartAxis"><span>شروع بازار</span><span>میانه روز</span><span>پایان بازار</span></div>
  </div>;
}

function DeviceGlyph({index=0}) {
  const icons=[Smartphone,Monitor,Cpu];
  const Icon=icons[index%icons.length];
  return <div className="deviceGlyph"><Icon size={22}/><span>Q</span></div>;
}

export default function Home(){
  const [items,setItems]=useState([]);
  const [usd,setUsd]=useState(null);
  const [updated,setUpdated]=useState("—");
  const [q,setQ]=useState("");
  const [tab,setTab]=useState("همه");
  const [clock,setClock]=useState("");
  const [refreshing,setRefreshing]=useState(false);
  const [dataStatus,setDataStatus]=useState("در انتظار داده");
  const [lastSync,setLastSync]=useState("—");
  const [selectedBrand,setSelectedBrand]=useState("");
  const [selectedModel,setSelectedModel]=useState(null);
  const [selectedDetails,setSelectedDetails]=useState(null);
  const [selectedPhoto,setSelectedPhoto]=useState("");
  const [detailLoading,setDetailLoading]=useState(false);
  const [detailError,setDetailError]=useState("");

  useEffect(()=>{
    let mounted=true;
    const updateClock=()=>mounted&&setClock(new Date().toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit",second:"2-digit"}));
    updateClock(); const clockTimer=setInterval(updateClock,1000);
    const loadMarket=async()=>{
      try{const r=await fetch("/api/market",{cache:"no-store"});const d=await r.json();if(mounted){if(d.price)setUsd(d.price);if(d.updated)setUpdated(new Date(d.updated).toLocaleTimeString("fa-IR"));}}catch{}
    };
    const loadState=async()=>{
      try{
        const r=await fetch("/api/state",{cache:"no-store"});const d=await r.json();
        if(!r.ok||!d.ok)throw new Error("state unavailable");
        const queue=Array.isArray(d.state?.queue)?d.state.queue:[];
        const rules=Array.isArray(d.state?.rules)?d.state.rules:[];
        const approved=queue;
        if(mounted){
          setItems(approved.map(x=>{const rule=rules.find(z=>z.brand===x.brand)||{};return {id:x.id||x.model,brand:x.brand||"نامشخص",model:x.model||"مدل نامشخص",memory:x.variant||"—",price:Number(x.marketPriceToman)>0?calculateDisplayPrice(x.marketPriceToman,rule):null,change:null,source:x.source||"Torob",specifications:x.specifications||{},image:x.image||x.imageUrl||x.image_url||x.photo||null};}));
          setDataStatus("اتصال پایگاه داده");
          setLastSync(new Date().toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"}));
        }
      }catch{
        try{
          const queue=JSON.parse(localStorage.getItem("qasr-tv-queue")||"[]");
          const rules=JSON.parse(localStorage.getItem("qasr-tv-rules")||"[]");
          const approved=queue;
          if(mounted){setItems(approved.map(x=>{const rule=rules.find(z=>z.brand===x.brand)||{};return {id:x.id||x.model,brand:x.brand||"نامشخص",model:x.model||"مدل نامشخص",memory:x.variant||"—",price:calculateDisplayPrice(x.marketPriceToman,rule),change:null,source:x.source||"Torob",specifications:x.specifications||{},image:x.image||x.imageUrl||x.image_url||x.photo||null};}));setDataStatus("حافظه محلی");}
        }catch{if(mounted)setDataStatus("عدم اتصال");}
      }
    };
    loadMarket();loadState();
    const poll=setInterval(()=>{loadMarket();loadState();},60000);
    return ()=>{mounted=false;clearInterval(clockTimer);clearInterval(poll);};
  },[]);

  useEffect(()=>{
    if(!selectedModel)return;
    let active=true;
    setSelectedDetails(null);setSelectedPhoto("");setDetailError("");setDetailLoading(true);
    fetch("/api/device-info?name="+encodeURIComponent(selectedModel.brand+" "+selectedModel.model),{cache:"no-store"})
      .then(async r=>{const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error==="MOBILEAPI_KEY_MISSING"?"اطلاعات و تصاویر دیجی‌کالا در دسترس نیست؛ بعداً دوباره تلاش کنید.":d.error||"اطلاعات فنی در دسترس نیست.");return d;})
      .then(d=>{if(!active)return;const exact=(d.devices||[]).find(x=>(x.name||"").toLowerCase().includes(selectedModel.model.toLowerCase()))||(d.devices||[])[0];if(exact){setSelectedDetails(exact);setSelectedPhoto(exact.images?.[0]||exact.image||"");}else setDetailError("مدل دقیق پیدا نشد؛ تصویر یا مشخصات اشتباه نمایش داده نمی‌شود.");})
      .catch(e=>{if(active)setDetailError(e.message||"دریافت اطلاعات ناموفق بود.");})
      .finally(()=>{if(active)setDetailLoading(false);});
    return()=>{active=false;};
  },[selectedModel?.id]);

  const phoneItems=useMemo(()=>items.filter(isPhoneEntry),[items]);
  const brands=useMemo(()=>[...new Set(phoneItems.map(x=>x.brand).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fa")),[phoneItems]);
  const modelsByBrand=useMemo(()=>{
    const map=new Map();
    phoneItems.forEach(x=>{
      const key=(x.brand||"نامشخص")+"|"+(x.model||"مدل نامشخص");
      if(!map.has(key))map.set(key,{...x,variants:[]});
      const group=map.get(key);
      const variant=x.memory&&x.memory!=="—"?x.memory:"";
      if(variant&&!group.variants.includes(variant))group.variants.push(variant);
      if(Number(x.price)>0&&(!Number(group.price)||Number(x.price)<Number(group.price)))group.price=x.price;
    });
    return [...map.values()].filter(x=>!selectedBrand||x.brand===selectedBrand).filter(x=>(x.model+" "+x.brand).toLowerCase().includes(q.toLowerCase()));
  },[phoneItems,selectedBrand,q]);
  const totalValue=phoneItems.reduce((sum,x)=>sum+(Number(x.price)||0),0);
  const pricedItems=phoneItems.filter(x=>Number(x.price)>0);
  const average=pricedItems.length?Math.round(pricedItems.reduce((sum,x)=>sum+Number(x.price),0)/pricedItems.length):0;
  const refresh=async()=>{
    setRefreshing(true);
    try{const r=await fetch("/api/state",{cache:"no-store"});const d=await r.json();if(r.ok&&d.ok){const queue=Array.isArray(d.state?.queue)?d.state.queue:[];const rules=Array.isArray(d.state?.rules)?d.state.rules:[];setItems(queue.filter(x=>Number(x.marketPriceToman)>0).map(x=>({id:x.id||x.model,brand:x.brand||"نامشخص",model:x.model||"مدل نامشخص",memory:x.variant||"—",price:Number(x.marketPriceToman)>0?calculateDisplayPrice(x.marketPriceToman,rules.find(z=>z.brand===x.brand)||{}):null,change:null,source:x.source||"Torob",specifications:x.specifications||{},image:x.image||x.imageUrl||null})));setLastSync(new Date().toLocaleTimeString("fa-IR"));}}
    catch{}finally{setRefreshing(false);}
  };

  return <main className="tradingShell">
    <header className="tradingTop">
      <div className="tradingBrand"><div className="tradingLogo">ق<span>موبایل</span></div><div><b>QASR <em>MOBILE</em></b><small>تابلو هوشمند قیمت موبایل</small></div></div>
      <div className="exchangeNav"><span className="navActive"><Activity size={14}/> بازار موبایل</span><span><BarChart3 size={14}/> دیده‌بان قیمت</span><span><Globe2 size={14}/> بازار ایران</span></div>
      <div className="tradingTools"><span className="marketLive"><i/> MARKET {dataStatus==="عدم اتصال"?"OFFLINE":"MONITOR"}</span><span className="digitalClock"><Clock3 size={14}/>{clock}</span><Link href="/manage" className="manageLink"><Settings2 size={15}/> مدیریت</Link></div>
    </header>

    <section className="exchangeHeadline">
      <div><div className="eyebrow"><Radio size={14}/> IRAN MOBILE EXCHANGE · QASR TERMINAL</div><h1>تالار <span>معاملات موبایل</span></h1><p>رصد قیمت، تحلیل روند و پایش لحظه‌ای بازار تلفن همراه</p></div>
      <div className="headlineRight"><span className="sessionLabel"><i/> MARKET SESSION</span><b>بازار در حال پایش</b><small>آخرین بروزرسانی داده‌ها: {lastSync}</small></div>
    </section>

    <section className="tickerBoard">
      <div className="tickerLabel"><Activity size={15}/> MARKET WATCH</div>
      <div className="tickerTrack"><div className="tickerContent">
        {(phoneItems.length?phoneItems.slice(0,12):[{brand:"QASR",model:"سامانه پایش بازار",price:null},{brand:"DATA",model:"داده قیمت",price:null},{brand:"USD",model:"نرخ دلار",price:usd}]).concat(phoneItems.length?phoneItems.slice(0,12):[]).map((x,i)=><span className="tickerItem" key={(x.id||x.model)+i}><b>{x.model}</b><strong>{x.price?toman(x.price):"در انتظار داده"}</strong><i className="tickerNeutral">—</i></span>)}
      </div></div>
    </section>

    <section className="exchangeMetrics">
      <div className="metricCard metricPrimary"><div className="metricTop"><span>شاخص اختصاصی قصر</span><Activity size={16}/></div><strong>{pricedItems.length?fmt(average):"—"}</strong><small>{pricedItems.length?"میانگین قیمت مدل‌های دارای قیمت":"قیمت بازار هنوز ثبت نشده است"}</small><div className="metricFoot"><span className="metricDot"/> QASR MOBILE INDEX</div></div>
      <div className="metricCard"><div className="metricTop"><span>نرخ دلار آزاد</span><Globe2 size={16}/></div><strong>{usd?fmt(usd):"—"} <small>تومان</small></strong><small>منبع نرخ ارز · بروزرسانی {updated}</small><div className="metricFoot">USD / IRR</div></div>
      <div className="metricCard"><div className="metricTop"><span>مدل‌های فعال در تابلو</span><Smartphone size={16}/></div><strong>{fmt(phoneItems.length)} <small>مدل</small></strong><small>تمام مدل‌های دریافت‌شده از بازار</small><div className="metricFoot">LISTED ASSETS</div></div>
      <div className="metricCard"><div className="metricTop"><span>وضعیت اتصال</span><Signal size={16}/></div><strong className={dataStatus==="عدم اتصال"?"metricWarn":"metricOk"}>{dataStatus}</strong><small>آخرین دریافت: {lastSync}</small><div className="metricFoot"><span className="metricDot"/> SYSTEM STATUS</div></div>
    </section>

    <section className="tradingGrid">
      <div className="terminalPanel mainChartPanel">
        <div className="terminalPanelHead"><div><span className="panelEyebrow">MARKET PERFORMANCE</span><h2>نمودار شاخص بازار <small>QMX / IR</small></h2></div><span className="chartPeriod">نمای کلی <ChevronDown size={13}/></span></div>
        <div className="chartSummary"><div><small>شاخص لحظه‌ای</small><b>{pricedItems.length?fmt(average)+" تومان":"در انتظار داده واقعی"}</b></div><div className="chartSummaryRight"><span className="neutralBadge">بدون داده تاریخی</span><small>نمودار نمایشی برای طراحی رابط</small></div></div>
        <MarketChart/>
      </div>
      <aside className="terminalPanel marketSidePanel">
        <div className="terminalPanelHead"><div><span className="panelEyebrow">MARKET SNAPSHOT</span><h2>نبض بازار</h2></div><Zap size={18} className="cyanIcon"/></div>
        <div className="pulseRow"><span>مدل‌های دریافتی</span><b>{fmt(phoneItems.length)}</b></div>
        <div className="pulseRow"><span>میانگین قیمت تابلو</span><b>{pricedItems.length?toman(average):"—"}</b></div>
        <div className="pulseRow"><span>بالاترین قیمت ثبت‌شده</span><b>{pricedItems.length?toman(Math.max(...pricedItems.map(x=>x.price))):"—"}</b></div>
        <div className="pulseRow"><span>پایین‌ترین قیمت ثبت‌شده</span><b>{pricedItems.length?toman(Math.min(...pricedItems.map(x=>x.price))):"—"}</b></div>
        <div className="marketStatusBox"><div className="statusIcon"><ShieldCheck size={18}/></div><div><b>تمام مدل‌های کاتالوگ دریافت‌شده نمایش داده می‌شوند</b><small>مدل‌ها بدون تأیید دستی و با قیمت نهایی برند نمایش داده می‌شوند.</small></div></div>
        <button className="refreshMarket" onClick={refresh} disabled={refreshing}><RefreshCw size={14} className={refreshing?"spin":""}/>{refreshing?"در حال بروزرسانی":"بروزرسانی تابلو"}</button>
      </aside>
    </section>

    <section className="listedSection">
      <div className="listedHead"><div><span className="panelEyebrow">BRAND → MODEL → VARIANT</span><h2>{selectedBrand?"مدل‌های "+selectedBrand:"انتخاب برند موبایل"}</h2><p>{selectedBrand?"یک مدل را انتخاب کنید تا تصاویر، مشخصات و قیمت هر رم و حافظه نمایش داده شود.":"ابتدا برند را انتخاب کنید؛ سپس مدل و در مرحله بعد ظرفیت‌ها و قیمت‌ها را ببینید."}</p></div><div className="watchTools"><div className="terminalSearch"><Search size={15}/><input placeholder="جستجوی برند یا مدل..." value={q} onChange={e=>setQ(e.target.value)}/></div><button className="refreshIcon" onClick={refresh} title="بروزرسانی"><RefreshCw size={15}/></button></div></div>
      {selectedBrand&&<button className="brandBackButton" onClick={()=>{setSelectedBrand("");setQ("");}}>← بازگشت به برندها</button>}
      {!selectedBrand?<div className="brandGroupGrid">{brands.filter(b=>b.toLowerCase().includes(q.toLowerCase())).map((b,i)=><button className="brandGroupCard" key={b} onClick={()=>{setSelectedBrand(b);setQ("");}}><span className="brandGroupIcon"><Smartphone size={25}/></span><b>{b}</b><small>{new Set(phoneItems.filter(x=>x.brand===b).map(x=>x.model)).size} مدل</small><span className="brandGroupArrow">←</span></button>)}</div>:<div className="modelGroupGrid">{modelsByBrand.map((x,i)=><button className="modelGroupCard" key={x.id||x.model} onClick={()=>setSelectedModel(x)}><span className="modelGroupIcon"><Smartphone size={26}/></span><span className="modelGroupInfo"><b>{x.model}</b><small>{x.variants.length?x.variants.join(" · "):"مشاهده ظرفیت‌ها و مشخصات"}</small></span><strong>{x.price?toman(x.price):"استعلام قیمت"}</strong><span className="modelGroupArrow">جزئیات ←</span></button>)}{!modelsByBrand.length&&<div className="emptyExchange"><b>مدلی پیدا نشد</b><span>عبارت جستجو را تغییر دهید.</span></div>}</div>}
    </section>

    {selectedModel&&<div className="modelOverlay" onClick={()=>setSelectedModel(null)}><section className="modelDetail" onClick={e=>e.stopPropagation()}><button className="modelClose" onClick={()=>setSelectedModel(null)}>×</button><div className="modelHeroImage">{(selectedPhoto||selectedDetails?.image||selectedModel.image)?<img src={selectedPhoto||selectedDetails?.image||selectedModel.image} alt={selectedModel.model}/>:<div className="deviceNoPhoto"><Smartphone size={58}/><small>تصویر دیجی‌کالا در دسترس نیست</small></div>}<span>QASR DEVICE PROFILE</span>{(selectedDetails?.images||[]).length>1&&<div className="torobGallery">{selectedDetails.images.map((src,i)=><button key={src} className={(selectedPhoto||selectedDetails.image)===src?"active":""} onClick={()=>setSelectedPhoto(src)}><img src={src} alt={"تصویر "+(i+1)}/></button>)}</div>}</div><div className="modelDetailBody"><div className="panelEyebrow">{selectedModel.brand} · DEVICE PROFILE</div><h2>{selectedModel.model}</h2><p className="modelVariant">{selectedModel.memory&&selectedModel.memory!=="—"?selectedModel.memory:"ظرفیت ثبت‌شده در منبع مشخص نشده"}</p><div className="modelPrice">{toman(selectedModel.price)}</div><h3>قیمت نسخه‌های رم و حافظه</h3>{selectedDetails?.variants?.length?<div className="torobVariants">{selectedDetails.variants.map((group,gi)=><div className="torobVariantGroup" key={gi}><b>{group.title}</b><div>{group.items.map((v,vi)=><a key={v.id||vi} href={v.productUrl||"#"} target="_blank" rel="noreferrer"><span>{v.title||"نسخه محصول"}</span><strong>{v.priceToman?toman(v.priceToman):"استعلام قیمت"}</strong></a>)}</div></div>)}</div>:<div className="modelSourceNote">ترب برای این مدل، تفکیک قیمت نسخه‌ها را برنگردانده است.</div>}<h3>مشخصات و اطلاعات مدل</h3><div className="modelSpecs">{Object.entries(selectedDetails?.specifications||selectedModel.specifications||{}).filter(([k,v])=>v!==null&&v!==""&&typeof v!=="object").slice(0,18).map(([k,v])=><div key={k}><small>{k.replace(/_/g," ")}</small><b>{String(v)}</b></div>)}</div>{detailLoading&&<div className="modelSourceNote">در حال دریافت عکس و مشخصات فنی...</div>}{detailError&&<div className="modelSourceNote">{detailError}</div>}<div className="modelSourceNote">قیمت بازار و تنوع رم و حافظه از ترب؛ تصاویر گالری از دیجی‌کالا. ممکن است برای بعضی مدل‌ها اطلاعات کامل موجود نباشد.</div></div></section></div>}
    <footer className="exchangeFooter"><div className="footerBrand">QASR <em>MOBILE</em><span>قصر موبایل · تابلو هوشمند بازار</span></div><div><span className="footerSignal"><i/> سیستم پایش فعال</span><span>نرخ ارز: {usd?fmt(usd)+" تومان":"نامشخص"}</span><span>زمان سیستم: {clock}</span></div><small>نمایش تغییرات قیمت و اطلاعات فنی تنها پس از دریافت داده معتبر از منبع انجام می‌شود.</small></footer>
  </main>;
}
