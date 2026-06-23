import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Portofolio - Full Stack & AI Automation Developer",
  description:
    "Full Stack & AI Automation Developer. Saya bukan developer terbaik, tapi saya believe kemampuan itu dibangun dari rasa penasaran, konsistensi, dan kemauan untuk terus belajar.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="text-white bg-[url(/background.jpg)] bg-cover bg-center bg-no-repeat bg-fixed min-h-screen">
        {children}
      </body>
    </html>
  );
}
