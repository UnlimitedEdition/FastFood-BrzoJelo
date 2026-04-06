import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaInstall from "@/components/pwa-install";
import { ToastProvider } from "@/components/toast";

export const metadata: Metadata = {
  title: "BrzoJelo — Brza hrana, brza narudžbina",
  description: "Naruči hranu brzo i lako putem QR koda",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BrzoJelo",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#f97316",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="sr" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        {/* Inline theme script - prevents flash of wrong theme. Static string, no user input - safe from XSS */}
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var t=localStorage.getItem('brzojelo-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme:dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}})()" }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ToastProvider>
          {children}
          <PwaInstall />
        </ToastProvider>
      </body>
    </html>
  );
}
