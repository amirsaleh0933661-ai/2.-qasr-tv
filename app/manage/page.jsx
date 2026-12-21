"use client";
import {useEffect,useState} from "react";
import {ArrowRight,Check,Plus,Save,Trash2,SlidersHorizontal,ClipboardCheck,Search,DownloadCloud,ExternalLink} from "lucide-react";
import Link from "next/link";
import {calculateDisplayPrice,normalizeCandidate} from "../../lib/pricing";

const starter=[{brand:"Samsung",percent:4,fixedToman:0,roundTo:100000},{brand:"Xiaomi",percent:4,fixedToman:0,roundTo:100000},{brand:"Apple",percent:3,fixedToman:0,roundTo:100000}];

function toEnglishDigits(value){return String(value??"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));}\n\nfunction findRecords(payload) {
  const found=[];
  const seen=new Set();
  const visit=(value)=>{
    if(!value) return;
    if(Array.isArray(value)){value.forEach(visit);return;}
    if(typeof value!=="object") return;
    const model=value.model??value.name??value.title??value.product_name??value.mobile_name;
    const price=value.price??value.amount??value.current_price??value.final_price??value.price_toman;
    const brand=value.brand??value.brand_name??value.manufacturer??"";
    if(model && typeof model==="string" && String(model).length>2){
      const key=[brand,model,value.variant??value.memory??"",price??""].join("|");
      if(!seen.has(key)){seen.add(key);found.push({brand:String(brand),model:String(model),variant:String(value.variant??value.memory??value.storage??""),priceToman:Number(toEnglishDigits(price??"").replace(/[^0-9.]/g,""))||null});}
    }
    Object.values(value).forEach(visit);
  };
  visit(payload);
  return found;
}

export default function Manage(){
 const [rules,setRules]=useState(starter),[queue,setQueue]=useState([]),[brand,setBrand]=useState(""),[percent,setPercent]=useState("4"),[fixed,setFixed]=useState("0"),[round,setRound]=useState("100000"),[model,setModel]=useState(""),[variant,setVariant]=useState(""),[price,setPrice]=useState(""),[newBrand,setNewBrand]=useState(""),[saved,setSaved]=useState(false);
 const [sourceModel,setSourceModel]=useState(""),[sourceBusy,setSourceBusy]=useState(false),[sourceMessage,setSourceMessage]=useState(""),[sourceResults,setSourceResults]=useState([]);
 useEffect(()=>{try{const r=JSON.parse(localStorage.getItem("qasr-tv-rules")||"null");const q=JSON.parse(localStorage.getItem("qasr-tv-queue")||"[]");if(r)setRules(r);setQueue(q)}catch{}},[]);
 const persist=(r=rules,q=queue)=>{localStorage.setItem("qasr-tv-rules",JSON.stringify(r));localStorage.setItem("qasr-tv-queue",JSON.stringify(q));setSaved(true);setTimeout(()=>setSaved(false),1800)};
 const activeRule=rules.find(x=>x.brand===brand)||{percent:0,fixedToman:0,roundTo:10000};
 const preview=calculateDisplayPrice(Number(price)||0,activeRule);
 function saveRule(){if(!brand)return;const next=[...rules.filter(x=>x.brand!==brand),{brand,percent:Number(percent),fixedToman:Number(fixed),roundTo:Number(round)}];setRules(next);persist(next,queue)}
 function addBrand(){const b=newBrand.trim();if(!b||rules.some(x=>x.brand.toLowerCase()===b.toLowerCase()))return;const next=[...rules,{brand:b,percent:0,fixedToman:0,roundTo:10000}];setRules(next);setNewBrand("");persist(next,queue)}
 function addCandidate(){try{const c=normalizeCandidate({brand,model,variant,priceToman:Number(price)},"manual");const next=[c,...queue];setQueue(next);persist(rules,next);setModel("");setVariant("");setPrice("")}catch(e){alert(e.message)}}
 async function searchFreeSource(){if(sourceModel.trim().length<2)return;setSourceBusy(true);setSourceMessage("");setSourceResults([]);try{const res=await fetch("/api/catalog?model="+encodeURIComponent(sourceModel.trim()));const json=await res.json();if(!res.ok||!json.ok)throw new Error(json.error||"خطا در دریافت اطلاعات");const rows=findRecords(json.data);setSourceResults(rows);setSourceMessage(rows.length?rows.length+" نتیجه از مجید API دریافت شد؛ قبل از نمایش باید بررسی و تأیید شوند.":"پاسخ منبع دریافت شد، اما ساختار داده قابل تبدیل خودکار نبود. اطلاعات خام را باید بررسی کنیم.");}catch(e){setSourceMessage(e.message||"دریافت اطلاعات ناموفق بود.")}finally{setSourceBusy(false)}}
 function importCandidate(x){try{const candidate=normalizeCandidate({brand:x.brand||brand||"نامشخص",model:x.model,variant:x.variant,priceToman:x.priceToman},"Majid API");const next=[candidate,...queue];setQueue(next);persist(rules,next);setSourceResults(old=>old.filter(y=>y!==x));setSourceMessage("مدل به صف بررسی اضافه شد؛ هنوز روی تابلو نمایش داده نمی‌شود.")}catch(e){setSourceMessage(e.message)}}
 function approve(id){const next=queue.map(x=>x.id===id?{...x,status:"approved"}:x);setQueue(next);persist(rules,next)}
 function remove(id){const next=queue.filter(x=>x.id!==id);setQueue(next);persist(rules,next)}
 return <main className="manage shell"><header className="top"><div><div className="eyebrow">QASR TV / CONTROL ROOM</div><h1>مرکز مدیریت بازار</h1></div><Link href="/" className="back"><ArrowRight size={16}/> بازگشت به تابلو</Link></header>
 <div className="notice">منبع جست‌وجوی مدل: مجید API (رایگان طبق مستندات منتشرشده). نتایج ابتدا وارد صف بررسی می‌شوند و بدون تأیید روی تابلو نمی‌روند. تنظیمات این نسخه فعلاً در همین مرورگر ذخیره می‌شوند.</div>
 <section className="panel sourcePanel"><h2><Search/> جست‌وجوی مدل از منبع رایگان <a href="https://majidapi.ir/doc/قیمت-موبایل" target="_blank" rel="noreferrer"><ExternalLink size={14}/> مستندات منبع</a></h2><div className="sourceSearch"><input value={sourceModel} onChange={e=>setSourceModel(e.target.value)} onKeyDown={e=>e.key==="Enter"&&searchFreeSource()} placeholder="مثلاً Galaxy A17 یا iPhone 16"/><button className="primary" disabled={sourceBusy||sourceModel.trim().length<2} onClick={searchFreeSource}><DownloadCloud size={16}/>{sourceBusy?"در حال دریافت...":"جست‌وجو در منبع رایگان"}</button></div>{sourceMessage&&<p className="sourceMessage">{sourceMessage}</p>}{sourceResults.map((x,i)=><div className="candidateRow" key={i}><div><b>{x.brand?x.brand+" ":""}{x.model}</b><small>{x.variant||"نسخه نامشخص"} · {x.priceToman?x.priceToman.toLocaleString("fa-IR")+" تومان":"قیمت در پاسخ مشخص نبود"}</small></div><button className="approve" onClick={()=>importCandidate(x)}><Plus size={15}/> افزودن به صف</button></div>)}</section>
 <section className="manageGrid"><div className="panel"><h2><SlidersHorizontal/> قانون قیمت‌گذاری برند</h2><label>انتخاب برند</label><select value={brand} onChange={e=>{setBrand(e.target.value);const r=rules.find(x=>x.brand===e.target.value);if(r){setPercent(String(r.percent));setFixed(String(r.fixedToman));setRound(String(r.roundTo))}}}><option value="">انتخاب کنید</option>{rules.map(r=><option key={r.brand}>{r.brand}</option>)}</select><div className="fields"><div><label>درصد سود پیشنهادی</label><input type="number" min="0" step=".1" value={percent} onChange={e=>setPercent(e.target.value)}/></div><div><label>مبلغ ثابت (تومان)</label><input type="number" min="0" value={fixed} onChange={e=>setFixed(e.target.value)}/></div><div><label>گرد کردن قیمت به</label><select value={round} onChange={e=>setRound(e.target.value)}><option value="10000">۱۰ هزار</option><option value="50000">۵۰ هزار</option><option value="100000">۱۰۰ هزار</option><option value="500000">۵۰۰ هزار</option><option value="1000000">۱ میلیون</option></select></div></div><label>قیمت بازار برای پیش‌نمایش (تومان)</label><input type="number" value={price} onChange={e=>setPrice(e.target.value)} placeholder="مثلاً ۵۰,۰۰۰,۰۰۰"/><div className="preview"><span>قیمت نمایشی محاسبه‌شده</span><strong>{preview.toLocaleString("fa-IR")} تومان</strong></div><button className="primary" disabled={!brand} onClick={saveRule}><Save size={16}/> ذخیره قانون برند</button></div>
 <div className="panel"><h2><Plus/> افزودن برند</h2><label>نام برند جدید</label><input value={newBrand} onChange={e=>setNewBrand(e.target.value)} placeholder="مثلاً Motorola"/><button className="secondary" onClick={addBrand}>افزودن برند</button><h3>قوانین ثبت‌شده</h3>{rules.map(r=><div className="rule" key={r.brand}><b>{r.brand}</b><span>{r.percent}٪ + {r.fixedToman.toLocaleString("fa-IR")} تومان</span></div>)}</div></section>
 <section className="panel queue"><h2><ClipboardCheck/> صف بررسی و تأیید مدل‌ها <small>{queue.filter(x=>x.status==="pending").length} در انتظار</small></h2><div className="fields candidate"><div><label>برند</label><select value={brand} onChange={e=>setBrand(e.target.value)}><option value="">انتخاب برند</option>{rules.map(r=><option key={r.brand}>{r.brand}</option>)}</select></div><div><label>مدل</label><input value={model} onChange={e=>setModel(e.target.value)} placeholder="نام مدل"/></div><div><label>حافظه / نسخه</label><input value={variant} onChange={e=>setVariant(e.target.value)} placeholder="8/256"/></div><div><label>قیمت بازار (تومان)</label><input type="number" value={price} onChange={e=>setPrice(e.target.value)} placeholder="اختیاری"/></div></div><button className="primary" onClick={addCandidate}>ثبت دستی در صف بررسی</button>
 {queue.length===0?<p className="empty">هنوز مدلی برای بررسی ثبت نشده است.</p>:queue.map(x=><div className="candidateRow" key={x.id}><div><b>{x.brand} {x.model}</b><small>{x.variant||"نسخه نامشخص"} · {x.marketPriceToman?x.marketPriceToman.toLocaleString("fa-IR")+" تومان":"بدون قیمت"} · منبع: {x.source||"دستی"} · {x.status==="approved"?"تأییدشده":"در انتظار بررسی"}</small></div><div className="actions">{x.status==="pending"&&<button className="approve" onClick={()=>approve(x.id)}><Check size={15}/> تأیید</button>}<button className="delete" onClick={()=>remove(x.id)}><Trash2 size={15}/></button></div></div>)}</section>
 <footer>قیمت نمایشی = قیمت بازار + درصد سود برند + مبلغ ثابت، سپس گرد کردن رو به بالا. این قانون فقط برای نمایش است و سود حسابداری Counter را تغییر نمی‌دهد.</footer>
 </main>
}