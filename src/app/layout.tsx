import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "SURPRIZOH | Make Their Moment Unforgettable",
  description:
    "Display personalized photos, videos, birthday wishes, anniversary messages, and proposals on cinema theatre screens and shopping mall digital displays across India.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased text-slate-100 selection:bg-purple-500/30 selection:text-white">
        <Navbar />
        <main className="min-h-screen pt-16">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
