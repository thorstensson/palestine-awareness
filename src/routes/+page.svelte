<script lang="ts">
  import { onMount } from 'svelte'
  import mapboxgl from 'mapbox-gl'
  import 'mapbox-gl/dist/mapbox-gl.css'

  let mapContainer: HTMLDivElement
  let map: any
  let markers: any[] = []
  let loading = true
  let errorMessage = ''
  let legendCompact = false

  // Mapbox token!
  import { PUBLIC_MAPBOX_TOKEN } from '$env/static/public'
  mapboxgl.accessToken = PUBLIC_MAPBOX_TOKEN

  onMount(async () => {
    // Fail loudly rather than letting Mapbox return an opaque 401
    if (!PUBLIC_MAPBOX_TOKEN) {
      console.error('PUBLIC_MAPBOX_TOKEN is not set — the map cannot load.')
      errorMessage = 'Map unavailable: missing Mapbox token.'
      loading = false
      return
    }

    // Fetch displacement events data
    try {
      const response = await fetch('/api/events')
      const data = await response.json()

      if (data.success) {
        markers = data.markers
        loading = false
        initializeMap()
      } else {
        errorMessage = data.error ?? 'Failed to load displacement data.'
        loading = false
      }
    } catch (error) {
      console.error('Failed to load events data:', error)
      errorMessage = 'Failed to load displacement data.'
      loading = false
    }
  })

  function initializeMap() {
    map = new mapboxgl.Map({
      container: mapContainer,
      style: 'mapbox://styles/mapbox/light-v11',
      center: [34.4668, 31.5017], // Gaza center
      zoom: 8,
      pitch: 0,
      bearing: 0,
    })

    map.on('load', () => {
      addDisplacementMarkers()
    })

    // Add navigation controls
    map.addControl(new mapboxgl.NavigationControl())
  }

  function addDisplacementMarkers() {
    // One feature per real location. Several events can share a coordinate —
    // they travel together in `events` and are listed in a grouped popup.
    const geojsonData = {
      type: 'FeatureCollection',
      features: markers.map((marker) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [marker.longitude, marker.latitude],
        },
        properties: {
          figure: marker.display_figure,
          type: marker.type,
          precise: marker.precise,
          event_count: marker.events.length,
          location: marker.events[0]?.location_name ?? '',
          // Mapbox flattens nested properties, so carry the list as JSON
          events: JSON.stringify(marker.events),
        },
      })),
    }

    // Add data source
    map.addSource('displacement-events', {
      type: 'geojson',
      data: geojsonData,
      cluster: true,
      clusterMaxZoom: 14,
      clusterRadius: 50,
      // a marker can hold several reports, so point_count counts locations,
      // not events — sum the reports so cluster labels match the side panel total
      clusterProperties: {
        event_total: ['+', ['get', 'event_count']],
      },
    })

    // Add cluster circles
    map.addLayer({
      id: 'clusters',
      type: 'circle',
      source: 'displacement-events',
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': [
          'step',
          ['get', 'event_total'],
          '#4a7c7b',
          10,
          '#1f4e4d',
          30,
          '#0a2625',
        ],
        'circle-radius': ['step', ['get', 'event_total'], 20, 10, 30, 30, 40],
        'circle-opacity': 0.85,
        'circle-stroke-width': 0,
      },
    })

    // Add cluster count labels
    map.addLayer({
      id: 'cluster-count',
      type: 'symbol',
      source: 'displacement-events',
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['to-string', ['get', 'event_total']],
        'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
        'text-size': 12,
      },
      paint: {
        'text-color': '#ffffff',
      },
    })

    // Add individual points
    map.addLayer({
      id: 'unclustered-point',
      type: 'circle',
      source: 'displacement-events',
      filter: ['!', ['has', 'point_count']],
      paint: {
        // disaster displacement is a different phenomenon to conflict —
        // don't let the two read as the same thing on the map
        'circle-color': [
          'case',
          ['==', ['get', 'type'], 'Disaster'],
          [
            'interpolate',
            ['linear'],
            ['get', 'figure'],
            0,
            '#c9a06a',
            1000,
            '#a9763c',
            10000,
            '#7d5424',
            50000,
            '#4d3213',
          ],
          [
            'interpolate',
            ['linear'],
            ['get', 'figure'],
            0,
            '#84a6a5',
            1000,
            '#4a7c7b',
            10000,
            '#1f4e4d',
            50000,
            '#0a2625',
          ],
        ],
        'circle-radius': [
          'interpolate',
          ['linear'],
          ['get', 'figure'],
          0,
          8,
          1000,
          12,
          10000,
          18,
          50000,
          25,
          100000,
          35,
        ],
        // an ADM2-or-coarser figure is a territory-wide total dropped on a
        // centroid, so draw it softer and outlined rather than as a hard point
        'circle-opacity': ['case', ['get', 'precise'], 0.8, 0.45],
        'circle-stroke-width': ['case', ['get', 'precise'], 0, 2],
        'circle-stroke-color': '#faf7ff',
        'circle-stroke-opacity': ['case', ['get', 'precise'], 0, 0.9],
      },
    })

    // Add click handlers for popups
    map.on('click', 'unclustered-point', (e: any) => {
      const coordinates = e.features[0].geometry.coordinates.slice()
      const props = e.features[0].properties

      let events: any[] = []
      try {
        events = JSON.parse(props.events)
      } catch (error) {
        console.error('Could not parse events for marker:', error)
        return
      }

      const locationHeader = props.location
        ? `<p class="popup-location">${escapeHtml(props.location)}</p>`
        : ''

      const countHeader =
        events.length > 1
          ? `<p class="popup-count">${events.length} reports at this location</p>`
          : ''

      const entries = events
        .map((event) => {
          // IDMC gives one figure per record, not per location, so a record
          // covering several places must not be read as that many displaced
          const spread =
            event.locations_count > 1
              ? `<span class="popup-note">figure covers ${event.locations_count} locations</span>`
              : ''

          const approximate = event.precise
            ? ''
            : `<span class="popup-note">approximate placement (${escapeHtml(event.accuracy)})</span>`

          return `
            <li class="popup-event">
              <p class="popup-event__head">
                <span class="popup-event__figure">${formatNumber(event.figure)}</span>
                <span class="popup-event__meta">${escapeHtml(event.displacement_type)} &#x2022; ${formatDateRange(event)}</span>
              </p>
              <div class="popup-body">${event.popup_text}</div>
              ${spread}
              ${approximate}
            </li>`
        })
        .join('')

      new mapboxgl.Popup({ maxWidth: '20rem' })
        .setLngLat(coordinates)
        .setHTML(
          `
          <div class="popup-content">
            ${locationHeader}
            ${countHeader}
            <ul class="popup-events">${entries}</ul>
          </div>
        `
        )
        .addTo(map)
    })

    // Change cursor on hover
    map.on('mouseenter', 'unclustered-point', () => {
      map.getCanvas().style.cursor = 'pointer'
    })

    map.on('mouseleave', 'unclustered-point', () => {
      map.getCanvas().style.cursor = ''
    })

    // Handle cluster clicks
    map.on('click', 'clusters', (e: any) => {
      const features = map.queryRenderedFeatures(e.point, {
        layers: ['clusters'],
      })
      const clusterId = features[0].properties.cluster_id
      map
        .getSource('displacement-events')
        .getClusterExpansionZoom(clusterId, (err: any, zoom: any) => {
          if (!err) {
            map.easeTo({
              center: features[0].geometry.coordinates,
              zoom: zoom,
            })
          }
        })
    })
  }

  function formatNumber(num: number) {
    return num.toLocaleString()
  }

  function escapeHtml(value: string) {
    return String(value ?? '').replace(
      /[&<>"']/g,
      (char) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[char] as string
    )
  }

  function formatDateRange(event: any) {
    const format = (value: string) =>
      new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })

    const start = event.displacement_start_date
    const end = event.displacement_end_date

    if (!start || !end) return format(event.displacement_date)
    return start === end ? format(start) : `${format(start)} – ${format(end)}`
  }
