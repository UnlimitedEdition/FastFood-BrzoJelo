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
    <html lang="sr" className="h-full antialiased">
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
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
