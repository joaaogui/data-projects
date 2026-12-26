import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Kingshot Account | Field Report",
  description: "A private, read-only Kingshot player profile dashboard.",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#f3ede1",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to account report</a>
        {children}
      </body>
    </html>
  );
}
