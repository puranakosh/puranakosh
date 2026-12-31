import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://staging.puranakosh.in';
const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'https://api-staging.puranakosh.in'
).replace(/\/+$/, '');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SITE_URL}/explore`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/map`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.6 },
  ];

  try {
    const res = await fetch(`${API_BASE}/sites?limit=1000`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return staticRoutes;
    const data = (await res.json()) as { results?: Array<{ slug: string }> };
    const siteRoutes: MetadataRoute.Sitemap = (data.results ?? []).map((s) => ({
      url: `${SITE_URL}/sites/${s.slug}`,
      changeFrequency: 'weekly',
      priority: 0.8,
    }));
    return [...staticRoutes, ...siteRoutes];
  } catch {
    return staticRoutes;
  }
}
