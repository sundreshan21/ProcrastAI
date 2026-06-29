import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAFAFA",
};

export const metadata: Metadata = {
  title: "ProcrastAI — Your AI-Powered Last-Minute Life Saver",
  description:
    "ProcrastAI is an AI-powered productivity companion that helps you crush deadlines, plan smarter, and stop procrastinating — powered by Gemini AI.",
  icons: {
    icon: "/icon.svg",
  },
  openGraph: {
    title: "ProcrastAI — Your AI-Powered Last-Minute Life Saver",
    description:
      "Tell ProcrastAI what's due and it'll plan your week — powered by Gemini AI.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
