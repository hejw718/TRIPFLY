import { requireAdmin, readBlockedNicknames } from '~/server/utils/adminModeration'
import { readCommunityItineraries } from '~/server/utils/communityStore'
import { hasEditorialFaqs } from '~/utils/editorialItinerary'

// 管理員後台：全部旅人投稿（含已隱藏）＋封鎖暱稱名單
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setResponseHeader(event, 'cache-control', 'no-store')
  const [list, blockedNicknames] = await Promise.all([
    readCommunityItineraries(event),
    readBlockedNicknames(event),
  ])
  return {
    itineraries: list.map((item) => ({
      slug: item.slug,
      title: item.title,
      authorName: item.authorName || '',
      cityName: item.cityName,
      daysCount: item.daysCount,
      travelStyle: item.travelStyle || '',
      publishedAt: item.publishedAt || '',
      updatedAt: item.updatedAt,
      hidden: Boolean(item.hidden),
      hasOwner: Boolean(item.ownerUserId),
      editorial: Boolean(item.editorial),
      routeKind: item.routeKind || null,
      authorBio: item.authorBio || '',
      faqs: hasEditorialFaqs(item.faqs) ? item.faqs : [],
      coverImageUrl: item.coverImageUrl || '',
    })),
    blockedNicknames,
  }
})
