const IDMC_API_URL =
  'https://helix-tools-api.idmcdb.org/external-api/idus/last-180-days/?client_id=40P0X497LIQIWOUV&iso3=PSE&country_name=Palestine&format=json'

/** IDMC updates daily at best, and the response is ~4MB of global records. */
const CACHE_TTL_MS = 60 * 60 * 1000

export interface DisplacementEvent {
  id: number
  country: string
  iso3: string
  latitude: number
  longitude: number
  figure: number
  displacement_date: string
  displacement_start_date: string
  displacement_end_date: string
  year: number
  event_name: string
  locations_name: string
  locations_coordinates: string
  locations_accuracy: string
  standard_popup_text: string
  standard_info_text: string
  source_url: string
  sources: string
  displacement_type: string
}

export type Region = 'gaza' | 'west_bank' | 'other'

/** One real place a record refers to. */
export interface EventLocation {
  latitude: number
  longitude: number
  name: string
  accuracy: string
}

/** One event as it appears under a map marker. */
export interface MarkerEvent {
  id: number
  figure: number
  /** figure split evenly across the record's locations — for sizing only */
  share: number
  locations_count: number
  location_name: string
  accuracy: string
  /** false when IDMC only placed this at ADM2 or coarser */
  precise: boolean
  displacement_type: string
  displacement_date: string
  displacement_start_date: string
  displacement_end_date: string
  sources: string
  source_url: string
  popup_text: string
}

/** One dot on the map: a distinct coordinate and every event reported there. */
export interface Marker {
  latitude: number
  longitude: number
  events: MarkerEvent[]
  /** sum of shares — never double counts a multi-location record */
  display_figure: number
  /** 'Conflict', 'Disaster', or 'Mixed' when both occur here */
  type: string
  /** false if any event here is only placed at ADM2 or coarser */
  precise: boolean
}

const splitList = (value: string | null | undefined): string[] =>
  (value ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)

const isValidCoordinate = (lat: number, lng: number) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  Math.abs(lat) <= 90 &&
  Math.abs(lng) <= 180

/**
 * A 'Point' or ADM3 geocode names an actual town; ADM2 and coarser is a
 * territory-wide figure dropped on a centroid, which is a much weaker claim
 * about where people were displaced from.
 */
const isPrecise = (accuracy: string): boolean => {
  const a = (accuracy ?? '').toLowerCase()
  return a.includes('point') || a.includes('adm3')
}

/**
 * Gaza and West Bank are matched explicitly. Anything that matches neither
 * lands in 'other' rather than being silently filed under West Bank.
 */
const regionOf = (locationsName: string | null | undefined): Region => {
  const name = (locationsName ?? '').toLowerCase()
  if (name.includes('gaza')) return 'gaza'
  if (name.includes('west bank')) return 'west_bank'
  return 'other'
}

/**
 * IDMC's top-level latitude/longitude is the arithmetic mean of every place a
 * record covers, so a record spanning two towns plots between them rather than
 * on either. The real geocodes live in locations_coordinates — use those, and
 * fall back to the centroid only if that field is missing or unparseable.
 */
function expandLocations(record: DisplacementEvent): EventLocation[] {
  const names = splitList(record.locations_name)
  const accuracies = splitList(record.locations_accuracy)

  const coords = splitList(record.locations_coordinates)
    .map((pair) => pair.split(',').map((n) => Number(n.trim())))
    .filter(([lat, lng]) => isValidCoordinate(lat, lng))

  if (coords.length === 0) {
    return [
      {
        latitude: record.latitude,
        longitude: record.longitude,
        name: record.locations_name ?? '',
        accuracy: record.locations_accuracy ?? '',
      },
    ]
  }

  // names/accuracies run parallel to coords when IDMC is consistent; if they
  // don't, fall back to the whole string rather than mislabelling a point
  return coords.map(([latitude, longitude], i) => ({
    latitude,
    longitude,
    name:
      names.length === coords.length ? names[i] : (record.locations_name ?? ''),
    accuracy:
      accuracies.length === coords.length
        ? accuracies[i]
        : (record.locations_accuracy ?? ''),
  }))
}

/** Group events onto one marker per distinct coordinate. */
function buildMarkers(records: DisplacementEvent[]): Marker[] {
  const byCoordinate = new Map<string, Marker>()

  for (const record of records) {
    const locations = expandLocations(record)
    const share = record.figure / locations.length

    for (const location of locations) {
      const key = `${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`
      let marker = byCoordinate.get(key)

      if (!marker) {
        marker = {
          latitude: location.latitude,
          longitude: location.longitude,
          events: [],
          display_figure: 0,
          type: record.displacement_type,
          precise: true,
        }
        byCoordinate.set(key, marker)
      }

      const precise = isPrecise(location.accuracy)

      marker.events.push({
        id: record.id,
        figure: record.figure,
        share,
        locations_count: locations.length,
        location_name: location.name,
        accuracy: location.accuracy,
        precise,
        displacement_type: record.displacement_type,
        displacement_date: record.displacement_date,
        displacement_start_date: record.displacement_start_date,
        displacement_end_date: record.displacement_end_date,
        sources: record.sources,
        source_url: record.source_url,
        popup_text: record.standard_popup_text,
      })

      marker.display_figure += share
      marker.precise = marker.precise && precise
      if (marker.type !== record.displacement_type) marker.type = 'Mixed'
    }
  }

  // newest first inside each marker, so a grouped popup reads as a timeline
  for (const marker of byCoordinate.values()) {
    marker.events.sort((a, b) =>
      b.displacement_date.localeCompare(a.displacement_date)
    )
  }

  return [...byCoordinate.values()]
}

