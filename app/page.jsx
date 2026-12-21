"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {Search,Menu,ChevronLeft,ArrowLeft,Smartphone,ShieldCheck,Truck,Headphones,Heart,SlidersHorizontal,X,RefreshCw,Star,CheckCircle2} from "lucide-react";
import {calculateDisplayPrice} from "../lib/pricing";

const money=n=>new Intl.NumberFormat("fa-IR").format(Number(n)||0);
const releaseYear=x=>String(x.releaseDate||x.raw?.release_date||x.specifications?.release_date||"").match(/20\d{2}/)?.[0]||"";
const cleanSpecs=x=>Object.entries(x||{}).filter(([k,v])=>v!==null&&v!==undefined&&v!==""&&typeof v!=="object").slice(0,20);
const specValue=(spec,keys)=>{const entry=Object.entries(spec||{}).find(([k,v])=>keys.some(t=>k.toLowerCase().includes(t))&&v);return entry?.[1]||null;};

function PhoneArt({image,name,large=false}){
 return <div className={"shopPhoneArt"+(large?" shopPhoneArtLarge":"")}>
  {image?<img src={image} alt={name||"تصویر گوشی"} loading="lazy"/>:<div className="shopPhoneFallback"><Smartphone size={large?78:62} strokeWidth={1.15}/><span>QASR MOBILE</span></div>}
 </div>;
}

