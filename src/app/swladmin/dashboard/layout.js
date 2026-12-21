import "./dashboard.css";

export const metadata = {
  title: "SWL Control Center | SmartWebLens",
  description: "Private administrative workspace.",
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

export default function SwlAdminDashboardLayout({ children }) {
  return <>{children}</>;
}

