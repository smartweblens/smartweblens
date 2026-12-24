import BlogIndexClient from "@/components/BlogIndexClient";

export const metadata = {
  title: "Blog | Smart Web Lens",
  description: "Tips, guides, and insights on web development, mobile apps, SEO, design trends, and business growth from Smart Web Lens.",
  alternates: {
    canonical: "https://www.smartweblens.in/blog",
  },
  openGraph: {
    title: "Blog | Smart Web Lens",
    description: "Tips, guides, and insights on web development, mobile apps, SEO, design trends, and business growth.",
    url: "https://www.smartweblens.in/blog",
    type: "website",
  },
};

export default function BlogIndexPage() {
  return <BlogIndexClient />;
}
