import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Panorama GreenPlat",
  description: "Painel interativo Panorama 2026 da GreenPlat",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="stylesheet" href="/assets/styles.css" />
        <meta property="og:title" content="Panorama GreenPlat" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>{children}</body>
    </html>
  );
}