export default function Home(){
 const [items,setItems]=useState([]),[rules,setRules]=useState([]),[query,setQuery]=useState(""),[brand,setBrand]=useState("همه برندها"),[sort,setSort]=useState("new"),[selected,setSelected]=useState(null),[details,setDetails]=useState(null),[detailBusy,setDetailBusy]=useState(false),[detailError,setDetailError]=useState(""),[loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[favorites,setFavorites]=useState([]);
 const load=async()=>{
  const response=await fetch("/api/state",{cache:"no-store"});
  const data=await response.json();
  if(!response.ok||!data.ok)throw new Error(data.error||"دریافت فهرست گوشی‌ها ناموفق بود.");
  const queue=Array.isArray(data.state?.queue)?data.state.queue:[];
  const ruleList=Array.isArray(data.state?.rules)?data.state.rules:[];
  const recent=queue.filter(x=>["2025","2026"].includes(releaseYear(x))).map(x=>{
   const rule=ruleList.find(r=>r.brand===x.brand)||{};
   return {...x,price:Number(x.marketPriceToman)>0?calculateDisplayPrice(x.marketPriceToman,rule):null,image:x.imageUrl||x.image||x.raw?.main_image||null,releaseYear:releaseYear(x)};
  });
  setItems(recent);setRules(ruleList);
 };
 useEffect(()=>{let alive=true;(async()=>{try{await load();}catch{}finally{if(alive)setLoading(false);}})();return()=>{alive=false};},[]);
 const brands=useMemo(()=>["همه برندها",...new Set(items.map(x=>x.brand).filter(Boolean).sort())],[items]);
 const shown=useMemo(()=>{
  const list=items.filter(x=>(brand==="همه برندها"||x.brand===brand)&&((x.brand+" "+x.model+" "+(x.variant||"")).toLowerCase().includes(query.toLowerCase())));
  return list.sort((a,b)=>sort==="priceLow"?(a.price||Infinity)-(b.price||Infinity):sort==="priceHigh"?(b.price||0)-(a.price||0):String(b.releaseDate).localeCompare(String(a.releaseDate)));
 },[items,brand,query,sort]);
 const featured=shown.slice(0,4);
 async function refresh(){setRefreshing(true);try{await load();}catch{}finally{setRefreshing(false);}}
 function openProduct(item){setSelected(item);setDetails(null);setDetailError("");}
 useEffect(()=>{
  if(!selected)return;
  let active=true;setDetailBusy(true);
  fetch("/api/device-info?name="+encodeURIComponent(selected.brand+" "+selected.model),{cache:"no-store"})
   .then(async r=>{const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||"مشخصات در دسترس نیست.");return d;})
   .then(d=>{if(!active)return;const exact=(d.devices||[]).find(x=>(x.name||"").toLowerCase()===selected.model.toLowerCase())||(d.devices||[]).find(x=>(x.name||"").toLowerCase().includes(selected.model.toLowerCase()))||(d.devices||[])[0];if(exact)setDetails(exact);else setDetailError("اطلاعات دقیق این مدل پیدا نشد.");})
   .catch(e=>{if(active)setDetailError(e.message||"دریافت مشخصات ناموفق بود.");})
   .finally(()=>{if(active)setDetailBusy(false);});
  return()=>{active=false};
 },[selected?.id]);
 const imageFor=x=>x.image||x.imageUrl||null;
 const priceText=x=>x.price?money(x.price)+" تومان":"استعلام قیمت";
 return <main className="storefront" dir="rtl">
  <div className="shopAnnouncement"><span>ارسال سریع و مطمئن</span><i/> <span>مشاوره تخصصی خرید موبایل</span><i/> <span>قصر موبایل؛ انتخاب مطمئن شما</span></div>
  <header className="shopHeader">
   <Link href="/" className="shopLogo"><span className="shopLogoMark">Q</span><span><b>قصر موبایل</b><small>QASR MOBILE</small></span></Link>
   <nav className="shopMainNav"><a href="#new-arrivals" className="selected">جدیدترین گوشی‌ها</a><a href="#brands">برندها</a><a href="#why-qasr">چرا قصر موبایل؟</a></nav>
   <div className="shopHeaderActions"><button className="shopIconButton" onClick={()=>document.getElementById("shop-search")?.focus()} aria-label="جستجو"><Search size={19}/></button><Link href="/manage" className="shopAdminLink">پنل مدیریت <ArrowLeft size={15}/></Link><button className="shopMobileMenu" aria-label="رفتن به ویترین" onClick={()=>document.getElementById("new-arrivals")?.scrollIntoView({behavior:"smooth"})}><Menu/></button></div>
  </header>

  <section className="shopHero">
   <div className="shopHeroCopy"><div className="shopEyebrow"><span/> COLLECTION 2025 — 2026</div><h1>نسل تازه<br/><em>موبایل‌ها</em> اینجاست.</h1><p>جدیدترین گوشی‌های روز دنیا را با عکس واقعی، مشخصات کامل و قیمت به‌روز در ویترین قصر موبایل ببینید.</p><a href="#new-arrivals" className="shopPrimaryButton">مشاهده جدیدترین‌ها <ChevronLeft size={18}/></a><div className="shopHeroMeta"><span><ShieldCheck size={16}/> انتخاب با اطمینان</span><span><Truck size={16}/> همراهی تا خرید</span></div></div>
   <div className="shopHeroVisual"><div className="shopHeroGlow"/><div className="shopHeroOrb shopHeroOrbOne"/><div className="shopHeroOrb shopHeroOrbTwo"/><div className="shopHeroPhone shopHeroPhoneBack"><div className="shopCameraDots"><i/><i/><i/></div></div><div className="shopHeroPhone shopHeroPhoneFront"><div className="shopPhoneScreen"><span>QASR</span><b>NEW<br/>ERA</b><small>SMARTPHONE COLLECTION</small></div></div><div className="shopHeroFloating"><Star size={15} fill="currentColor"/> تازه‌های بازار</div><div className="shopHeroVertical">THE NEW GENERATION</div></div>
  </section>

  <section className="shopBenefits" id="why-qasr">
   <div><span className="shopBenefitIcon"><ShieldCheck/></span><b>مشخصات قابل بررسی</b><small>اطلاعات فنی هر مدل</small></div>
   <div><span className="shopBenefitIcon"><Truck/></span><b>خرید آسان</b><small>راهنمایی پیش از خرید</small></div>
   <div><span className="shopBenefitIcon"><Headphones/></span><b>پشتیبانی قصر</b><small>همراه شما در انتخاب</small></div>
   <div><span className="shopBenefitIcon"><CheckCircle2/></span><b>ویترین به‌روز</b><small>مدل‌های جدید ۲۰۲۵ و ۲۰۲۶</small></div>
  </section>

  <section className="shopCatalog" id="new-arrivals">
   <div className="shopSectionHeading"><div><span className="shopSectionKicker">THE LATEST COLLECTION</span><h2>جدیدترین گوشی‌ها</h2><p>مدل‌های جدید و منتخب بازار، در یک ویترین مرتب و ساده</p></div><div className="shopCatalogCount"><b>{money(items.length)}</b><span>مدل جدید</span></div></div>
   <div className="shopToolbar">
    <div className="shopSearch" ><Search size={18}/><input id="shop-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="نام گوشی یا برند را جستجو کن..."/>{query&&<button onClick={()=>setQuery("")}><X size={15}/></button>}</div>
    <div className="shopSort"><SlidersHorizontal size={16}/><select value={sort} onChange={e=>setSort(e.target.value)}><option value="new">جدیدترین‌ها</option><option value="priceLow">ارزان‌ترین</option><option value="priceHigh">گران‌ترین</option></select></div>
   </div>
   <div className="shopBrandFilters" id="brands">{brands.map(b=><button key={b} className={brand===b?"active":""} onClick={()=>setBrand(b)}>{b}</button>)}</div>
   {loading?<div className="shopEmpty"><RefreshCw className="shopSpin"/><b>در حال آماده‌سازی ویترین...</b></div>:shown.length===0?<div className="shopEmpty"><Smartphone size={38}/><b>{items.length?"مدلی با این جستجو پیدا نشد":"هنوز مدل جدیدی در کاتالوگ ثبت نشده است"}</b><p>{items.length?"عبارت جستجو یا فیلتر برند را تغییر بده.":"از پنل مدیریت، دریافت گوشی‌های جدید ۲۰۲۵ و ۲۰۲۶ را اجرا کن."}</p><button onClick={refresh}>تلاش دوباره</button></div>:
    <div className="shopProductGrid">{shown.map((x,i)=><article className="shopProductCard" key={x.id||x.model} onClick={()=>openProduct(x)}>
     <div className="shopProductMedia"><span className="shopNewBadge">جدید</span><button className={"shopFavorite"+(favorites.includes(x.id)?" isFavorite":"")} onClick={e=>{e.stopPropagation();setFavorites(old=>old.includes(x.id)?old.filter(v=>v!==x.id):[...old,x.id]);}} aria-label="علاقه‌مندی"><Heart size={17} fill={favorites.includes(x.id)?"currentColor":"none"}/></button><PhoneArt image={imageFor(x)} name={x.model}/></div>
     <div className="shopProductInfo"><div className="shopProductBrand">{x.brand} <span>· {x.releaseYear}</span></div><h3>{x.model}</h3><div className="shopProductVariant">{x.variant||x.raw?.storage||"نسخه اصلی"}</div><div className="shopProductBottom"><div><small>قیمت ویترین</small><b>{priceText(x)}</b></div><span className="shopCardArrow"><ChevronLeft size={17}/></span></div></div>
    </article>)}</div>}
   {shown.length>4&&<div className="shopMoreRow"><span>نمایش {money(shown.length)} مدل از جدیدترین گوشی‌ها</span><button onClick={refresh} disabled={refreshing}>{refreshing?<RefreshCw className="shopSpin"/>:<RefreshCw size={15}/>} بروزرسانی ویترین</button></div>}
  </section>

  <footer className="shopFooter"><div className="shopFooterTop"><Link href="/" className="shopLogo"><span className="shopLogoMark">Q</span><span><b>قصر موبایل</b><small>QASR MOBILE</small></span></Link><p>انتخاب هوشمندانه، خرید مطمئن؛ همراه شما در دنیای تکنولوژی.</p><a href="#new-arrivals">بازگشت به ویترین ↑</a></div><div className="shopFooterBottom"><span>© قصر موبایل</span><span>ویترین هوشمند محصولات دیجیتال</span><Link href="/manage">مدیریت فروشگاه</Link></div></footer>

  {selected&&<div className="shopModalBackdrop" onClick={()=>setSelected(null)}><section className="shopProductModal" onClick={e=>e.stopPropagation()}><button className="shopModalClose" onClick={()=>setSelected(null)}><X/></button><div className="shopModalVisual"><PhoneArt large image={details?.image||imageFor(selected)} name={selected.model}/><span className="shopModalYear">NEW · {selected.releaseYear}</span></div><div className="shopModalContent"><span className="shopSectionKicker">{selected.brand} · QASR MOBILE</span><h2>{selected.model}</h2><p className="shopModalVariant">{selected.variant||"نسخه اصلی"}</p><div className="shopModalPrice"><small>قیمت ویترین قصر</small><b>{priceText(selected)}</b></div><div className="shopModalDivider"/><h3>مشخصات فنی</h3>{detailBusy?<div className="shopDetailLoading"><RefreshCw className="shopSpin"/> در حال دریافت مشخصات...</div>:<div className="shopSpecsGrid">{cleanSpecs(details?.specifications||selected.specifications).map(([k,v])=><div key={k}><small>{k.replace(/_/g," ")}</small><b>{String(v)}</b></div>)}</div>}{detailError&&<p className="shopDetailError">{detailError}</p>}<p className="shopModalFootnote">برای اطلاع از موجودی و شرایط خرید با قصر موبایل در ارتباط باشید.</p><button className="shopPrimaryButton shopModalButton" onClick={()=>setSelected(null)}>بستن مشخصات <ArrowLeft size={16}/></button></div></section></div>}
 </main>;
}
