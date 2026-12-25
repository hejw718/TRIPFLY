import { getAllPublicItineraries } from '~/server/utils/communityStore'
import { CITY_GUIDES } from '~/data/guides'
import { allPoolPlaces, poolCities } from '~/utils/poolBrowse'

// 自動生成標準 sitemap.xml（使用正式網域，包含站方精選、旅人公開投稿與城市交通指南）
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const siteUrl = String(config.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')
  const allItineraries = await getAllPublicItineraries(event)

  const latestItineraryDate =
    allItineraries
      .map((item) => item.publishedAt || item.updatedAt)
      .filter(Boolean)
      .sort()
      .at(-1) || '2026-12-10'

  const staticUrls = [
    { loc: `${siteUrl}/`, lastmod: latestItineraryDate.slice(0, 10), priority: '1.0' },
    { loc: `${siteUrl}/guides`, lastmod: '2026-12-11', priority: '0.9' },
    {
      loc: `${siteUrl}/itinerary`,
      lastmod: latestItineraryDate.slice(0, 10),
      priority: '0.9'
    },
    { loc: `${siteUrl}/privacy`, lastmod: '2026-12-12', priority: '0.3' },
    { loc: `${siteUrl}/terms`, lastmod: '2026-12-12', priority: '0.3' }
  ]

  const itineraryUrls = allItineraries.map((item) => ({
    loc: `${siteUrl}/itinerary/${item.slug}`,
    lastmod: item.updatedAt,
    priority: item.isCommunity ? '0.8' : '0.9'
  }))

  const guideUrls = CITY_GUIDES.map((guide) => ({
    loc: `${siteUrl}/guides/${guide.citySlug}`,
    lastmod: '2026-12-10',
    priority: '0.85'
  }))

  const poolCityList = poolCities(allPoolPlaces())
  const poolUrls = [
    {
      loc: `${siteUrl}/pool`,
      lastmod: poolCityList.map((c) => c.latestCheckedAt).sort().at(-1) || '2026-12-10',
      priority: '0.8'
    },
    ...poolCityList.map((city) => ({
      loc: `${siteUrl}/pool/${city.slug}`,
      lastmod: city.latestCheckedAt || '2026-12-10',
      priority: '0.75'
    }))
  ]

  const allUrls = [...staticUrls, ...itineraryUrls, ...guideUrls, ...poolUrls]

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls
  .map(
    (entry) => `  <url>
    <loc>${entry.loc}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <priority>${entry.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`

  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return xml
})
