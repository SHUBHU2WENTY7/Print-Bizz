import { Platform } from 'react-native';
import { COLLEGES_DATA } from '../constants/indianEducationData';

export interface LocatedCollege {
  id: string;
  name: string;
  shortName: string;
  address: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  university: string;
  fullFormattedAddress: string;
  lat?: number;
  lon?: number;
  source: 'verified_db' | 'live_maps' | 'gps_nearby';
}

export interface DetectedGeoLocation {
  lat: number;
  lon: number;
  city: string;
  state: string;
  pincode: string;
  area: string;
  formattedAddress: string;
}

function buildFullAddress(parts: {
  address?: string;
  area?: string;
  city?: string;
  state?: string;
  pincode?: string;
}): string {
  const uniqueParts: string[] = [];
  const pushUnique = (val?: string) => {
    const v = val?.trim();
    if (!v) return;
    if (!uniqueParts.some((p) => p.toLowerCase() === v.toLowerCase())) {
      uniqueParts.push(v);
    }
  };

  pushUnique(parts.address);
  pushUnique(parts.area);
  pushUnique(parts.city);
  pushUnique(parts.state);
  const base = uniqueParts.join(', ');
  return parts.pincode ? `${base} - ${parts.pincode}` : base;
}

function mapLocalColleges(query: string): LocatedCollege[] {
  const q = query.trim().toLowerCase();
  const matches = COLLEGES_DATA.filter((c) => {
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.shortName.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q) ||
      c.state.toLowerCase().includes(q) ||
      c.university.toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q) ||
      c.pincode.includes(q)
    );
  }).slice(0, 12);

  return matches.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.shortName,
    address: c.address,
    area: c.address,
    city: c.city,
    state: c.state,
    pincode: c.pincode,
    university: c.university,
    fullFormattedAddress: buildFullAddress({
      address: c.address,
      city: c.city,
      state: c.state,
      pincode: c.pincode,
    }),
    source: 'verified_db',
  }));
}

function parseNominatimResult(item: any, source: 'live_maps' | 'gps_nearby'): LocatedCollege {
  const addr = item.address || {};
  const rawName =
    item.name ||
    addr.amenity ||
    addr.university ||
    addr.college ||
    (typeof item.display_name === 'string' ? item.display_name.split(',')[0].trim() : 'College Campus');

  const streetParts = [addr.house_number, addr.road, addr.neighbourhood, addr.suburb]
    .filter(Boolean)
    .join(', ');
  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.state_district ||
    addr.county ||
    '';
  const state = addr.state || '';
  const pincode = addr.postcode || '';
  const area = addr.suburb || addr.neighbourhood || addr.road || '';
  const streetAddress = streetParts || (typeof item.display_name === 'string'
    ? item.display_name.split(',').slice(1, 3).join(',').trim()
    : area);

  // Try matching university from local database by city/state
  const matchedLocal = COLLEGES_DATA.find(
    (c) =>
      c.name.toLowerCase() === rawName.toLowerCase() ||
      (city && c.city.toLowerCase() === city.toLowerCase())
  );

  return {
    id: `osm_${item.place_id || Math.random().toString(36).slice(2, 8)}`,
    name: rawName,
    shortName: rawName.split(' ').slice(0, 3).join(' '),
    address: streetAddress || city || 'Campus Road',
    area,
    city,
    state,
    pincode,
    university: matchedLocal?.university || (state === 'Maharashtra' && city === 'Mumbai' ? 'University of Mumbai' : ''),
    fullFormattedAddress: item.display_name || buildFullAddress({
      address: streetAddress,
      city,
      state,
      pincode,
    }),
    lat: item.lat ? parseFloat(item.lat) : undefined,
    lon: item.lon ? parseFloat(item.lon) : undefined,
    source,
  };
}

/**
 * Searches colleges from both verified local Indian university dataset and live OpenStreetMap/Nominatim geocoding.
 * Auto-fetches full address, city, state, and PIN code.
 */
