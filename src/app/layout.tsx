import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { themeScript } from "@/ui/theme-script";
import "./globals.css";

const archivo = localFont({
  src: "../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const metadata: Metadata = {
  title: { default: "Shelfwright: made-to-measure shelving", template: "%s | Shelfwright" },
  description: "Design shelving to the millimetre in 3D, see what it costs and why, and get the cut list.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#d9d7dd" },
    { media: "(prefers-color-scheme: dark)", color: "#26232b" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script below may set data-theme before React takes over.
    <html lang="en" className={archivo.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
