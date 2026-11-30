import { CityResponse } from './evento.model';

// City centers for the Peruvian catalog. Locations beyond the matching radius
// require a manual choice rather than assigning a distant city.
const CITY_CENTERS: Record<string, readonly [number, number]> = {
  abancay: [-13.634, -72.881],
  arequipa: [-16.399, -71.537],
  ayacucho: [-13.159, -74.224],
  cajamarca: [-7.163, -78.501],
  callao: [-12.056, -77.119],
  'cerro de pasco': [-10.685, -76.256],
  chachapoyas: [-6.229, -77.872],
  chiclayo: [-6.772, -79.840],
  cusco: [-13.517, -71.979],
  huancavelica: [-12.787, -74.971],
  huancayo: [-12.066, -75.205],
  huanuco: [-9.930, -76.242],
  huaraz: [-9.527, -77.528],
  ica: [-14.068, -75.729],
  iquitos: [-3.749, -73.253],
  lima: [-12.046, -77.043],
  moquegua: [-17.193, -70.935],
  moyobamba: [-6.035, -76.971],
  piura: [-5.195, -80.632],
  pucallpa: [-8.380, -74.553],
  'puerto maldonado': [-12.594, -69.189],
  puno: [-15.840, -70.021],
  tacna: [-18.015, -70.253],
  trujillo: [-8.112, -79.028],
  tumbes: [-3.570, -80.460],
};

export function nearestCatalogCity(
  cities: readonly CityResponse[],
  position: { latitude: number; longitude: number; accuracy: number },
): CityResponse | undefined {
  const { latitude, longitude, accuracy } = position;
  if (![latitude, longitude, accuracy].every(Number.isFinite) || accuracy > 25000) return undefined;

  const rad = Math.PI / 180;
  let bestDistance = 35;
  let closest: CityResponse | undefined;
  for (const city of cities) {
    const name = city.name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
    const center = CITY_CENTERS[name];
    if (!city.active || city.countryCode !== 'PE' || !center) continue;
    const [lat, lng] = center;
    const halfChord = Math.sin((latitude - lat) * rad / 2) ** 2 +
      Math.cos(latitude * rad) * Math.cos(lat * rad) * Math.sin((longitude - lng) * rad / 2) ** 2;
    const distance = 12742 * Math.asin(Math.min(1, Math.sqrt(halfChord)));
    if (distance < bestDistance) {
      bestDistance = distance;
      closest = city;
    }
  }
  return closest;
}
