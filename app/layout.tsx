import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Codivaro Pharmacy, DRAP 2026 Serialized Dispensing Hub",
  description: "Pharmacy-side DRAP S.R.O. 963(I)/2026 serialized dispensing hub. GS1 DataMatrix verification, FEFO, duplicate serial blocking, recall and quarantine, immutable audit log.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('codivaro-theme');if(t==='dark'){document.documentElement.classList.add('dark')}}catch(e){}})();",
          }}
        />
        {children}
      </body>
    </html>
  );
}
