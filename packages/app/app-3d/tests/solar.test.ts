import assert from 'node:assert/strict'
import {walkProfile} from 'current-apartments'
import {sunPosition} from '../tour'
const sun=(day:Date,minute:number,bearing:number)=>sunPosition(day,minute,bearing,walkProfile.tour.sun!)
const summer = new Date('2026-06-21')
const noon = sun(summer,810,11)
const winter = sun(new Date('2026-12-21'),810,11)
assert(Math.abs(noon.azimuth-180)<2 && Math.abs(noon.altitude-58.4)<1)
assert(Math.abs(winter.altitude-11.5)<1 && sun(summer,0,11).altitude<0)
const morning = sun(summer,360,11)
const evening = sun(summer,1140,11)
assert(morning.altitude>0 && morning.direction[2]>0 && morning.direction[0]<0)
assert(evening.altitude>0 && evening.direction[0]>0)
assert(Math.abs(Math.hypot(...evening.direction)-1)<1e-9)
assert(Math.abs(sun(summer,810,101).direction[0]-noon.direction[2])<1e-9)

// Луч через центр окна гостиной на высоте 1,60 м, без учёта мебели.
const [x,y,z]=evening.direction
assert(Math.abs(-1.6*x/y-3.72)<.03)
assert(Math.abs(-1.6*z/y+.19)<.03)
assert(Math.abs(sun(summer,350,11).azimuth-56.8)<.2)

// sun-01…03, местное время. Уклон верхней границы на стене и направление полосы на полу.
const photos=sun(new Date('2026-09-23'),18*60+38,11)
const [dx,dy,dz]=photos.direction
assert(Math.abs(photos.azimuth-261.15)<.1 && Math.abs(photos.altitude-6.05)<.1)
assert(dx>0 && Math.abs(dy/dx+.112)<.01 && Math.abs(dz/dx+.35)<.04)
