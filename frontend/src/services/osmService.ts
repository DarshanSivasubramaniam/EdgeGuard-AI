/**
 * Free OpenStreetMap and OSRM Services (No API keys or paid accounts required)
 * 1. OpenStreetMap Nominatim for Geocoding & Address Search
 * 2. OSRM (Open Source Routing Machine) for Real-World Road Route Polylines
 */

export interface GeocodingResult {
  place_id: number;
  osm_id: number;
  lat: string;
  lon: string;
  display_name: string;
  type: string;
  importance: number;
}

export interface RealRoadRouteResult {
  coordinates: [number, number][]; // [lat, lon][]
  distance_km: number;
  duration_min: number;
  summary: string;
  isRealOSRM: boolean;
}

/**
 * Search places and addresses using free OpenStreetMap Nominatim API
 */
export async function searchOSMPlaces(query: string): Promise<GeocodingResult[]> {
  if (!query || query.trim().length < 2) return [];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      query
    )}&limit=5&addressdetails=1`;

    const res = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!res.ok) return [];
    const data = await res.json();
    return data as GeocodingResult[];
  } catch (err) {
    console.warn('Nominatim search failed, using local fallback:', err);
    return [];
  }
}

/**
 * Reverse geocode latitude/longitude to a real street address via Nominatim
 */
export async function reverseGeocodeOSM(lat: number, lon: number): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      },
    });
    if (!res.ok) throw new Error('Network error');
    const data = await res.json();
    if (data.display_name) {
      // Shorten the address for clean UI display
      const parts = data.display_name.split(', ');
      return parts.slice(0, 3).join(', ');
    }
    return `Point at (${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E)`;
  } catch (err) {
    return `GPS Coordinate (${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E)`;
  }
}

/**
 * Fetch real-world turn-by-turn driving road route using free public OSRM engine
 */
export async function fetchOSRMRoute(
  startLat: number,
  startLon: number,
  endLat: number,
  endLon: number
): Promise<RealRoadRouteResult> {
  try {
    // OSRM coordinates are in {lon},{lat} order
    const url = `https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${endLon},${endLat}?overview=full&geometries=geojson`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000); // 4s timeout

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) throw new Error('OSRM service responded with error');

    const data = await res.json();
    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      // Convert OSRM GeoJSON [lon, lat] coordinates to Leaflet [lat, lon]
      const latlngs: [number, number][] = route.geometry.coordinates.map(
        (c: [number, number]) => [c[1], c[0]]
      );

      const distance_km = Math.round((route.distance / 1000) * 10) / 10;
      const duration_min = Math.round(route.duration / 60);

      return {
        coordinates: latlngs,
        distance_km,
        duration_min: Math.max(1, duration_min),
        summary: route.legs?.[0]?.summary || 'Primary Road Network',
        isRealOSRM: true,
      };
    }
    throw new Error('No route returned');
  } catch (err) {
    // Graceful realistic fallback if OSRM is blocked or slow
    console.warn('Falling back to direct corridor interpolation:', err);
    const steps = 18;
    const fallbackCoords: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // Slight arc to simulate realistic street curves
      const curve = Math.sin(t * Math.PI) * 0.005;
      const lat = startLat + (endLat - startLat) * t + curve;
      const lon = startLon + (endLon - startLon) * t - curve * 0.6;
      fallbackCoords.push([lat, lon]);
    }

    const approxDist = Math.round(
      Math.sqrt(Math.pow(endLat - startLat, 2) + Math.pow(endLon - startLon, 2)) * 111 * 1.3 * 10
    ) / 10;
    const approxTime = Math.max(2, Math.round(approxDist * 2.2));

    return {
      coordinates: fallbackCoords,
      distance_km: approxDist,
      duration_min: approxTime,
      summary: 'Arterial Emergency Transit Corridor',
      isRealOSRM: false,
    };
  }
}
