import "../swladmin/dashboard/dashboard.css";

export const metadata = {
  title: "Team Workspace | SmartWebLens",
  description: "Employee & Intern workspace portal.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function TeamPortalLayout({ children }) {
  return <>{children}</>;
}