</script>

<svelte:head>
  <title>Stand with Palestine &#x2022; Gaza &amp; West Bank</title>
  <meta
    name="description"
    content="A dispatch from Palestine: six months of displacement mapped, the latest reporting from Gaza and the West Bank, and Palestinian voices in their own words."
  />
  <meta
    property="og:title"
    content="Palestine Dispatch • Gaza and the West Bank"
  />
  <meta
    property="og:description"
    content="A dispatch from Palestine: six months of displacement mapped, the latest reporting from Gaza and the West Bank, and Palestinian voices in their own words."
  />
  <meta property="og:image" content="/og-image.png" />
  <meta property="og:url" content="https://palestinedispatch.org" />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="canonical" href="https://palestinedispatch.org" />
  <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      "name": "Palestine Dispatch",
      "description": "A dispatch from Palestine: six months of displacement mapped, the latest reporting from Gaza and the West Bank, and Palestinian voices in their own words.",
      "applicationCategory": "DataVisualization",
      "browserRequirements": "Requires JavaScript",
      "url": "https://palestinedispatch.org"
    }
  </script>
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
  />
</svelte:head>

<div class="app">
  <!-- Map Container -->
  <main class="map-container">
    {#if loading}
      <div class="loading">
        <div class="loading-spinner"></div>
        <p>Loading data...</p>
      </div>
    {:else if errorMessage}
      <div class="loading">
        <p>{errorMessage}</p>
      </div>
    {/if}
    <div bind:this={mapContainer} class="map"></div>
  </main>

  <!-- Legend -->
  {#if !loading && !errorMessage}
    <div class="legend" class:legend--compact={legendCompact}>
      <div class="legend__header">
        <h3 class="legend__title">Human Scale:</h3>
        <button
          type="button"
          class="legend__toggle"
          aria-expanded={!legendCompact}
          aria-controls="legend-body"
          aria-label={legendCompact ? 'Show legend' : 'Hide legend'}
          onclick={() => (legendCompact = !legendCompact)}
        >
          {legendCompact ? '+' : '×'}
        </button>
      </div>
      <div class="legend__items" id="legend-body">
        <div class="legend__item">
          <div class="legend__circle legend__circle--small"></div>
          <span>1 - 1,000 people</span>
        </div>
        <div class="legend__item">
          <div class="legend__circle legend__circle--medium"></div>
          <span>1,000 - 10,000 people</span>
        </div>
        <div class="legend__item">
          <div class="legend__circle legend__circle--large"></div>
          <span>10,000+ people</span>
        </div>
        <div class="legend__item">
          <div class="legend__circle legend__circle--disaster"></div>
          <span>Disaster displacement</span>
        </div>
        <div class="legend__item">
          <div class="legend__circle legend__circle--approximate"></div>
          <span>Approximate placement</span>
        </div>
      </div>
      <p class="legend__source">
        Data: <a
          href="https://helix-tools-api.idmcdb.org/external-api/#/operations-tag-IDU"
          target="_blank"
          rel="noopener noreferrer"
          class="legend__link"
        >
          IDMC API
        </a> — last 180 days
      </p>
    </div>
  {/if}
</div>

<style lang="scss">
  @use '../styles/global.scss' as *;

  // fills the layout content area; the scroll lock is .shell--locked in
  // +layout.svelte, and the menu and figures are in the side panel
  .app {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overscroll-behavior: none;
    touch-action: pan-x pan-y;
    -webkit-overflow-scrolling: touch;
  }

  .map-container {
    flex: 1;
    position: relative;
    overscroll-behavior: none;
  }

  .map {
    width: 100%;
    height: 100%;
    overscroll-behavior: none;
    touch-action: pan-x pan-y;
  }

  .loading {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1.25rem;
    z-index: 1003;
    background: $accent3;
    padding: 2.5rem 2rem;
    border-radius: 0.5rem;
    color: $secondary;
    font-family: $sans-text;
  }

  .loading p {
    font-size: clamped(10px, 13px, 380px, 1920px);
    text-transform: uppercase;
    letter-spacing: 0.12em;
    margin: 0;
  }

  .loading-spinner {
    width: 3.75rem;
    height: 3.75rem;
    border: 0.25rem solid rgba($secondary, 0.15);
    border-top: 0.25rem solid $accent2;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }

  .legend {
    position: absolute;
    bottom: 0.625rem;
    left: 1rem;
    background: $primary;
    padding: 1rem;
    border-radius: 0.5rem;
    backdrop-filter: blur(10px);
    z-index: 1002;
    min-width: auto;
  }

  .legend__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .legend__toggle {
    flex-shrink: 0;
    width: 1.5rem;
    height: 1.5rem;
    margin: -0.25rem -0.25rem 0 0;
    padding: 0;
    border: none;
    background: none;
    color: $secondary;
    font-size: 1.125rem;
    line-height: 1;
    cursor: pointer;
  }

  .legend--compact {
    .legend__title {
      margin-bottom: 0;
    }

    .legend__items,
    .legend__source {
      display: none;
    }
  }

  .legend__title {
    margin: 0 0 0.5rem 0;
    font-size: clamped(11px, 13px, 380px, 1920px);
    color: $secondary;
    font-weight: 400;
    text-transform: uppercase;
    letter-spacing: 0.12em;
  }

  .legend__items {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
    color: $accent2;
  }

  .legend__item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: clamped(9px, 12px, 380px, 1920px);
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }

  .legend__circle {
    border-radius: 50%;
    flex-shrink: 0;
    width: 1.5625rem;
    height: 1.5625rem;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }

  .legend__circle::before {
    content: '';
    border-radius: 50%;
    position: absolute;
  }

  .legend__circle--small::before {
    width: 0.75rem;
    height: 0.75rem;
    background: #84a6a5;
  }

  .legend__circle--medium::before {
    width: 1.125rem;
    height: 1.125rem;
    background: #4a7c7b;
  }

  .legend__circle--large::before {
    width: 1.5625rem;
    height: 1.5625rem;
    background: #1f4e4d;
  }

  .legend__circle--disaster::before {
    width: 1.125rem;
    height: 1.125rem;
    background: #a9763c;
  }

  .legend__circle--approximate::before {
    width: 1.125rem;
    height: 1.125rem;
    background: rgba(74, 124, 123, 0.45);
    border: 2px solid rgba(250, 247, 255, 0.9);
  }

  .legend__source {
    font-size: clamped(8px, 9px, 380px, 1920px);
    color: $accent1;
    margin: 0.5rem 0 0 0;
    border-top: 1px solid #333;
    padding-top: 0.5rem;
    text-transform: uppercase;
    letter-spacing: 0.14em;
  }

  .legend__link {
    color: $accent2;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  :global(.mapboxgl-popup-content) {
    background: $primary;
    border-radius: 0.5rem;
    z-index: 1001 !important;
  }

  :global(.mapboxgl-popup) {
    z-index: 1001 !important;
  }

  :global(.popup-content) {
    color: $secondary;
    font-family: $sans-text;
    max-width: 18.75rem;
    background: $primary;
    border-radius: 0.5rem;
  }

  :global(.mapboxgl-ctrl-logo) {
    display: none !important;
  }

  :global(.popup-location) {
    margin: 0 0 0.75rem 0;
    font-size: 1rem;
    color: $accent2;
    border-bottom: 1px solid #333;
    padding-bottom: 0.5rem;
  }

  :global(.popup-count) {
    margin: -0.5rem 0 0.75rem 0;
    font-size: clamped(9px, 11px, 380px, 1920px);
    color: $accent1;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  :global(.popup-events) {
    list-style: none;
    margin: 0;
    padding: 0 0.5rem 0 0;
    max-height: 17rem;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: $accent1 transparent;
  }

  :global(.popup-events::-webkit-scrollbar) {
    width: 0.375rem;
  }

  :global(.popup-events::-webkit-scrollbar-track) {
    background: transparent;
  }

  :global(.popup-events::-webkit-scrollbar-thumb) {
    background: $accent1;
    border-radius: 0.1875rem;
  }

  :global(.popup-events::-webkit-scrollbar-thumb:hover) {
    background: $accent2;
  }

  // kill the stepper arrows WebKit adds at each end
  :global(.popup-events::-webkit-scrollbar-button) {
    display: none;
  }

  :global(.popup-event + .popup-event) {
    margin-top: 0.75rem;
    padding-top: 0.75rem;
    border-top: 1px solid #333;
  }

  :global(.popup-event__head) {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
    margin: 0 0 0.25rem 0;
  }

  :global(.popup-event__figure) {
    font-size: clamped(13px, 15px, 380px, 1920px);
    color: $accent2;
  }

  :global(.popup-event__meta) {
    font-size: clamped(9px, 11px, 380px, 1920px);
    color: $accent1;
  }

  :global(.popup-note) {
    display: block;
    margin-top: 0.25rem;
    font-size: clamped(9px, 10px, 380px, 1920px);
    color: $accent1;
    font-style: italic;
  }

  :global(.popup-body) {
    font-size: clamped(11px, 13px, 380px, 1920px);
    line-height: 1.5;
    color: $secondary;
  }

  :global(.popup-body b) {
    font-size: clamped(13px, 15px, 380px, 1920px);
    color: $accent2;
    font-family: $sans-text;
    font-weight: 400;
  }

  :global(.popup-content .source-link) {
    display: inline-block;
    margin-top: 0.5rem;
    color: $accent2;
    text-decoration: none;
  }

  :global(.popup-content .source-link:hover) {
    text-decoration: underline;
  }
</style>
