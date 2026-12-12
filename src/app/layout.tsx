import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BARTOSH Photography & Film — CRM",
  description:
    "Персональна CRM-система, календар зйомок та фінансовий облік для BARTOSH Photography & Film (Bonn · Köln · NRW)",
  appleWebApp: {
    capable: true,
    title: "BARTOSH",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF8F5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uk" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var p=window.location.pathname||'';if(p.startsWith('/s/brief')){document.documentElement.classList.remove('dark');}else{var t=localStorage.getItem('photoflow-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
