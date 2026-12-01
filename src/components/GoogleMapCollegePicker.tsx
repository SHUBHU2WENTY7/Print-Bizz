import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { COLORS, RADIUS } from '../constants/theme';
import { COLLEGES_DATA } from '../constants/indianEducationData';
import { MapPin, Navigation, Search } from 'lucide-react-native';

export interface MapPickedCollege {
  name: string;
  fullFormattedAddress: string;
  city: string;
  state: string;
  pincode: string;
  university?: string;
  lat: number;
  lon: number;
}

interface GoogleMapCollegePickerProps {
  onSelectLocation: (loc: MapPickedCollege) => void;
  initialCollegeName?: string;
}

const DEFAULT_CENTER = { lat: 19.076, lng: 72.8777 };

function matchUniversityFromLocal(name: string, city: string, state: string): string {
  const lowerName = name.toLowerCase();
  const matched = COLLEGES_DATA.find(
    (c) =>
      c.name.toLowerCase() === lowerName ||
      lowerName.includes(c.shortName.toLowerCase())
  );
  if (matched?.university) return matched.university;
  if (state.toLowerCase().includes('maharashtra') && city.toLowerCase().includes('mumbai')) {
    return 'University of Mumbai';
  }
  if (state.toLowerCase().includes('maharashtra') && city.toLowerCase().includes('pune')) {
    return 'Savitribai Phule Pune University';
  }
  return '';
}

function loadGoogleMapsScript(apiKey: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Window unavailable'));
      return;
    }
    if ((window as any).google?.maps?.places) {
      resolve();
      return;
    }
    const existing = document.getElementById('google-maps-places-sdk') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Maps SDK')));
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-maps-places-sdk';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Maps SDK'));
    document.head.appendChild(script);
  });
}

function loadLeafletAssets(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Window unavailable'));
      return;
    }
    if ((window as any).L) {
      resolve();
      return;
    }

    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const existing = document.getElementById('leaflet-js') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load map assets')));
      return;
    }

    const script = document.createElement('script');
    script.id = 'leaflet-js';
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load map assets'));
    document.head.appendChild(script);
  });
}

