import { Providers } from "@data-projects/ui";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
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

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://housing.joaog.site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Housing",
    template: "%s | Housing",
  },
  description:
    "Radar analítico de locação residencial em BH, Campinas e RJ: bairros ponderados, calibrador de pesos em tempo real e auditoria matemática de imóveis.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Housing",
    title: "Housing",
    description:
      "Explore rankings dinâmicos de bairros e milhares de imóveis em BH, Campinas e RJ com pesos ajustáveis e justificativas matemáticas.",
  },
  robots: {
    index: false,
    follow: false,
  },
  appleWebApp: {
    capable: true,
    title: "Housing",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1a1d" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Card thumbnails come straight from the portals' CDNs (already 1-year cacheable). */}
        <link rel="preconnect" href="https://www.quintoandar.com.br" />
        <link rel="preconnect" href="https://resizedimgs.zapimoveis.com.br" />
        <link rel="dns-prefetch" href="https://resizedimgs.vivareal.com" />
        <link rel="dns-prefetch" href="https://imgbr.imovelwebcdn.com" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased min-h-dvh`}
      >
        <Providers posthogApiKey={process.env.NEXT_PUBLIC_POSTHOG_KEY}>
          <main
            id="main-content"
            className="mx-auto w-full max-w-[1640px] px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+5rem)] sm:px-6 sm:pt-5 sm:pb-20"
          >
            {children}
          </main>
        </Providers>
        <SpeedInsights />
      </body>
    </html>
  );
}
