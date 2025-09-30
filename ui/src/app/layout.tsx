import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import AuthenticatedApiProvider from "@/components/AuthenticatedApiProvider";
import ClientHeader from "@/components/ClientHeader";
import { MasqueradeProvider } from "@/components/MasqueradeProvider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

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
    <ClerkProvider waitlistUrl="/waitlist">
      <html lang="en">
        <body
          className={`${inter.variable} font-sans antialiased`}
        >
          <AuthenticatedApiProvider>
            <MasqueradeProvider>
              <ClientHeader />
              {children}
            </MasqueradeProvider>
          </AuthenticatedApiProvider>
          <Toaster />
        </body>
      </html>
    </ClerkProvider>
  );
}