export const GoogleMapCollegePicker: React.FC<GoogleMapCollegePickerProps> = ({
  onSelectLocation,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const googleMapRef = useRef<any>(null);
  const googleMarkerRef = useRef<any>(null);
  const leafletMapRef = useRef<any>(null);
  const leafletMarkerRef = useRef<any>(null);

  const googleMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || '';
  const [mapEngine, setMapEngine] = useState<'google' | 'leaflet'>(
    googleMapsKey ? 'google' : 'leaflet'
  );
  const [isLoadingMap, setIsLoadingMap] = useState(true);
  const [isLocating, setIsLocating] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Search inside the map or click/tap anywhere on the map to pin your college.'
  );

  // In-map search state for Leaflet fallback
  const [inMapQuery, setInMapQuery] = useState('');
  const [inMapSuggestions, setInMapSuggestions] = useState<any[]>([]);
  const [isSearchingMap, setIsSearchingMap] = useState(false);

  const extractGoogleAddress = useCallback(
    (placeOrResult: any, lat: number, lon: number, explicitName?: string) => {
      const components = placeOrResult?.address_components || [];
      let city = '';
      let state = '';
      let pincode = '';

      for (const comp of components) {
        const types: string[] = comp.types || [];
        if (types.includes('locality')) city = comp.long_name;
        else if (!city && types.includes('administrative_area_level_2')) city = comp.long_name;
        if (types.includes('administrative_area_level_1')) state = comp.long_name;
        if (types.includes('postal_code')) pincode = comp.long_name;
      }

      const formatted = placeOrResult?.formatted_address || '';
      const inferredName =
        explicitName ||
        placeOrResult?.name ||
        (formatted ? formatted.split(',')[0].trim() : 'Pinned College Location');

      const picked: MapPickedCollege = {
        name: inferredName,
        fullFormattedAddress: formatted,
        city: city || 'Mumbai',
        state: state || 'Maharashtra',
        pincode,
        university: matchUniversityFromLocal(inferredName, city, state),
        lat,
        lon,
      };
      setStatusMessage(`Pinned: ${picked.name}`);
      onSelectLocation(picked);
    },
    [onSelectLocation]
  );

  const reverseGeocodeNominatim = useCallback(
    async (lat: number, lon: number, explicitName?: string) => {
      try {
        setStatusMessage('Fetching full address for pinned location...');
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&addressdetails=1`,
          { headers: { Accept: 'application/json' } }
        );
        if (!res.ok) throw new Error('Reverse geocode failed');
        const data = await res.json();
        const addr = data.address || {};
        const city =
          addr.city || addr.town || addr.village || addr.state_district || addr.county || '';
        const state = addr.state || '';
        const pincode = addr.postcode || '';
        const name =
          explicitName ||
          data.name ||
          addr.amenity ||
          addr.university ||
          addr.college ||
          addr.building ||
          (typeof data.display_name === 'string' ? data.display_name.split(',')[0].trim() : 'Pinned Campus');

        const picked: MapPickedCollege = {
          name,
          fullFormattedAddress: data.display_name || `${name}, ${city}, ${state}`,
          city,
          state,
          pincode,
          university: matchUniversityFromLocal(name, city, state),
          lat,
          lon,
        };
        setStatusMessage(`Pinned: ${picked.name}`);
        onSelectLocation(picked);
      } catch {
        setStatusMessage('Pin dropped. You can verify the address fields below.');
      }
    },
    [onSelectLocation]
  );

  // Initialize Google Maps OR Leaflet interactive map on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || !mapContainerRef.current) return;
    let cancelled = false;

    const initMap = async () => {
      setIsLoadingMap(true);
      setMapError(null);

      if (googleMapsKey) {
        try {
          await loadGoogleMapsScript(googleMapsKey);
          if (cancelled || !mapContainerRef.current) return;
          const gmaps = (window as any).google.maps;

          const map = new gmaps.Map(mapContainerRef.current, {
            center: DEFAULT_CENTER,
            zoom: 12,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
          });
          googleMapRef.current = map;

          const marker = new gmaps.Marker({
            map,
            position: DEFAULT_CENTER,
            draggable: true,
          });
          googleMarkerRef.current = marker;

          const geocoder = new gmaps.Geocoder();
          const placesService = new gmaps.places.PlacesService(map);

          const handleGooglePin = (latLng: any, placeOverride?: any) => {
            const lat = typeof latLng.lat === 'function' ? latLng.lat() : latLng.lat;
            const lon = typeof latLng.lng === 'function' ? latLng.lng() : latLng.lng;
            marker.setPosition({ lat, lng: lon });
            map.panTo({ lat, lng: lon });

            if (placeOverride) {
              extractGoogleAddress(placeOverride, lat, lon, placeOverride.name);
              return;
            }

            // Look for nearby college/university POI first, else reverse-geocode
            placesService.nearbySearch(
              { location: { lat, lng: lon }, radius: 120, type: 'university' },
              (results: any, status: any) => {
                if (status === gmaps.places.PlacesServiceStatus.OK && results?.[0]) {
                  placesService.getDetails(
                    { placeId: results[0].place_id, fields: ['name', 'formatted_address', 'address_components', 'geometry'] },
                    (detail: any, dStatus: any) => {
                      if (dStatus === gmaps.places.PlacesServiceStatus.OK && detail) {
                        extractGoogleAddress(detail, lat, lon, detail.name);
                      } else {
                        geocoder.geocode({ location: { lat, lng: lon } }, (gRes: any, gStatus: any) => {
                          if (gStatus === 'OK' && gRes?.[0]) {
                            extractGoogleAddress(gRes[0], lat, lon);
                          }
                        });
                      }
                    }
                  );
                } else {
                  geocoder.geocode({ location: { lat, lng: lon } }, (gRes: any, gStatus: any) => {
                    if (gStatus === 'OK' && gRes?.[0]) {
                      extractGoogleAddress(gRes[0], lat, lon);
                    }
                  });
                }
              }
            );
          };

          map.addListener('click', (e: any) => {
            if (e?.latLng) handleGooglePin(e.latLng);
          });

          marker.addListener('dragend', (e: any) => {
            if (e?.latLng) handleGooglePin(e.latLng);
          });

          if (searchInputRef.current) {
            const autocomplete = new gmaps.places.Autocomplete(searchInputRef.current, {
              componentRestrictions: { country: 'in' },
              fields: ['name', 'formatted_address', 'address_components', 'geometry'],
            });
            autocomplete.bindTo('bounds', map);
            autocomplete.addListener('place_changed', () => {
              const place = autocomplete.getPlace();
              if (!place?.geometry?.location) return;
              map.setZoom(16);
              handleGooglePin(place.geometry.location, place);
            });
          }

          setMapEngine('google');
          setIsLoadingMap(false);
          return;
        } catch {
          // Fall through cleanly to Leaflet interactive map if Google Maps fails to load
        }
      }

      // Leaflet OpenStreetMap interactive map fallback
      try {
        await loadLeafletAssets();
        if (cancelled || !mapContainerRef.current) return;
        const L = (window as any).L;

        if (leafletMapRef.current) {
          leafletMapRef.current.remove();
        }

        const map = L.map(mapContainerRef.current, {
          center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
          zoom: 12,
          zoomControl: true,
        });
        leafletMapRef.current = map;

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map);

        const marker = L.marker([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], {
          draggable: true,
        }).addTo(map);
        leafletMarkerRef.current = marker;

        map.on('click', (e: any) => {
          const { lat, lng } = e.latlng;
          marker.setLatLng([lat, lng]);
          map.panTo([lat, lng]);
          reverseGeocodeNominatim(lat, lng);
        });

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          reverseGeocodeNominatim(pos.lat, pos.lng);
        });

        setMapEngine('leaflet');
        setIsLoadingMap(false);
      } catch (err: any) {
        if (!cancelled) {
          setMapError(err?.message || 'Unable to load interactive map.');
          setIsLoadingMap(false);
        }
      }
    };

    initMap();

    return () => {
      cancelled = true;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [googleMapsKey, extractGoogleAddress, reverseGeocodeNominatim]);

  // Debounced in-map search for Leaflet mode
  useEffect(() => {
    if (mapEngine !== 'leaflet' || Platform.OS !== 'web') return;
    const trimmed = inMapQuery.trim();
    if (trimmed.length < 3) {
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setIsSearchingMap(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
            trimmed
          )}&format=jsonv2&addressdetails=1&countrycodes=in&limit=6`,
          { headers: { Accept: 'application/json' } }
        );
        if (!res.ok) throw new Error('Search error');
        const data = await res.json();
        if (active && Array.isArray(data)) {
          setInMapSuggestions(data);
        }
      } catch {
        if (active) setInMapSuggestions([]);
      } finally {
        if (active) setIsSearchingMap(false);
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [inMapQuery, mapEngine]);

  const handleSelectLeafletSuggestion = (item: any) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    if (Number.isNaN(lat) || Number.isNaN(lon)) return;

    if (leafletMapRef.current && leafletMarkerRef.current) {
      leafletMapRef.current.setView([lat, lon], 16);
      leafletMarkerRef.current.setLatLng([lat, lon]);
    }

    const addr = item.address || {};
    const city = addr.city || addr.town || addr.village || addr.state_district || '';
    const state = addr.state || '';
    const pincode = addr.postcode || '';
    const name =
      item.name ||
      addr.amenity ||
      addr.university ||
      addr.college ||
      (typeof item.display_name === 'string' ? item.display_name.split(',')[0].trim() : inMapQuery);

    setInMapSuggestions([]);
    setInMapQuery(name);
    setStatusMessage(`Pinned: ${name}`);

    onSelectLocation({
      name,
      fullFormattedAddress: item.display_name || `${name}, ${city}, ${state}`,
      city,
      state,
      pincode,
      university: matchUniversityFromLocal(name, city, state),
      lat,
      lon,
    });
  };

  const handleUseCurrentGps = () => {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.geolocation) {
      setMapError('GPS location is unavailable in this browser.');
      return;
    }

    setIsLocating(true);
    setMapError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setIsLocating(false);

        if (mapEngine === 'google' && googleMapRef.current && googleMarkerRef.current) {
          const gmaps = (window as any).google.maps;
          googleMapRef.current.setCenter({ lat, lng: lon });
          googleMapRef.current.setZoom(16);
          googleMarkerRef.current.setPosition({ lat, lng: lon });
          const geocoder = new gmaps.Geocoder();
          geocoder.geocode({ location: { lat, lng: lon } }, (res: any, status: any) => {
            if (status === 'OK' && res?.[0]) {
              extractGoogleAddress(res[0], lat, lon);
            }
          });
        } else if (leafletMapRef.current && leafletMarkerRef.current) {
          leafletMapRef.current.setView([lat, lon], 16);
          leafletMarkerRef.current.setLatLng([lat, lon]);
          reverseGeocodeNominatim(lat, lon);
        }
      },
      (err) => {
        setIsLocating(false);
        setMapError(err.message || 'Location access denied. Search or tap directly on the map.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  if (Platform.OS !== 'web') {
    return (
      <View style={styles.nativeBox}>
        <MapPin size={22} color={COLORS.navy} />
        <Text style={styles.nativeText}>
          Interactive Google Map college locator is active on Web. Enter your college name and address below.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.mapFrame}>
        {/* In-Map Floating Search Box */}
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            right: 54,
            zIndex: 1000,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              backgroundColor: '#FFFFFF',
              borderRadius: 10,
              padding: '0 12px',
              height: 42,
              boxShadow: '0 4px 14px rgba(11, 31, 58, 0.18)',
              border: '1px solid rgba(11, 31, 58, 0.14)',
            }}
          >
            <Search size={16} color={COLORS.navy} />
            <input
              ref={searchInputRef}
              type="text"
              placeholder={
                mapEngine === 'google'
                  ? 'Search any college on Google Maps...'
                  : 'Search any college or street inside map...'
              }
              value={mapEngine === 'leaflet' ? inMapQuery : undefined}
              onChange={
                mapEngine === 'leaflet'
                  ? (e) => {
                      const val = e.target.value;
                      setInMapQuery(val);
                      if (val.trim().length < 3) {
                        setInMapSuggestions([]);
                      }
                    }
                  : undefined
              }
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                fontSize: 13,
                color: '#0B1F3A',
                backgroundColor: 'transparent',
                fontFamily: 'inherit',
              }}
            />
            {isSearchingMap && <ActivityIndicator size="small" color={COLORS.darkOrange} />}
          </div>

          {/* In-map suggestions dropdown for Leaflet engine */}
          {mapEngine === 'leaflet' && inMapSuggestions.length > 0 && (
            <div
              style={{
                marginTop: 4,
                backgroundColor: '#FFFFFF',
                borderRadius: 10,
                boxShadow: '0 8px 20px rgba(11, 31, 58, 0.18)',
                border: '1px solid rgba(11, 31, 58, 0.12)',
                maxHeight: 190,
                overflowY: 'auto',
              }}
            >
              {inMapSuggestions.map((item) => (
                <button
                  key={item.place_id}
                  type="button"
                  onClick={() => handleSelectLeafletSuggestion(item)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '9px 12px',
                    border: 'none',
                    borderBottom: '1px solid #F1F5F9',
                    backgroundColor: '#FFFFFF',
                    cursor: 'pointer',
                    display: 'block',
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0B1F3A' }}>
                    {item.name || item.display_name?.split(',')[0]}
                  </div>
                  <div style={{ fontSize: 11, color: '#44474D', marginTop: 2 }}>
                    {item.display_name}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* In-Map GPS My Location Button */}
        <TouchableOpacity
          style={styles.gpsFloatingBtn}
          onPress={handleUseCurrentGps}
          disabled={isLocating}
          accessibilityLabel="Use current GPS location on map"
        >
          {isLocating ? (
            <ActivityIndicator size="small" color={COLORS.navy} />
          ) : (
            <Navigation size={16} color={COLORS.navy} />
          )}
        </TouchableOpacity>

        {/* Map Canvas */}
        <div
          ref={mapContainerRef}
          style={{
            width: '100%',
            height: 330,
            backgroundColor: '#E2E8F0',
          }}
        />

        {isLoadingMap && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="small" color={COLORS.navy} />
            <Text style={styles.loadingText}>Loading interactive map...</Text>
          </View>
        )}
      </View>

      {mapError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{mapError}</Text>
        </View>
      )}

      <View style={styles.mapFooter}>
        <MapPin size={13} color={COLORS.oceanBlue} />
        <Text style={styles.mapFooterText} numberOfLines={2}>
          {statusMessage}
          {mapEngine === 'leaflet' && !googleMapsKey
            ? ' (Set EXPO_PUBLIC_GOOGLE_MAPS_API_KEY for full Google Maps Places)'
            : ''}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  mapFrame: {
    position: 'relative',
    width: '100%',
    height: 330,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.16)',
    backgroundColor: '#E2E8F0',
  },
  gpsFloatingBtn: {
    position: 'absolute',
    bottom: 16,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    borderWidth: 1,
    borderColor: 'rgba(11, 31, 58, 0.14)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(248, 250, 252, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    zIndex: 1001,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  errorBanner: {
    backgroundColor: '#FFDAD6',
    borderRadius: RADIUS.sm,
    padding: 8,
    marginTop: 6,
  },
  errorText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#93000A',
  },
  mapFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 4,
  },
  mapFooterText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.secondaryText,
    fontWeight: '600',
  },
  nativeBox: {
    padding: 14,
    borderRadius: RADIUS.md,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  nativeText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.secondaryText,
  },
});
