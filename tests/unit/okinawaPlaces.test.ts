import { describe, expect, it } from 'vitest'
import { getPlaceById } from '~/data/places'
const IDS=['okinawa-manmaru','okinawa-hamaya','okinawa-mochi-tokeshi','okinawa-blueseal-av','okinawa-hamanoya','okinawa-mayonaka','okinawa-potama','okinawa-nakamoto','okinawa-shimaneko','okinawa-minatogawa','okinawa-torikizoku','okinawa-aw','okinawa-kouri-shrimp','okinawa-ginji','okinawa-miyazato-soba','okinawa-sinmay','okinawa-motobu-farm','okinawa-camel','okinawa-heart-rock']
describe('沖繩補池 2026-12-23',()=>{
 it('19家都在沖繩、座標合理、已查證',()=>{for(const id of IDS){const p=getPlaceById(id);expect(p,id).toBeTruthy();expect(p!.cityId).toBe('okinawa');expect(p!.lat).toBeGreaterThan(26);expect(p!.lat).toBeLessThan(26.8);expect(p!.lng).toBeGreaterThan(127.6);expect(p!.lng).toBeLessThan(128.1);expect(p!.checkedAt).toBe('2026-12-23');expect(p!.localAddress).toContain('沖縄')}})
 it('甜點不進正餐池',()=>{for(const id of ['okinawa-mochi-tokeshi','okinawa-blueseal-av','okinawa-mayonaka','okinawa-shimaneko','okinawa-sinmay'])expect(getPlaceById(id)!.category).toBe('景點')})
})
