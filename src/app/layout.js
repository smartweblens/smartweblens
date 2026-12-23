import "./globals.css";

export const metadata = {
  title: "Smart Web Lens | Website Ready in 5 Days That Grows Your Business",
  description: "We build fast, modern, and affordable websites and Android apps that give your business a premium digital presence and real growth — at an unbeatable price.",
  alternates: {
    canonical: "https://www.smartweblens.in/",
  },
  openGraph: {
    title: "Smart Web Lens | Website Ready in 5 Days That Grows Your Business",
    description: "We build fast, modern, and affordable websites and Android apps that give your business a premium digital presence and real growth — at an unbeatable price.",
    url: "https://www.smartweblens.in/",
    siteName: "Smart Web Lens",
    images: [
      {
        url: "/swl2.PNG",
        width: 1200,
        height: 630,
        alt: "Smart Web Lens Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Smart Web Lens | Website Ready in 5 Days That Grows Your Business",
    description: "We build fast, modern, and affordable websites and Android apps that give your business a premium digital presence and real growth — at an unbeatable price.",
    images: ["/swl2.PNG"],
  },
  icons: {
    icon: "/swl2.PNG",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}