function buildPayload(allRecords: DisplacementEvent[]) {
  // Filter strictly to Palestine — the API doesn't honour the iso3 query param
  const validRecords = allRecords.filter(
    (r) =>
      r.iso3 === 'PSE' &&
      r.latitude != null &&
      r.longitude != null &&
      r.figure > 0 &&
      r.displacement_date
  )

  const sumFigures = (records: DisplacementEvent[]) =>
    records.reduce((sum, r) => sum + r.figure, 0)

  const byRegion = (region: Region) =>
    validRecords.filter((r) => regionOf(r.locations_name) === region)

  const gazaEvents = byRegion('gaza')
  const westBankEvents = byRegion('west_bank')
  const otherEvents = byRegion('other')

  const conflictEvents = validRecords.filter(
    (r) => r.displacement_type === 'Conflict'
  )
  const disasterEvents = validRecords.filter(
    (r) => r.displacement_type === 'Disaster'
  )

  const markers = buildMarkers(validRecords)

  const dates = validRecords
    .map((r) => new Date(r.displacement_date))
    .filter((d) => !isNaN(d.getTime()))

  const dateRange =
    dates.length > 0
      ? {
          start: new Date(Math.min(...dates.map((d) => d.getTime())))
            .toISOString()
            .split('T')[0],
          end: new Date(Math.max(...dates.map((d) => d.getTime())))
            .toISOString()
            .split('T')[0],
        }
      : null

  // bounds from the real geocodes, not the record centroids
  const lats = markers.map((m) => m.latitude)
  const lngs = markers.map((m) => m.longitude)
  const bounds =
    markers.length > 0
      ? {
          north: Math.max(...lats),
          south: Math.min(...lats),
          east: Math.max(...lngs),
          west: Math.min(...lngs),
        }
      : null

  return {
    success: true,
    data: validRecords,
    markers,
    summary: {
      total_events: validRecords.length,
      total_displaced: sumFigures(validRecords),
      gaza_displaced: sumFigures(gazaEvents),
      west_bank_displaced: sumFigures(westBankEvents),
      other_displaced: sumFigures(otherEvents),
      gaza_events_count: gazaEvents.length,
      west_bank_events_count: westBankEvents.length,
      other_events_count: otherEvents.length,
      conflict_displaced: sumFigures(conflictEvents),
      disaster_displaced: sumFigures(disasterEvents),
      conflict_events_count: conflictEvents.length,
      disaster_events_count: disasterEvents.length,
      total_locations: markers.length,
      date_range: dateRange,
      largest_displacement:
        validRecords.length > 0
          ? Math.max(...validRecords.map((r) => r.figure))
          : 0,
    },
    bounds,
    sources: [...new Set(validRecords.map((r) => r.sources))],
  }
}

export type EventsPayload = ReturnType<typeof buildPayload>

/** The four headline figures shown in the side panel. */
export interface DisplacementSummary {
  total_displaced: number
  total_events: number
  gaza_displaced: number
  west_bank_displaced: number
}

let cached: { at: number; payload: EventsPayload } | null = null

/**
 * Shared by /api/events (the map) and the root layout (the side panel), so
 * both read one in-memory copy rather than fetching IDMC separately.
 */
export async function getEvents(): Promise<EventsPayload> {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.payload
  }

  try {
    const response = await fetch(IDMC_API_URL)

    if (!response.ok) {
      throw new Error(`IDMC API responded with status ${response.status}`)
    }

    const raw = await response.json()

    // IDMC may return a paginated object or a plain array
    const allRecords: DisplacementEvent[] = Array.isArray(raw)
      ? raw
      : (raw.results ?? [])

    const payload = buildPayload(allRecords)
    cached = { at: Date.now(), payload }
    return payload
  } catch (error) {
    // a stale payload beats an empty map
    if (cached) {
      console.error('IDMC refresh failed, serving cached events:', error)
      return cached.payload
    }
    throw error
  }
}

export async function getSummary(): Promise<DisplacementSummary> {
  const { summary } = await getEvents()
  return {
    total_displaced: summary.total_displaced,
    total_events: summary.total_events,
    gaza_displaced: summary.gaza_displaced,
    west_bank_displaced: summary.west_bank_displaced,
  }
}
