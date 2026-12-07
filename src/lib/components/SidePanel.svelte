<script lang="ts">
  import { page } from '$app/state'
  import type { DisplacementSummary } from '$lib/server/events'

  let { summary }: { summary: DisplacementSummary | null } = $props()
  const formatNumber = (value: number) => value.toLocaleString('en-GB')
</script>

<aside class="panel">
  <nav class="panel__nav">
    <a
      href="/"
      class="panel__link"
      aria-current={page.url.pathname === '/' ? 'page' : undefined}
    >
      Map
    </a>
    <a
      href="/news"
      class="panel__link"
      aria-current={page.url.pathname === '/news' ? 'page' : undefined}
    >
      News
    </a>
    <a
      href="/voices"
      class="panel__link"
      aria-current={page.url.pathname === '/voices' ? 'page' : undefined}
    >
      Voices
    </a>
  </nav>

  <div class="panel__info">
    <!-- two lines on the phone strip, three lines in the desktop column -->
    <p class="panel__title">
      <span class="panel__line">Palestine:</span>
      <span class="panel__line">No Way Home</span>
      <span class="panel__line panel__line--days">(Data: Last 180 Days)</span>
    </p>
    {#if summary}
      <div class="panel__stats">
        <div class="stat">
          <span class="stat__number">
            {formatNumber(summary.total_displaced)}
          </span>
          <span class="stat__label">Displaced</span>
        </div>
        <div class="stat">
          <span class="stat__number">{formatNumber(summary.total_events)}</span>
          <span class="stat__label">Events</span>
        </div>
        <div class="stat">
          <span class="stat__number">
            {formatNumber(summary.gaza_displaced)}
          </span>
          <span class="stat__label">Gaza</span>
        </div>
        <div class="stat">
          <span class="stat__number">
            {formatNumber(summary.west_bank_displaced)}
          </span>
          <span class="stat__label">W. Bank</span>
        </div>
      </div>
    {/if}
  </div>

  <div class="panel__aid">
    <a
      href="https://www.map.org.uk/"
      target="_blank"
      rel="noopener noreferrer"
      class="panel__link"
    >
      Medical Aid For Palestinians
    </a>
    <a
      href="https://www.palestinercs.org/en"
      target="_blank"
      rel="noopener noreferrer"
      class="panel__link"
    >
      Palestine Red Crescent Society
    </a>
    <a
      href="https://www.pcrf.net/"
      target="_blank"
      rel="noopener noreferrer"
      class="panel__link"
    >
      Palestine Childrens Relief Fund
    </a>
  </div>

  <a
    href="https://www.thomasthorstensson.com"
    target="_blank"
    rel="noopener noreferrer"
    class="panel__credit"
  >
    <span class="panel__byline">By Thomas</span>
  </a>
</aside>

<style lang="scss">
  @use '../../styles/global.scss' as *;

  // phones and small tablets: a strip across the top, the title on its own
  // full-width row so it stays on one line, figures, menu and bird below it
  .panel {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      'title title'
      'stats nav';
    align-items: center;
    column-gap: 1.25rem;
    padding: 1rem;
    background: $primary;
    z-index: 1002;
    font-size: clamped(11px, 13px, 380px, 1920px);

    // desktop: a full-height column on the right, menu, info, bird at the bottom
    @media (min-width: 1024px) {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 2.5rem;
      width: 18rem;
      flex-shrink: 0;
      height: 100vh;
      position: sticky;
      top: 0;
      padding: 1.5rem;
    }
  }

  .panel__nav {
    grid-area: nav;
    display: flex;
    gap: 0.75rem;
    margin-bottom: 2rem;

    @media (min-width: 1024px) {
      flex-direction: column;
      gap: 0.75rem;
    }
  }

  .panel__link {
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: $accent2;
    transition: color 0.2s ease;

    &:hover,
    &[aria-current='page'] {
      color: $secondary;
    }

    // phone strip: take back the letter-spacing after the last letter, so the
    // menu's right margin matches the title's left margin
    &:last-child {
      @media (max-width: 1023px) {
        margin-right: -0.12em;
      }
    }
  }

  .panel__info {
    // on the strip the title and figures go straight into the panel's grid
    display: contents;

    @media (min-width: 1024px) {
      display: block;
      flex: 0 0 auto;
    }
  }

  .panel__title {
    grid-area: title;
    margin: 0 0 1rem 0;
    font-weight: 400;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: $secondary;
  }

  .panel__line {
    @media (min-width: 1024px) {
      display: block;
    }

    // the day count starts its own line on the phone strip too
    &--days {
      display: block;
    }
  }

  .panel__stats {
    grid-area: stats;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;

    @media (min-width: 768px) {
      gap: 2rem;
    }

    & > :nth-child(2) {
      display: none;
    }

    // desktop: one figure per row
    @media (min-width: 1024px) {
      flex-direction: column;
      flex-wrap: nowrap;
      gap: 1.25rem;
    }
  }

  .stat {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  .stat__number {
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: $accent2;
  }

  .stat__label {
    margin-top: 0.25rem;
    font-size: clamped(10px, 12px, 380px, 1920px);
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: $accent2;
  }

  // desktop column only; with the panel's 2.5rem gap, the same space as
  // below the menu
  .panel__aid {
    display: none;

    @media (min-width: 1024px) {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      margin-top: 2rem;
    }
  }

  // desktop column only; hidden on the phone strip
  .panel__credit {
    flex-shrink: 0;
    display: none;
    align-items: center;
    gap: 0.5rem;
    line-height: 0;

    @media (min-width: 1024px) {
      display: inline-flex;
      margin-top: auto;
      align-self: flex-start;
      align-items: flex-end;
    }
  }

  .panel__byline {
    line-height: normal;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: $accent2;
    transition: color 0.2s ease;
    font-size: 0.625rem;
  }

  .panel__credit:hover .panel__byline {
    color: $secondary;
  }
</style>
