import { Injectable, signal } from '@angular/core';

export interface BrowserLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export type LocationResult =
  | { position: BrowserLocation }
  | { error: 'denied' | 'unavailable' | 'unsupported' };

@Injectable({ providedIn: 'root' })
export class BrowserLocationService {
  private readonly current = signal<BrowserLocation | null>(null);
  readonly position = this.current.asReadonly();
  private pending?: Promise<LocationResult>;

  async detectIfGranted(): Promise<void> {
    if (this.position() || typeof navigator === 'undefined' || !navigator.permissions) return;
    try {
      const permission = await navigator.permissions.query({ name: 'geolocation' });
      if (permission.state === 'granted') await this.detect();
    } catch {
      // Some browsers only support requesting location from an explicit action.
    }
  }

  detect(): Promise<LocationResult> {
    if (this.pending) return this.pending;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return Promise.resolve({ error: 'unsupported' });
    }

    this.pending = new Promise<LocationResult>((resolve) => {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        const { latitude, longitude, accuracy } = coords;
        const position = { latitude, longitude, accuracy };
        this.current.set(position);
        resolve({ position });
      }, ({ code }) => {
        if (code === 1) this.current.set(null);
        resolve({ error: code === 1 ? 'denied' : 'unavailable' });
      }, { timeout: 10000, maximumAge: 60000 });
    }).finally(() => { this.pending = undefined; });
    return this.pending;
  }
}
