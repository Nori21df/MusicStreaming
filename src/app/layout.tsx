import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Player } from "@/components/Player";

export const metadata: Metadata = {
  title: "Sonata — Your Music",
  description: "A self-hosted music streaming app for your local library.",
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen">
        <Providers>
          {/* Bottom padding leaves room for the fixed player bar. */}
          <div className="pb-28 md:pb-24">{children}</div>
          <Player />
        </Providers>
      </body>
    </html>
  );
}
