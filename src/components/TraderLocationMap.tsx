import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { isMapsQuotaError, reportMapsQuotaExceeded } from '../lib/mapsQuota';

interface ResolvedLocation {
  coords: google.maps.LatLngLiteral;
  label: string;
  formattedAddress: string;
}

interface DistanceMetrics {
  distanceMeters: number;
  durationMillis: number | null;
  mode: 'route' | 'straight';
}

interface TraderLocationMapProps {
  traderName: string;
  traderCity: string;
  traderState: string;
}

// Session-only in-memory cache to avoid duplicate Place.searchByText calls
const sessionPlaceCache: Record<string, ResolvedLocation> = {};

const BRAZIL_DEFAULT_CENTER: google.maps.LatLngLiteral = {
  lat: -15.793889,
  lng: -47.882778,
};

function formatDistanceKm(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  const km = meters / 1000;
  if (km < 10) {
    return `${km.toFixed(1).replace('.', ',')} km`;
  }
  return `${Math.round(km).toLocaleString('pt-BR')} km`;
}

function formatDurationPtBr(durationMillis: number | null): string | null {
  if (durationMillis === null || durationMillis <= 0) return null;
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} h`;
  return `${hours} h ${minutes} min`;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

interface RouteDistanceLayerProps {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  onMetrics: (metrics: DistanceMetrics | null, loading: boolean) => void;
}

function RouteDistanceLayer({ origin, destination, onMetrics }: RouteDistanceLayerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);
  const onMetricsRef = useRef(onMetrics);
  onMetricsRef.current = onMetrics;

  const originLat = origin.lat;
  const originLng = origin.lng;
  const destLat = destination.lat;
  const destLng = destination.lng;

  useEffect(() => {
    if (!map) return;

    const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}:DRIVING`;

    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    if (!routesLib) return;

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      onMetricsRef.current(null, true);

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        const route = routes?.[0];
        if (!route) {
          if (geometryLib) {
            const straightMeters = geometryLib.spherical.computeDistanceBetween(
              { lat: originLat, lng: originLng },
              { lat: destLat, lng: destLng }
            );
            onMetricsRef.current(
              { distanceMeters: straightMeters, durationMillis: null, mode: 'straight' },
              false
            );
          } else {
            onMetricsRef.current(null, false);
          }
          const bounds = new google.maps.LatLngBounds();
          bounds.extend({ lat: originLat, lng: originLng });
          bounds.extend({ lat: destLat, lng: destLng });
          map.fitBounds(bounds, 64);
          return;
        }

        const newPolylines = route.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#1A3147',
            strokeOpacity: 0.85,
            strokeWeight: 4,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (route.viewport) {
          map.fitBounds(route.viewport, 64);
        } else {
          const bounds = new google.maps.LatLngBounds();
          bounds.extend({ lat: originLat, lng: originLng });
          bounds.extend({ lat: destLat, lng: destLng });
          map.fitBounds(bounds, 64);
        }

        if (typeof route.distanceMeters === 'number') {
          onMetricsRef.current(
            {
              distanceMeters: route.distanceMeters,
              durationMillis:
                typeof route.durationMillis === 'number' ? route.durationMillis : null,
              mode: 'route',
            },
            false
          );
        } else if (geometryLib) {
          const straightMeters = geometryLib.spherical.computeDistanceBetween(
            { lat: originLat, lng: originLng },
            { lat: destLat, lng: destLng }
          );
          onMetricsRef.current(
            { distanceMeters: straightMeters, durationMillis: null, mode: 'straight' },
            false
          );
        } else {
          onMetricsRef.current(null, false);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        // Latch to prevent infinite retry loops
        lastFetchedKeyRef.current = requestKey;
        if (isMapsQuotaError(error)) {
          reportMapsQuotaExceeded();
        }
        if (geometryLib) {
          const straightMeters = geometryLib.spherical.computeDistanceBetween(
            { lat: originLat, lng: originLng },
            { lat: destLat, lng: destLng }
          );
          onMetricsRef.current(
            { distanceMeters: straightMeters, durationMillis: null, mode: 'straight' },
            false
          );
        } else {
          onMetricsRef.current(null, false);
        }
        const bounds = new google.maps.LatLngBounds();
        bounds.extend({ lat: originLat, lng: originLng });
        bounds.extend({ lat: destLat, lng: destLng });
        map.fitBounds(bounds, 64);
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, geometryLib, map, originLat, originLng, destLat, destLng]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

interface MapInnerContentProps {
  traderName: string;
  traderCity: string;
  traderState: string;
  userLocation: ResolvedLocation | null;
  onTraderResolved: (loc: ResolvedLocation | null, loading: boolean, err: string | null) => void;
  onMetrics: (metrics: DistanceMetrics | null, loading: boolean) => void;
  manualQuery: string;
  manualQuerySeq: number;
  onManualUserLocationResolved: (loc: ResolvedLocation | null, err: string | null) => void;
}

