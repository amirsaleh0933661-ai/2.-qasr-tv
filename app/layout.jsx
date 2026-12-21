import "./globals.css";
export const metadata = { title: "Qasr TV | بازار هوشمند موبایل", description: "نمایشگر هوشمند بازار موبایل قصر" };
export default function RootLayout({ children }) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}