export async function searchCollegesRealtime(query: string): Promise<LocatedCollege[]> {
  const localMatches = mapLocalColleges(query);
  const trimmed = query.trim();
  if (trimmed.length < 3) {
    return localMatches;
  }

  try {
    const searchUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      trimmed
    )}&format=jsonv2&addressdetails=1&countrycodes=in&limit=8`;
    const res = await fetch(searchUrl, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) return localMatches;
    const data = await res.json();
    if (!Array.isArray(data)) return localMatches;

    const liveItems = data
      .filter((d: any) => {
        const cls = String(d.class || '').toLowerCase();
        const type = String(d.type || '').toLowerCase();
        const disp = String(d.display_name || '').toLowerCase();
        return (
          cls === 'amenity' ||
          type.includes('college') ||
          type.includes('university') ||
          type.includes('school') ||
          disp.includes('college') ||
          disp.includes('institute') ||
          disp.includes('university') ||
          disp.includes('vidyapeeth') ||
          disp.includes('polytechnic')
        );
      })
      .map((item: any) => parseNominatimResult(item, 'live_maps'));

    // Deduplicate by lowercase name
    const seen = new Set(localMatches.map((m) => m.name.toLowerCase()));
    const combined = [...localMatches];
    for (const live of liveItems) {
      if (!seen.has(live.name.toLowerCase())) {
        seen.add(live.name.toLowerCase());
        combined.push(live);
      }
    }
    return combined;
  } catch {
    return localMatches;
  }
}

/**
 * Gets current GPS coordinates and fetches nearby colleges + full reverse-geocoded address.
 */
export async function locateCurrentPositionAndColleges(): Promise<{
  detectedLocation: DetectedGeoLocation;
  nearbyColleges: LocatedCollege[];
}> {
  const coords = await new Promise<{ lat: number; lon: number }>((resolve, reject) => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        (err) => reject(new Error(err.message || 'Location permission denied. Please search your college manually.')),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
      return;
    }

    if (typeof navigator !== 'undefined' && (navigator as any).geolocation) {
      (navigator as any).geolocation.getCurrentPosition(
        (pos: any) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        (err: any) => reject(new Error(err?.message || 'Unable to access GPS location.')),
        { enableHighAccuracy: true, timeout: 10000 }
      );
      return;
    }

    reject(new Error('GPS location is not available on this device. Please use the college search bar.'));
  });

  // 1. Reverse geocode current coordinates
  const reverseRes = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lon}&addressdetails=1`,
    { headers: { Accept: 'application/json' } }
  );
  let addr: any = {};
  let displayName = '';
  if (reverseRes.ok) {
    const revData = await reverseRes.json();
    addr = revData.address || {};
    displayName = revData.display_name || '';
  }

  const city = addr.city || addr.town || addr.village || addr.state_district || 'Mumbai';
  const state = addr.state || 'Maharashtra';
  const pincode = addr.postcode || '';
  const area = addr.suburb || addr.neighbourhood || addr.road || '';

  const detectedLocation: DetectedGeoLocation = {
    lat: coords.lat,
    lon: coords.lon,
    city,
    state,
    pincode,
    area,
    formattedAddress: displayName || buildFullAddress({ address: area, city, state, pincode }),
  };

  // 2. Find nearby colleges via Overpass API around current GPS coordinates (8km radius)
  let nearbyLive: LocatedCollege[] = [];
  try {
    const overpassQuery = `[out:json][timeout:10];(node["amenity"~"college|university"](around:8000,${coords.lat},${coords.lon});way["amenity"~"college|university"](around:8000,${coords.lat},${coords.lon}););out center 10;`;
    const opRes = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: overpassQuery,
    });
    if (opRes.ok) {
      const opData = await opRes.json();
      if (Array.isArray(opData.elements)) {
        nearbyLive = opData.elements
          .filter((el: any) => el.tags?.name)
          .slice(0, 8)
          .map((el: any) => {
            const tags = el.tags || {};
            const elCity = tags['addr:city'] || city;
            const elState = tags['addr:state'] || state;
            const elPin = tags['addr:postcode'] || pincode;
            const elStreet = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb']]
              .filter(Boolean)
              .join(', ');
            const finalAddr = elStreet || tags['addr:full'] || area || elCity;
            return {
              id: `op_${el.id}`,
              name: tags.name,
              shortName: tags.short_name || tags.name.split(' ').slice(0, 3).join(' '),
              address: finalAddr,
              area: tags['addr:suburb'] || area,
              city: elCity,
              state: elState,
              pincode: elPin,
              university: state === 'Maharashtra' && elCity === 'Mumbai' ? 'University of Mumbai' : '',
              fullFormattedAddress: buildFullAddress({
                address: finalAddr,
                city: elCity,
                state: elState,
                pincode: elPin,
              }),
              lat: el.lat || el.center?.lat,
              lon: el.lon || el.center?.lon,
              source: 'gps_nearby' as const,
            };
          });
      }
    }
  } catch {
    // Fallback cleanly to local city matches
  }

  // Merge with local verified colleges in the detected city
  const localCityColleges = mapLocalColleges(city);
  const seen = new Set(nearbyLive.map((c) => c.name.toLowerCase()));
  const merged = [...nearbyLive];
  for (const loc of localCityColleges) {
    if (!seen.has(loc.name.toLowerCase())) {
      seen.add(loc.name.toLowerCase());
      merged.push(loc);
    }
  }

  return {
    detectedLocation,
    nearbyColleges: merged,
  };
}
