import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { JobProvider } from "@/contexts/JobContext";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Design Studio",
  description: "A modern prototyping environment for interactive design experiments",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} font-sans antialiased`}
      >
        <JobProvider>
          {children}
        </JobProvider>
      </body>
    </html>
  );
}
