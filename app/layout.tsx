import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "Portfolio Tracker",
  description: "Track stocks and crypto with live prices and profit and loss. Try the demo account in one click.",
  metadataBase: new URL("https://portfolio-tracker-08nn.onrender.com"),
  icons: { icon: "/icon.svg" },
  openGraph: { type: "website", title: "Portfolio Tracker", description: "Live portfolio value, profit and loss, and allocation.", images: [{ url: "/preview.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
