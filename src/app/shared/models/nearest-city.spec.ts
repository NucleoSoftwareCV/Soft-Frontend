import { CityResponse } from './evento.model';
import { nearestCatalogCity } from './nearest-city';

const cities = ['La Libertad', 'Cusco', 'Trujillo', 'Huánuco'].map((name, index): CityResponse => ({
  id: index + 1, name, province: name, countryCode: 'PE', active: true,
}));

describe('Ciudad cercana del catálogo', () => {
  it('usa la ubicación y reconoce nombres con tilde', () => {
    expect(nearestCatalogCity(cities, { latitude: -8.12, longitude: -79.02, accuracy: 30 })?.name)
      .toBe('Trujillo');
    expect(nearestCatalogCity(cities, { latitude: -9.93, longitude: -76.24, accuracy: 30 })?.name)
      .toBe('Huánuco');
  });

  it('deja sin seleccionar una ciudad para ubicaciones lejanas o imprecisas', () => {
    expect(nearestCatalogCity(cities, { latitude: 40.4, longitude: -3.7, accuracy: 30 })).toBeUndefined();
    expect(nearestCatalogCity(cities, { latitude: -8.12, longitude: -79.02, accuracy: 30000 })).toBeUndefined();
  });
});
