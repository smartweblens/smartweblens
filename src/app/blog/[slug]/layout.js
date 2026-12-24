import { blogPosts } from "../../../data/blog-posts";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);
  const url = `https://www.smartweblens.in/blog/${slug}`;

  if (!post) {
    return {
      title: "Blog Article | Smart Web Lens",
      alternates: {
        canonical: url,
      },
    };
  }

  return {
    title: `${post.title} | Smart Web Lens`,
    description: post.excerpt,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      url,
      type: "article",
    },
  };
}

export default function BlogSlugLayout({ children }) {
  return children;
}
