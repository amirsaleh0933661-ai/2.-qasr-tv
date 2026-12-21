"use client";
import {useEffect,useMemo,useState} from "react";
import {ArrowRight,Check,Plus,Save,Trash2,SlidersHorizontal,ClipboardCheck,Search,DownloadCloud,ExternalLink,Activity,Smartphone,Wifi,Database,Percent,Tag,Clock3,ShieldCheck,Monitor,RefreshCw,Home,BarChart3,Megaphone,Settings,Users,LogOut,Crown,Image as ImageIcon, Tv, Zap} from "lucide-react";
import Link from "next/link";
import {calculateDisplayPrice,normalizeCandidate} from "../../lib/pricing";
const starter=[{brand:"Samsung",percent:4,fixedToman:0,roundTo:100000},{brand:"Xiaomi",percent:4,fixedToman:0,roundTo:100000},{brand:"Apple",percent:3,fixedToman:0,roundTo:100000}];
const money=n=>new Intl.NumberFormat("fa-IR").format(Number(n)||0);
function toEnglishDigits(v){return String(v??"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));}
function findRecords(payload){const found=[],seen=new Set();const visit=v=>{if(!v)return;if(Array.isArray(v)){v.forEach(visit);return;}if(typeof v!=="object")return;const model=v.model??v.name??v.title??v.product_name??v.mobile_name,price=v.price??v.amount??v.current_price??v.final_price??v.price_toman,brand=v.brand??v.brand_name??v.manufacturer??"";if(model&&typeof model==="string"&&model.length>2){const key=[brand,model,v.variant??v.memory??"",price??""].join("|");if(!seen.has(key)){seen.add(key);found.push({brand:String(brand),model:String(model),variant:String(v.variant??v.memory??v.storage??""),priceToman:Number(toEnglishDigits(price??"").replace(/[^0-9.]/g,""))||null});}}Object.values(v).forEach(visit);};visit(payload);return found;}
export default function Manage(){
 const [rules,setRules]=useState(starter),[queue,setQueue]=useState([]),[brand,setBrand]=useState("Samsung"),[percent,setPercent]=useState("4"),[fixed,setFixed]=useState("0"),[round,setRound]=useState("100000"),[model,setModel]=useState(""),[variant,setVariant]=useState(""),[price,setPrice]=useState(""),[newBrand,setNewBrand]=useState(""),[saved,setSaved]=useState(false),[dbStatus,setDbStatus]=useState("checking");
 const [deviceInfo,setDeviceInfo]=useState(null),[deviceBusy,setDeviceBusy]=useState(false),[deviceError,setDeviceError]=useState(""),[sourceModel,setSourceModel]=useState(""),[sourceBusy,setSourceBusy]=useState(false),[sourceMessage,setSourceMessage]=useState(""),[sourceResults,setSourceResults]=useState([]),[filter,setFilter]=useState("all"),[latestBusy,setLatestBusy]=useState(false),[latestSummary,setLatestSummary]=useState("");
 useEffect(()=>{let alive=true;(async()=>{try{const res=await fetch("/api/state",{cache:"no-store"}),data=await res.json();if(!res.ok||!data.ok)throw new Error();const sr=Array.isArray(data.state?.rules)?data.state.rules:[],sq=Array.isArray(data.state?.queue)?data.state.queue:[];if(!alive)return;const rr=sr.length?sr:starter;setRules(rr);setQueue(sq);localStorage.setItem("qasr-tv-rules",JSON.stringify(rr));localStorage.setItem("qasr-tv-queue",JSON.stringify(sq));setDbStatus("online");if(!sr.length&&!sq.length)await fetch("/api/state",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({rules:rr,queue:sq})});}catch{if(!alive)return;try{const rr=JSON.parse(localStorage.getItem("qasr-tv-rules")||"null"),qq=JSON.parse(localStorage.getItem("qasr-tv-queue")||"[]");if(rr)setRules(rr);if(Array.isArray(qq))setQueue(qq);}catch{}setDbStatus("offline");}})();return()=>{alive=false}},[]);

 const persist=(r=rules,q=queue)=>{localStorage.setItem("qasr-tv-rules",JSON.stringify(r));localStorage.setItem("qasr-tv-queue",JSON.stringify(q));setDbStatus("saving");fetch("/api/state",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({rules:r,queue:q})}).then(res=>{if(!res.ok)throw new Error();setSaved(true);setDbStatus("online");setTimeout(()=>setSaved(false),1800)}).catch(()=>{setDbStatus("offline");setSourceMessage("ذخیره در Neon انجام نشد؛ اتصال دیتابیس را بررسی کنید.")});};
 const pending=[],approved=queue.filter(x=>Number(x.marketPriceToman)>0),activeRule=rules.find(x=>x.brand===brand)||{percent:0,fixedToman:0,roundTo:10000},preview=calculateDisplayPrice(Number(price)||0,activeRule);
 function chooseBrand(v){setBrand(v);const r=rules.find(x=>x.brand===v);if(r){setPercent(String(r.percent));setFixed(String(r.fixedToman));setRound(String(r.roundTo));}}
 function saveRule(){if(!brand)return;const n=[...rules.filter(x=>x.brand!==brand),{brand,percent:Number(percent),fixedToman:Number(fixed),roundTo:Number(round)}];setRules(n);persist(n,queue);}
 function addBrand(){const b=newBrand.trim();if(!b||rules.some(x=>x.brand.toLowerCase()===b.toLowerCase()))return;const n=[...rules,{brand:b,percent:0,fixedToman:0,roundTo:10000}];setRules(n);setNewBrand("");persist(n,queue);chooseBrand(b);}
 function addCandidate(){try{const c=normalizeCandidate({brand,model,variant,priceToman:Number(price)},"manual"),n=[c,...queue];setQueue(n);persist(rules,n);setModel("");setVariant("");setPrice("");}catch(e){alert(e.message)}}
 async function searchFreeSource(){if(sourceModel.trim().length<2)return;setSourceBusy(true);setSourceMessage("");setSourceResults([]);try{const res=await fetch("/api/catalog?model="+encodeURIComponent(sourceModel.trim())),json=await res.json();if(!res.ok||!json.ok)throw new Error(json.error||"خطا در دریافت اطلاعات");const rows=(Array.isArray(json.data)?json.data:findRecords(json.data)).map(x=>({brand:x.brand||brand,model:x.model,variant:x.variant||"",priceToman:x.priceToman??null,imageUrl:x.imageUrl||null,specifications:x.specifications||{}}));setSourceResults(rows);setSourceMessage(rows.length?rows.length+" نتیجه دریافت شد؛ برای نمایش باید بررسی و تأیید شوند.":"پاسخ منبع دریافت شد، اما مدل قابل استخراج خودکار نبود.");}catch(e){setSourceMessage(e.message||"دریافت اطلاعات ناموفق بود.")}finally{setSourceBusy(false)}}
 function importCandidate(x){try{const c=normalizeCandidate({brand:x.brand||brand||"نامشخص",model:x.model,variant:x.variant,priceToman:x.priceToman||1},"MobileAPI"),n=[c,...queue];setQueue(n);persist(rules,n);setSourceResults(old=>old.filter(y=>y!==x));setSourceMessage("مدل از MobileAPI به فهرست اضافه شد؛ قیمت بازار در صورت دریافت جداگانه تکمیل می‌شود.");}catch(e){setSourceMessage(e.message)}}
 async function syncLatestCatalog(){
  if(latestBusy)return;
  setLatestBusy(true);setLatestSummary("در حال دریافت مدل‌های گوشی از ترب...");
  let added=0,updated=0,failed=0,queriesDone=0;
  const queries=[
   "Samsung Galaxy A07","Samsung Galaxy A17","Samsung Galaxy A26","Samsung Galaxy A27","Samsung Galaxy A36","Samsung Galaxy A37","Samsung Galaxy A56","Samsung Galaxy A57","Samsung Galaxy S25 FE","Samsung Galaxy S26 Ultra","Samsung Galaxy A16","Samsung Galaxy A08",
   "Xiaomi Redmi Note 14","Xiaomi Redmi Note 15","Redmi 17","POCO M7","POCO M8","Redmi 13X","Redmi 15C","Xiaomi 13T",
   "Apple iPhone 16","Apple iPhone 16 Pro","Apple iPhone 17","Apple iPhone 17 Pro","Apple iPhone 17 Pro Max",
   "Nokia 105","Nokia 106","Nokia 110","Nokia 130","Nokia 150","Nokia 3210","Nokia 5710"
  ];
  const isPhone=x=>{
   const brand=String(x?.brand||"").toLowerCase(),model=String(x?.model||"").toLowerCase(),full=brand+" "+model;
   if(/macbook|ipad|tablet|watch|buds|airpods|headphone|earphone|charger|شارژر|هدفون|هندزفری|پاوربانک|قاب|گلس|کابل|اسپیکر|لپ.?تاپ|لوازم جانبی|tab a\d/.test(full))return false;
   return /samsung|apple|iphone|xiaomi|redmi|poco|nokia/.test(brand)&&(/a\d{1,3}|s\d{1,3}|m\d{1,3}|f\d{1,3}|z fold|z flip|iphone|redmi|poco|note \d|nokia|^\d{2,4}/i.test(model));
  };
  try{
   const stateRes=await fetch("/api/state",{cache:"no-store"});
   const state=stateRes.ok?await stateRes.json():null;
   const oldQueue=Array.isArray(state?.state?.queue)?state.state.queue:queue;
   const oldMap=new Map(oldQueue.filter(isPhone).map(x=>[[x.brand,x.model,x.variant||""].join("|").toLowerCase(),x]));
   const nextRules=[...rules];
   for(const query of queries){
    try{
     const response=await fetch("/api/catalog?q="+encodeURIComponent(query)+"&page=0",{cache:"no-store"});
     const data=await response.json();
     if(!response.ok||!data.ok)throw new Error(data.error||"دریافت "+query+" ناموفق بود.");
     const items=Array.isArray(data.data)?data.data:[];
     for(const item of items){
      if(!item.model||!isPhone(item))continue;
      const key=[item.brand,item.model,item.variant||""].join("|").toLowerCase();
      const old=oldMap.get(key);
      oldMap.set(key,{
       id:old?.id||item.id,brand:item.brand||"نامشخص",model:item.model,variant:item.variant||"",
       marketPriceToman:item.marketPriceToman??item.priceToman??old?.marketPriceToman??null,source:"Torob",status:"approved",
       discoveredAt:old?.discoveredAt||new Date().toISOString(),lastPriceUpdate:new Date().toISOString(),
       releaseDate:item.releaseDate||old?.releaseDate||"",specifications:item.specifications||old?.specifications||{},
       imageUrl:item.imageUrl||old?.imageUrl||null,deviceId:item.deviceId||old?.deviceId||null,torobId:item.torobId||old?.torobId||null,productUrl:item.productUrl||old?.productUrl||null,raw:item.raw||{}
      });
      if(old)updated++;else added++;
      if(!nextRules.some(r=>r.brand===item.brand))nextRules.push({brand:item.brand,percent:0,fixedToman:0,roundTo:100000});
     }
     queriesDone++;
     setLatestSummary("دریافت مدل‌های گوشی: "+queriesDone+" از "+queries.length+" · "+money(oldMap.size)+" نسخه");
     await new Promise(resolve=>setTimeout(resolve,450));
    }catch(error){failed++;setLatestSummary(error.message||"خطا در دریافت کاتالوگ");}
   }
   const merged=[...oldMap.values()].sort((a,b)=>String(a.brand).localeCompare(String(b.brand),"fa")||String(a.model).localeCompare(String(b.model),"fa"));
   setQueue(merged);setRules(nextRules);persist(nextRules,merged);
   setLatestSummary("پایان دریافت: "+money(added)+" نسخه جدید، "+money(updated)+" نسخه به‌روزرسانی؛ فقط مدل‌های گوشی از فهرست برندهای منتخب · "+money(queriesDone)+" جستجو"+(failed?" · "+money(failed)+" خطا":""));
  }catch(e){setLatestSummary(e.message||"ارتباط با ترب برقرار نشد.");}
  finally{setLatestBusy(false);}
 }
 function approve(id){const n=queue.map(x=>x.id===id?{...x,status:"approved"}:x);setQueue(n);persist(rules,n);}
 function remove(id){const n=queue.filter(x=>x.id!==id);setQueue(n);persist(rules,n);}
 async function openDevice(item){
  setDeviceInfo({brand:item.brand,name:item.brand+" "+item.model,price:item.marketPriceToman,variant:item.variant,image:item.imageUrl||null,specifications:item.specifications||{}});
  setDeviceError("");setDeviceBusy(true);
  try{
   const res=await fetch("/api/device-info?name="+encodeURIComponent(item.brand+" "+item.model),{cache:"force-cache"});
   const data=await res.json();
   if(!res.ok||!data.ok)throw new Error(data.error==="MOBILEAPI_KEY_MISSING"?"MOBILEAPI_KEY در تنظیمات Vercel ثبت نشده است.":data.error||"اطلاعات فنی دریافت نشد.");
   const match=(data.devices||[]).sort((a,b)=>Number((b.name||"").toLowerCase().includes(item.model.toLowerCase()))-Number((a.name||"").toLowerCase().includes(item.model.toLowerCase())))[0];
   if(match)setDeviceInfo(old=>({...old,...match,price:item.marketPriceToman,variant:item.variant}));
   else setDeviceError("مدل دقیق پیدا نشد؛ اطلاعات ساختگی نمایش داده نمی‌شود.");
  }catch(e){setDeviceError(e.message||"دریافت اطلاعات ناموفق بود.");}
  finally{setDeviceBusy(false);}
 }
 const visibleQueue=useMemo(()=>queue.filter(x=>filter==="all"||(filter==="approved"&&Number(x.marketPriceToman)>0)),[queue,filter]);
 return <main className="qasrAdmin">
 <aside className="qasrSidebar">
  <div className="qasrSideBrand"><Crown size={34}/><b>Qasr Mobile</b><small>قصر موبایل</small></div>
  <nav className="qasrSideNav">
   <a className="active" href="#dashboard"><Home/>داشبورد</a><a href="#phones"><Smartphone/>مدیریت گوشی‌ها</a><a href="#brands"><BarChart3/>قیمت و سود</a><a className="greenActive" href="#brands"><Percent/>تنظیم سود برندها</a><a href="#ads"><Megaphone/>مدیریت تبلیغات</a><a href="#tvsettings"><Monitor/>مدیریت تلویزیون</a><a href="#tvsettings"><Settings/>تنظیمات نمایش</a><a href="#phones"><Database/>گزارش مدل‌ها</a><a href="#dashboard"><Users/>مدیریت سامانه</a>
  </nav>
  <div className="qasrSideStatus"><span><i/>وضعیت اتصال</span><b>{dbStatus==="online"?"اتصال موفق":dbStatus==="saving"?"در حال ذخیره":dbStatus==="checking"?"در حال بررسی":"عدم اتصال"}</b><small>داده‌ها از پایگاه Neon</small></div>
 </aside>
 <div className="qasrAdminWorkspace" id="dashboard">
  <header className="qasrAdminTop"><div><span className="qasrLive"><i/> Live</span><b>پنل مدیریت Qasr TV</b></div><div className="qasrAdminUser"><Crown size={18}/> مدیر ارشد</div></header>
  <section className="qasrMarketStrip">
   <div className="qasrMarketCell"><span className="moneyGlyph">$</span><div><small>مدل‌های دریافتی</small><b>{money(queue.length)} <em>مدل</em></b><small>Torob</small></div><Activity className="stripGraph"/></div>
   <div className="qasrMarketCell"><span className="moneyGlyph euro">%</span><div><small>برندهای فعال</small><b>{money(rules.length)} <em>برند</em></b><small>قوانین سود قابل تنظیم</small></div><Activity className="stripGraph redGraph"/></div>
   <div className="qasrMarketCell"><span className="moneyGlyph index"><BarChart3/></span><div><small>شاخص بازار قصر</small><b>{approved.length?money(Math.round(approved.reduce((a,x)=>a+Number(x.marketPriceToman||0),0)/approved.length)):"—"} <em>تومان میانگین</em></b><small>بر پایه قیمت معتبر</small></div><Activity className="stripGraph"/></div>
  </section>
  <div className="qasrDashboardGrid">
   <section className="qasrPanel qasrProfitPanel" id="brands">
    <div className="qasrPanelHead"><div><h2>تنظیم سود برندها</h2><small>درصد سود و قیمت نهایی پیشنهادی برای هر برند</small></div><SlidersHorizontal/></div>
    <div className="qasrBrandTable"><div className="qasrBrandHead"><span>وضعیت</span><span>قیمت نهایی نمونه</span><span>درصد سود</span><span>برند</span></div>
    {rules.map(r=><div className="qasrBrandLine" key={r.brand}><span className="qasrOn"><i/>فعال</span><b>{money(calculateDisplayPrice(50000000,r))}</b><label><input type="number" min="0" step=".1" value={r.percent} onChange={e=>setRules(old=>old.map(z=>z.brand===r.brand?{...z,percent:Number(e.target.value)}:z))} onBlur={()=>persist(rules,queue)}/>٪</label><strong>{r.brand}</strong></div>)}</div>
    <div className="qasrAddBrand"><input value={newBrand} onChange={e=>setNewBrand(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addBrand()} placeholder="افزودن برند جدید"/><button onClick={addBrand}><Plus size={15}/> افزودن</button><button className="qasrSave" onClick={()=>persist(rules,queue)}><Check size={15}/> ذخیره تنظیمات</button></div>
   </section>
   <section className="qasrHeroPromo"><div className="qasrPromoCopy"><small>QASR MOBILE · MARKET DISPLAY</small><b>بازار موبایل<br/><em>قصر موبایل</em></b><span>کاتالوگ دستگاه، تصاویر و مشخصات فنی</span><button onClick={()=>document.getElementById("phones")?.scrollIntoView({behavior:"smooth"})}>مشاهده مدل‌ها <ArrowRight size={14}/></button></div><div className="qasrPromoPhone"><div className="promoPhoneBack"><span/><i/><i/><i/></div><div className="promoPhoneFront"/></div></section>
   <section className="qasrPanel qasrPhonesPanel" id="phones">
    <div className="qasrPanelHead"><div><h2>مدیریت گوشی‌ها</h2><small>کاتالوگ گوشی‌ها، تصاویر و قیمت از ترب</small></div><div className="qasrPhoneActions"><input value={sourceModel} onChange={e=>setSourceModel(e.target.value)} placeholder="جستجوی مدل یا برند..."/><button className="qasrIconBtn" onClick={syncLatestCatalog} disabled={latestBusy} title="دریافت کاتالوگ ترب"><RefreshCw size={16}/></button><button className="qasrGetAllButton" onClick={syncLatestCatalog} disabled={latestBusy}><DownloadCloud size={15}/>{latestBusy?"در حال دریافت کاتالوگ ترب...":"دریافت مدل‌های گوشی از فهرست بازار"}</button></div></div>
    <div className="qasrPhoneTable"><div className="qasrPhoneHead"><span>وضعیت</span><span>رشد</span><span>قیمت نهایی</span><span>قیمت بازار</span><span>برند</span><span>مدل</span><span>تصویر</span></div>
    {visibleQueue.filter(x=>!sourceModel||((x.brand+" "+x.model).toLowerCase().includes(sourceModel.toLowerCase()))).slice(0,120).map(x=><button className="qasrPhoneLine" key={x.id} onClick={()=>openDevice(x)}><span className="qasrOn"><i/>فعال</span><span className="qasrGrowth">—</span><b>{x.marketPriceToman?money(calculateDisplayPrice(x.marketPriceToman,rules.find(r=>r.brand===x.brand)||{})):"—"}</b><strong>{x.marketPriceToman?money(x.marketPriceToman):"—"}</strong><span className="qasrBrandName">{x.brand}</span><span className="qasrModelName">{x.model}<small>{x.variant||"ظرفیت نامشخص"}</small></span><span className="qasrPhoneThumb">{x.imageUrl?<img src={x.imageUrl} alt=""/>:<Smartphone size={19}/>}</span></button>)}
    {!visibleQueue.length&&<div className="qasrNoRows">هنوز مدلی دریافت نشده است. دریافت کاتالوگ گوشی از ترب را اجرا کنید.</div>}
    </div>
    <div className="qasrPanelFoot"><span>{money(visibleQueue.length)} مدل در فهرست</span><button onClick={syncLatestCatalog} disabled={latestBusy}><RefreshCw size={14}/>{latestBusy?"در حال دریافت...":"دریافت مجدد کاتالوگ"}</button></div>{latestSummary&&<div className="qasrSyncMessage">{latestSummary}</div>}
   </section>
   <aside className="qasrRightStack">
    <section className="qasrPanel qasrAdPanel" id="ads"><div className="qasrPanelHead"><div><h2>مدیریت تبلیغات و بنرها</h2><small>پیش‌نمایش بنر تبلیغاتی</small></div><Megaphone/></div><div className="qasrAdArtwork"><div className="adPhones"><i/><i/><i/></div><div><b>همه اینها به صورت</b><strong>نقد و اقساط</strong><em>در قصر موبایل</em></div><Crown size={24}/></div><button className="qasrWideButton" onClick={()=>{const text=window.prompt("متن بنر تبلیغاتی را وارد کنید:","همه اینها به صورت نقد و اقساط در قصر موبایل");if(text!==null){setSourceMessage("متن پیشنهادی بنر: "+text);document.getElementById("phones")?.scrollIntoView({behavior:"smooth"});}}}>ویرایش متن بنر <ExternalLink size={14}/></button></section>
    <section className="qasrPanel qasrTickerSettings" id="tvsettings"><div className="qasrPanelHead"><div><h2>تنظیمات نوار قیمت</h2><small>نمایش روی تلویزیون</small></div><Zap size={19}/></div><label>سرعت حرکت<select defaultValue="normal"><option value="slow">آهسته</option><option value="normal">معمولی</option><option value="fast">سریع</option></select></label><label>نمایش<select defaultValue="all"><option value="all">همه برندها</option>{rules.map(r=><option key={r.brand}>{r.brand}</option>)}</select></label><label className="qasrToggleRow">نمایش نمودار کوچک<input type="checkbox" defaultChecked/></label><button className="qasrSave" onClick={()=>persist(rules,queue)}><Check size={14}/> ذخیره تنظیمات</button></section>
   </aside>
  </div>
  <footer className="qasrBottomTicker"><Activity size={21}/><span>آخرین اخبار:</span><b>مدل و قیمت از ترب دریافت می‌شود؛ تصاویر مدل از دیجی‌کالا</b><i>|</i><b>قیمت نهایی با سود تنظیم‌شده برند محاسبه می‌شود</b><strong>Qasr TV ◀</strong></footer>
 </div>
 {deviceInfo&&<div className="qasrDeviceOverlay" onClick={()=>setDeviceInfo(null)}><section className="qasrDeviceModal" onClick={e=>e.stopPropagation()}><button className="qasrCloseDevice" onClick={()=>setDeviceInfo(null)}>×</button><div className="qasrDeviceImage">{deviceInfo.image?<img src={deviceInfo.image} alt={deviceInfo.name}/>:<Smartphone size={70}/>}</div><div className="qasrDeviceDetails"><small>QASR DEVICE PROFILE</small><h2>{deviceInfo.name}</h2><p>{deviceInfo.variant||"نسخه‌های مختلف"}</p><strong>{deviceInfo.price?money(calculateDisplayPrice(deviceInfo.price,rules.find(r=>r.brand===deviceInfo.brand)||{}))+" تومان":"—"}</strong><div className="qasrSpecGrid">{Object.entries(deviceInfo.specifications||{}).map(([k,v])=><div key={k}><small>{k}</small><b>{String(v)}</b></div>)}</div>{deviceBusy&&<p>در حال دریافت عکس و مشخصات...</p>}{deviceError&&<div className="qasrSyncMessage">{deviceError}</div>}</div></section></div>}
 </main>;
}