function MapInnerContent({
  traderName,
  traderCity,
  traderState,
  userLocation,
  onTraderResolved,
  onMetrics,
  manualQuery,
  manualQuerySeq,
  onManualUserLocationResolved,
}: MapInnerContentProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [traderLocation, setTraderLocation] = useState<ResolvedLocation | null>(null);
  const [traderInfoOpen, setTraderInfoOpen] = useState(true);
  const [userInfoOpen, setUserInfoOpen] = useState(false);

  const [traderMarkerRef, traderMarker] = useAdvancedMarkerRef();
  const [userMarkerRef, userMarker] = useAdvancedMarkerRef();

  const lastTraderKeyRef = useRef<string | null>(null);
  const lastManualSeqRef = useRef<number>(0);

  const onTraderResolvedRef = useRef(onTraderResolved);
  onTraderResolvedRef.current = onTraderResolved;

  const onManualResolvedRef = useRef(onManualUserLocationResolved);
  onManualResolvedRef.current = onManualUserLocationResolved;

  const traderQueryKey = `${traderCity.trim()}|${traderState.trim()}`;

  // Resolve trader city coordinates via modern Place.searchByText
  useEffect(() => {
    if (!traderCity.trim()) return;

    const cached = sessionPlaceCache[traderQueryKey];
    if (cached) {
      setTraderLocation(cached);
      onTraderResolvedRef.current(cached, false, null);
      lastTraderKeyRef.current = traderQueryKey;
      return;
    }

    if (!placesLib || lastTraderKeyRef.current === traderQueryKey) return;

    let cancelled = false;
    lastTraderKeyRef.current = traderQueryKey;
    onTraderResolvedRef.current(null, true, null);

    const textQuery = `${traderCity.trim()}, ${traderState.trim()}, Brasil`;
    placesLib.Place.searchByText({
      textQuery,
      fields: ['displayName', 'location', 'formattedAddress'],
      language: 'pt-BR',
      region: 'br',
      maxResultCount: 1,
    })
      .then(({ places }) => {
        if (cancelled) return;
        const first = places?.[0];
        if (!first?.location) {
          setTraderLocation(null);
          onTraderResolvedRef.current(
            null,
            false,
            'Não foi possível localizar essa cidade no mapa.'
          );
          return;
        }
        const resolved: ResolvedLocation = {
          coords: { lat: first.location.lat(), lng: first.location.lng() },
          label: first.displayName || `${traderCity}, ${traderState}`,
          formattedAddress: first.formattedAddress || `${traderCity} - ${traderState}, Brasil`,
        };
        sessionPlaceCache[traderQueryKey] = resolved;
        setTraderLocation(resolved);
        onTraderResolvedRef.current(resolved, false, null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (isMapsQuotaError(error)) {
          reportMapsQuotaExceeded();
        }
        setTraderLocation(null);
        onTraderResolvedRef.current(
          null,
          false,
          'Não foi possível consultar a localização do usuário no momento.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, traderQueryKey, traderCity, traderState]);

  // Center map on trader location when resolved and no user location is active
  const traderLat = traderLocation?.coords.lat ?? null;
  const traderLng = traderLocation?.coords.lng ?? null;
  const hasUserLocation = userLocation !== null;

  useEffect(() => {
    if (!map || traderLat === null || traderLng === null || hasUserLocation) return;
    map.setCenter({ lat: traderLat, lng: traderLng });
    map.setZoom(12);
  }, [map, traderLat, traderLng, hasUserLocation]);

  // Resolve manual user city/CEP lookup via Place.searchByText on explicit submit
  useEffect(() => {
    if (!placesLib || manualQuerySeq === 0 || manualQuerySeq === lastManualSeqRef.current) return;
    const trimmed = manualQuery.trim();
    if (!trimmed) return;

    let cancelled = false;
    lastManualSeqRef.current = manualQuerySeq;

    const cacheKey = `manual:${trimmed.toLowerCase()}`;
    const cached = sessionPlaceCache[cacheKey];
    if (cached) {
      onManualResolvedRef.current(cached, null);
      return;
    }

    placesLib.Place.searchByText({
      textQuery: `${trimmed}, Brasil`,
      fields: ['displayName', 'location', 'formattedAddress'],
      language: 'pt-BR',
      region: 'br',
      maxResultCount: 1,
    })
      .then(({ places }) => {
        if (cancelled) return;
        const first = places?.[0];
        if (!first?.location) {
          onManualResolvedRef.current(
            null,
            'Local não encontrado. Informe o nome da sua cidade ou CEP.'
          );
          return;
        }
        const resolved: ResolvedLocation = {
          coords: { lat: first.location.lat(), lng: first.location.lng() },
          label: first.displayName || trimmed,
          formattedAddress: first.formattedAddress || trimmed,
        };
        sessionPlaceCache[cacheKey] = resolved;
        onManualResolvedRef.current(resolved, null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (isMapsQuotaError(error)) {
          reportMapsQuotaExceeded();
        }
        onManualResolvedRef.current(
          null,
          'Não foi possível buscar sua localização no momento.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, manualQuery, manualQuerySeq]);

  return (
    <>
      {traderLocation && (
        <>
          <AdvancedMarker
            ref={traderMarkerRef}
            position={traderLocation.coords}
            title={`${traderName} — ${traderLocation.formattedAddress}`}
            onClick={() => setTraderInfoOpen(true)}
          >
            <Pin background="#C25B3A" borderColor="#8F3F25" glyphColor="#FFFFFF" />
          </AdvancedMarker>
          {traderInfoOpen && traderMarker && (
            <InfoWindow
              anchor={traderMarker}
              maxWidth={240}
              onCloseClick={() => setTraderInfoOpen(false)}
            >
              <div className="text-xs text-[#142333] space-y-0.5 pr-1">
                <p className="font-bold text-[#1A3147]">{traderName}</p>
                <p className="text-[#526273]">{traderLocation.formattedAddress}</p>
              </div>
            </InfoWindow>
          )}
        </>
      )}

      {userLocation && (
        <>
          <AdvancedMarker
            ref={userMarkerRef}
            position={userLocation.coords}
            title={`Sua localização — ${userLocation.label}`}
            onClick={() => setUserInfoOpen(true)}
          >
            <Pin background="#1A3147" borderColor="#0F1F2E" glyphColor="#FFFFFF" />
          </AdvancedMarker>
          {userInfoOpen && userMarker && (
            <InfoWindow
              anchor={userMarker}
              maxWidth={220}
              onCloseClick={() => setUserInfoOpen(false)}
            >
              <div className="text-xs text-[#142333] space-y-0.5 pr-1">
                <p className="font-bold text-[#1A3147]">Sua localização</p>
                <p className="text-[#526273]">{userLocation.formattedAddress}</p>
              </div>
            </InfoWindow>
          )}
        </>
      )}

      {userLocation && traderLocation && (
        <RouteDistanceLayer
          origin={userLocation.coords}
          destination={traderLocation.coords}
          onMetrics={onMetrics}
        />
      )}
    </>
  );
}

export function TraderLocationMap({
  traderName,
  traderCity,
  traderState,
}: TraderLocationMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [traderResolved, setTraderResolved] = useState<ResolvedLocation | null>(null);
  const [traderLoading, setTraderLoading] = useState(true);
  const [traderError, setTraderError] = useState<string | null>(null);

  const [userLocation, setUserLocation] = useState<ResolvedLocation | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [manualInput, setManualInput] = useState('');
  const [manualQuery, setManualQuery] = useState('');
  const [manualQuerySeq, setManualQuerySeq] = useState(0);
  const [manualSearching, setManualSearching] = useState(false);

  const [metrics, setMetrics] = useState<DistanceMetrics | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  // Reset metrics when switching to a different trader
  useEffect(() => {
    setMetrics(null);
    setRouteLoading(false);
    setTraderError(null);
  }, [traderCity, traderState]);

  const handleRequestGpsLocation = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError(
        'Seu navegador não suporta geolocalização. Informe sua cidade ou CEP ao lado.'
      );
      return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoLoading(false);
        setUserLocation({
          coords: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
          label: 'Sua posição atual (GPS)',
          formattedAddress: 'Localização atual obtida pelo navegador',
        });
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError(
            'Permissão de localização recusada. Você pode digitar sua cidade ou CEP para calcular a distância.'
          );
        } else {
          setLocationError(
            'Não foi possível obter sua posição via GPS. Digite sua cidade ou CEP para calcular.'
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualInput.trim();
    if (!cleaned) return;
    setLocationError(null);
    setManualSearching(true);
    setManualQuery(cleaned);
    setManualQuerySeq((seq) => seq + 1);
  };

  const handleClearUserLocation = () => {
    setUserLocation(null);
    setMetrics(null);
    setRouteLoading(false);
    setLocationError(null);
  };

  if (!apiKey) {
    return (
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 text-sm text-[#526273]">
        Mapa indisponível: configure a chave do Google Maps Platform em{' '}
        <code className="font-mono text-xs text-[#142333]">VITE_GOOGLE_MAPS_API_KEY</code>.
      </div>
    );
  }

  const formattedDuration = formatDurationPtBr(metrics?.durationMillis ?? null);

  return (
    <div className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden">
      {/* Map Header & Location Consent Controls */}
      <div className="p-5 border-b border-[#EEF1F4] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#142333] inline-flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#C25B3A]" />
              Localização e distância até você
            </h2>
            <p className="text-xs text-[#526273] mt-0.5">
              {traderLoading
                ? `Localizando ${traderCity} / ${traderState} no Google Maps...`
                : traderResolved
                  ? `Região de ${traderName}: ${traderResolved.formattedAddress}`
                  : `${traderCity} / ${traderState}`}
            </p>
          </div>

          {userLocation ? (
            <button
              type="button"
              onClick={handleClearUserLocation}
              className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[44px] px-3.5 py-2 text-xs font-semibold text-[#526273] hover:text-[#142333] bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Remover minha localização
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRequestGpsLocation}
              disabled={geoLoading}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {geoLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
              {geoLoading ? 'Obtendo posição...' : 'Usar minha localização'}
            </button>
          )}
        </div>

        {/* Manual City / CEP Alternative Form */}
        <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#526273] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Ou digite sua cidade, bairro ou CEP (ex.: Guarulhos, SP)"
              className="w-full min-h-[44px] pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg text-[#142333] focus:bg-white focus:border-[#1A3147] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={manualSearching || !manualInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs font-semibold text-[#1A3147] bg-white border border-[#DFE4EA] hover:border-[#1A3147] hover:bg-[#EEF1F4] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {manualSearching ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Compass className="w-3.5 h-3.5 text-[#C25B3A]" />
            )}
            Calcular distância
          </button>
        </form>

        {(locationError || traderError) && (
          <p role="alert" className="text-xs font-medium text-[#C25B3A]">
            {locationError || traderError}
          </p>
        )}

        {/* Distance Summary Strip */}
        {userLocation && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[#526273]">Distância até {traderName}</p>
              <p className="mt-0.5 font-display text-lg font-bold text-[#142333] tabular-nums inline-flex items-center gap-1.5">
                <RouteIcon className="w-4 h-4 text-[#C25B3A]" />
                {routeLoading
                  ? 'Calculando...'
                  : metrics
                    ? formatDistanceKm(metrics.distanceMeters)
                    : 'Indisponível'}
              </p>
              {metrics && (
                <p className="text-[11px] text-[#526273]">
                  {metrics.mode === 'route'
                    ? 'Distância por rota (carro)'
                    : 'Distância aproximada em linha reta'}
                </p>
              )}
            </div>

            <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[#526273]">Tempo estimado de trajeto</p>
              <p className="mt-0.5 font-display text-lg font-bold text-[#142333] tabular-nums inline-flex items-center gap-1.5">
                <Navigation className="w-4 h-4 text-[#1A3147]" />
                {routeLoading
                  ? 'Calculando...'
                  : formattedDuration ?? 'Estimativa indisponível'}
              </p>
              <p className="text-[11px] text-[#526273]">Referência via Google Maps</p>
            </div>

            <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[#526273]">Sua origem informada</p>
              <p className="mt-0.5 text-sm font-semibold text-[#142333] truncate">
                {userLocation.label}
              </p>
              <p className="text-[11px] text-[#526273] truncate">{userLocation.formattedAddress}</p>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Google Map Canvas */}
      <div className="h-[280px] sm:h-[400px] w-full relative">
        <APIProvider
          apiKey={apiKey}
          language="pt-BR"
          region="BR"
          libraries={['places', 'routes', 'geometry', 'marker']}
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={BRAZIL_DEFAULT_CENTER}
            defaultZoom={4}
            gestureHandling="cooperative"
            className="w-full h-full"
          >
            <MapInnerContent
              traderName={traderName}
              traderCity={traderCity}
              traderState={traderState}
              userLocation={userLocation}
              onTraderResolved={(loc, loading, err) => {
                setTraderResolved(loc);
                setTraderLoading(loading);
                setTraderError(err);
              }}
              onMetrics={(nextMetrics, loading) => {
                setMetrics(nextMetrics);
                setRouteLoading(loading);
              }}
              manualQuery={manualQuery}
              manualQuerySeq={manualQuerySeq}
              onManualUserLocationResolved={(loc, err) => {
                setManualSearching(false);
                if (err) {
                  setLocationError(err);
                } else if (loc) {
                  setLocationError(null);
                  setUserLocation(loc);
                }
              }}
            />
          </GoogleMap>
        </APIProvider>
      </div>

      {/* Map Legend Footer */}
      <div className="px-5 py-3 bg-[#F7F8FA] border-t border-[#EEF1F4] flex flex-wrap items-center justify-between gap-3 text-xs text-[#526273]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C25B3A]" />
            Localização de {traderName}
          </span>
          {userLocation && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1A3147]" />
              Sua localização
            </span>
          )}
        </div>
        <span className="text-[11px]">
          Prefira combinar trocas em estações, shoppings ou pontos movimentados.
        </span>
      </div>
    </div>
  );
}
