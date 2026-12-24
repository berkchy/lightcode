import type { Metadata } from "next";
import localFont from "next/font/local";
import { Roboto_Mono } from "next/font/google";
import { Header } from "@/components/Header";
import { PageTransition } from "@/components/PageTransition";
import "./globals.css";

const googleSans = localFont({
  src: [
    {
      path: "./fonts/googlesans-regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/googlesans-medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/googlesans-bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-google-sans",
  display: "swap",
});

const robotoMono = Roboto_Mono({
  subsets: ["latin"],
  variable: "--font-code",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://xlightcode.vercel.app"),
  title: "Lightcode — BDScript kod paylaşımı",
  description:
    "BDScript kodlarını paylaş, kopyala, indir.",
  icons: {
    icon: "/logo.webp",
    apple: "/logo.png",
  },
  openGraph: {
    title: "Lightcode A.Ş.",
    description:
      "Kodunun tek değer gördüğü yer. BDScript kodlarını paylaş, kopyala, indir.",
    images: ["/logo.webp"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" className={`${googleSans.variable} ${robotoMono.variable}`}>
      <body className="min-h-screen bg-background font-sans text-on-surface">
        <Header />
        <main className="mx-auto w-full max-w-6xl px-4 pb-12 pt-6 md:pb-16">
          <PageTransition>{children}</PageTransition>
        </main>
        <footer className="hidden border-t border-outline-variant/50 py-6 md:block">
          <p className="mx-auto w-full max-w-6xl px-4 text-center text-sm text-on-surface-variant">
            Lightcode · BDScript kod paylaşımı
          </p>
        </footer>
      </body>
    </html>
  );
}
