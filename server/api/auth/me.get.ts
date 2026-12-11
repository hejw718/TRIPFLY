import { defineEventHandler } from 'h3'
import {
  getGoogleAuthEnv,
  getSessionUser,
  getUserTripRecords,
} from '~/server/utils/authSession'

export default defineEventHandler(async (event) => {
  const { configured } = getGoogleAuthEnv(event)
  const user = await getSessionUser(event)
  if (!user) {
    return {
      configured,
      user: null,
      trips: [],
    }
  }
  const trips = await getUserTripRecords(event, user.sub)
  return {
    configured,
    user,
    trips,
  }
})
