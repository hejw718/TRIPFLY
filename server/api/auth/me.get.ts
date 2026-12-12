import { defineEventHandler } from 'h3'
import {
  getGoogleAuthEnv,
  getSessionUser,
  getUserNickname,
  getUserTripRecords,
  applyPendingTripClaims,
} from '~/server/utils/authSession'
import { isAdminUser } from '~/server/utils/adminModeration'

export default defineEventHandler(async (event) => {
  const { configured } = getGoogleAuthEnv(event)
  const user = await getSessionUser(event)
  if (!user) {
    return {
      configured,
      user: null,
      nickname: '',
      trips: [],
      isAdmin: false,
    }
  }
  await applyPendingTripClaims(event, user).catch(() => {})
  const [trips, nickname] = await Promise.all([
    getUserTripRecords(event, user.sub),
    getUserNickname(event, user.sub),
  ])
  return {
    configured,
    user,
    nickname,
    trips,
    isAdmin: isAdminUser(event, user),
  }
})
