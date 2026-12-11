import { defineEventHandler } from 'h3'
import {
  getGoogleAuthEnv,
  getSessionUser,
  getUserNickname,
  getUserTripRecords,
} from '~/server/utils/authSession'

export default defineEventHandler(async (event) => {
  const { configured } = getGoogleAuthEnv(event)
  const user = await getSessionUser(event)
  if (!user) {
    return {
      configured,
      user: null,
      nickname: '',
      trips: [],
    }
  }
  const [trips, nickname] = await Promise.all([
    getUserTripRecords(event, user.sub),
    getUserNickname(event, user.sub),
  ])
  return {
    configured,
    user,
    nickname,
    trips,
  }
})
