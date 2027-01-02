import type {SolarSite} from '../../../shared/walk'
// https://gml.noaa.gov/grad/solcalc/calcdetails.html
export function sunPosition(date: Date, minutes: number, bearing: number,site:SolarSite) {
  const degree = Math.PI/180
  const lat = site.lat*degree, lon = site.lon
  const {sin,cos,tan,asin} = Math
  // Юлианские столетия с полудня J2000, с переводом местного времени в UTC.
  const t = (date.getTime()/86400000 + (minutes-site.utcMinutes)/1440 - 10957.5)/36525
  const L = ((280.46646 + t*(36000.76983+.0003032*t))%360)*degree
  const M = (357.52911 + t*(35999.05029-.0001537*t))*degree
  const e = .016708634-t*(.000042037+.0000001267*t)
  const omega = (125.04-1934.136*t)*degree
  const tilt = (23.439291-.0130042*t+.00256*cos(omega))*degree
  const center = (1.914602-t*(.004817+.000014*t))*sin(M)
    +(.019993-.000101*t)*sin(2*M)+.000289*sin(3*M)
  const dec = asin(sin(tilt)*sin(L+(center-.00569-.00478*sin(omega))*degree))
  const y = tan(tilt/2)**2
  const eq = 4/degree*(y*sin(2*L)-2*e*sin(M)+4*e*y*sin(M)*cos(2*L)
    -.5*y*y*sin(4*L)-1.25*e*e*sin(2*M))
  const ha = ((minutes+eq+4*lon-site.utcMinutes)/4-180)*degree
  const geometric = asin(sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(ha))
  const h=geometric/degree, k=tan(geometric)
  const arcsec=h>5 ? 58.1/k-.07/k**3+.000086/k**5 :
    h>-.575 ? 1735+h*(-518.2+h*(103.4+h*(-12.79+h*.711))) : -20.772/k
  const altitude=geometric+arcsec/3600*degree
  const east = -cos(dec)*sin(ha)
  const north = cos(lat)*sin(dec)-sin(lat)*cos(dec)*cos(ha)
  const azimuth = (Math.atan2(east,north)/degree + 360)%360
  const relative = (azimuth-bearing)*degree
  // Верх плана в GLB направлен вдоль −Z. Направление лучей противоположно направлению на солнце.
  return {altitude:altitude/degree, azimuth, direction:[
    -sin(relative)*cos(altitude), -sin(altitude), cos(relative)*cos(altitude)
  ]}
}
