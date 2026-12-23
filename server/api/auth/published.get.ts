import { defineEventHandler } from 'h3'
import { getSessionUser } from '~/server/utils/authSession'
import { readCommunityItineraries } from '~/server/utils/communityStore'

// 我公開分享過的行程（只回自己的，給「我的行程」與規劃器下架用）
export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  if (!user) return { published: [] }
  const list = await readCommunityItineraries(event)
  return {
    published: list
      .filter((item) => item.ownerUserId === user.sub)
      .map((item) => ({
        slug: item.slug,
        title: item.title,
        authorName: item.authorName || '',
        travelStyle: item.travelStyle || '',
        sourcePlannerId: item.sourcePlannerId || '',
        publishedAt: item.publishedAt || '',
        updatedAt: item.updatedAt || '',
      })),
  }
})
