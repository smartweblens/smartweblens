import "./globals.css";

export const metadata = {
  metadataBase: new URL("https://smartweblens.in"),
  title: "Smart Web Lens | Website & App Development Company in Patna & India",
  description: "Smart Web Lens builds fast, SEO-ready websites, Android/iOS apps, e-commerce stores, and custom software in Patna, Bihar and across India — ready in 5 days starting at ₹9,999.",
  keywords: [
    "website development company in Patna",
    "best web development company Patna Bihar",
    "mobile app development company Patna",
    "affordable website development company India",
    "custom software development company Patna",
    "ecommerce website development Patna",
    "Smart Web Lens",
    "SmartWebLens",
  ],
  authors: [{ name: "Smart Web Lens", url: "https://smartweblens.in" }],
  creator: "Smart Web Lens",
  publisher: "Smart Web Lens",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "Smart Web Lens | Website Ready in 5 Days That Grows Your Business",
    description: "We build fast, modern, and affordable websites and Android apps in Patna & across India — ready in 5 days with SEO, hosting, domain & SSL.",
    url: "https://smartweblens.in/",
    siteName: "Smart Web Lens",
    images: [
      {
        url: "/swl2.PNG",
        width: 1200,
        height: 630,
        alt: "Smart Web Lens Logo",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Smart Web Lens | Website & App Development Company in Patna & India",
    description: "Fast, modern, and affordable websites, Android apps, and custom software in Patna & across India — delivered in 5 days.",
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


