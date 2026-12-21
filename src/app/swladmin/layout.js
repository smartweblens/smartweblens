import "./swladmin.css";

export const metadata = {
  title: "SWL Admin Portal | SmartWebLens",
  description: "Restricted administrative access portal.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function SwlAdminLayout({ children }) {
  return <>{children}</>;
}

