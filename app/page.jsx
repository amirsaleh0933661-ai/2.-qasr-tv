"use client";
import { useEffect, useState } from "react";
import { Activity, Smartphone, TrendingUp, TrendingDown, Wifi, Clock3, Search, Settings2 } from "lucide-react";
import Link from "next/link";
import { calculateDisplayPrice } from "../lib/pricing";

const initial = [];
const toman = n => new Intl.NumberFormat("fa-IR").format(n) + " تومان";
export default function Home(){
 const [items,setItems]=useState(initial),[usd,setUsd]=useState(null),[updated,setUpdated]=useState("—"),[q,setQ]=useState(""),[tab,setTab]=useState("همه");
 useEffect(()=>{fetch("/api/market").then(r=>r.json()).then(d=>{if(d.price)setUsd(d.price);if(d.updated)setUpdated(new Date(d.updated).toLocaleTimeString("fa-IR"));}).catch(()=>{});const applyState=(queue,rules)=>{const approved=(Array.isArray(queue)?queue:[]).filter(x=>x.status==="approved"&&Number(x.marketPriceToman)>0);if(approved.length){setItems(approved.map(x=>{const rule=(Array.isArray(rules)?rules:[]).find(r=>r.brand===x.brand)||{};return {brand:x.brand,model:x.model,memory:x.variant||"—",price:calculateDisplayPrice(x.marketPriceToman,rule),change:0,tag:"تأییدشده",source:x.source||"منبع بازار",specifications:x.specifications||{}};}));}else setItems([])};(async()=>{try{const response=await fetch("/api/state",{cache:"no-store"});const data=await response.json();if(!response.ok||!data.ok)throw new Error("database unavailable");applyState(data.state?.queue,data.state?.rules);}catch{try{const queue=JSON.parse(localStorage.getItem("qasr-tv-queue")||"[]");const rules=JSON.parse(localStorage.getItem("qasr-tv-rules")||"[]");applyState(queue,rules)}catch{}}})();},[]);
 const brands=["همه",...new Set(items.map(x=>x.brand))];
 const shown=items.filter(x=>(tab==="همه"||x.brand===tab)&&((x.model+" "+x.brand).toLowerCase().includes(q.toLowerCase())));
 return <main className="shell">
  <header className="top"><div className="brand"><div className="logo">Q</div><div><b>QASR <em>TV</em></b><small>SMART MOBILE MARKET</small></div></div><div className="live"><span/> بازار زنده <span className="muted">● اتصال آنلاین</span></div><div className="time"><Link href="/manage" className="manageLink"><Settings2 size={15}/> مدیریت</Link><Clock3 size={16}/> {new Date().toLocaleDateString("fa-IR")}</div></header>
  <section className="hero"><div><div className="eyebrow"><Activity size={15}/> MARKET OVERVIEW / IRAN</div><h1>نبض بازار <span>موبایل</span></h1><p>رصد هوشمند قیمت‌ها، تغییرات بازار و تازه‌ترین مدل‌ها</p></div><div className="heroMark">Q<span>TV</span></div></section>
  <section className="stats">
   <div className="stat"><label>شاخص بازار موبایل</label><strong>۲,۴۸۶.۳ <small className="up">▲ ۱.۲٪</small></strong><span>برآورد تغییرات امروز</span></div>
   <div className="stat"><label>نرخ دلار آزاد</label><strong>{usd? new Intl.NumberFormat("fa-IR").format(usd)+" تومان":"در انتظار داده"}</strong><span>آخرین بروزرسانی: {updated}</span></div>
   <div className="stat"><label>مدل‌های تحت رصد</label><strong>{items.length.toLocaleString("fa-IR")} <small>مدل</small></strong><span>مدل‌های تأییدشده در پایگاه داده</span></div>
   <div className="stat"><label>وضعیت سامانه</label><strong className="up">فعال <Wifi size={19}/></strong><span>نمایشگر بازار قصر</span></div>
  </section>
  <section className="marketHead"><div><div className="eyebrow">PRICE TRACKER</div><h2>تابلوی قیمت روز <small className="demoLabel">فقط مدل‌های تأییدشده · منبع و زمان دریافت در مدیریت</small></h2></div><div className="search"><Search size={17}/><input placeholder="جستجوی مدل یا برند..." value={q} onChange={e=>setQ(e.target.value)}/></div></section>
  <nav className="tabs">{brands.map(b=><button className={tab===b?"selected":""} onClick={()=>setTab(b)} key={b}>{b}</button>)}</nav>
  <section className="tableWrap"><table><thead><tr><th>ردیف</th><th>برند / مدل</th><th>پیکربندی</th><th>قیمت نمایشی</th><th>تغییرات</th><th>وضعیت</th></tr></thead><tbody>{shown.length?shown.map((x,i)=><tr key={x.model}><td className="dim">{String(i+1).padStart(2,"0")}</td><td><div className="phone"><div className="phoneIcon"><Smartphone size={20}/></div><div><b>{x.model}</b><small>{x.brand}</small>{x.specifications&&Object.keys(x.specifications).length>0&&<details className="publicSpecs"><summary>مشخصات فنی</summary><div>{Object.entries(x.specifications).map(([k,v])=><span key={k}><b>{k}:</b> {String(v)}</span>)}</div></details>}</div></div></td><td>{x.memory}</td><td className="price">{toman(x.price)}</td><td className={x.change>=0?"up":"down"}>{x.change>=0?<TrendingUp size={16}/>:<TrendingDown size={16}/>} {Math.abs(x.change).toLocaleString("fa-IR")}٪</td><td><span className="pill">{x.tag}</span></td></tr>):<tr><td colSpan="6" className="dim">{items.length===0?"هنوز مدل تأییدشده‌ای برای نمایش وجود ندارد. فهرست مدل‌های روز را از پنل مدیریت همگام‌سازی و تأیید کنید.":"مدلی با این جست‌وجو پیدا نشد."}</td></tr>}</tbody></table></section>
  <footer><span>QASR MOBILE · SMART MARKET DISPLAY</span><span><Settings2 size={14}/> مدل‌ها و قیمت‌ها از پایگاه داده مرکزی قصر خوانده می‌شوند.</span></footer>
 </main>
}