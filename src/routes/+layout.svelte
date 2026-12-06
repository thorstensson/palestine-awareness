<script lang="ts">
  import { page } from '$app/state'
  import { onNavigate } from '$app/navigation'
  import SidePanel from '$lib/components/SidePanel.svelte'

  let { children, data } = $props()

  // the map fills the screen and must never scroll; other pages scroll as usual
  const locked = $derived(page.route.id === '/')

  // a plain cross-fade between pages; browsers without view transitions,
  // and visitors who ask for reduced motion, navigate instantly as before
  onNavigate((navigation) => {
    if (
      !document.startViewTransition ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    return new Promise((resolve) => {
      document.startViewTransition(async () => {
        resolve()
        await navigation.complete
      })
    })
  })
</script>

<svelte:head>
  <link rel="icon" href="/favicon.ico" />
</svelte:head>

<div class="shell" class:shell--locked={locked}>
  <SidePanel summary={data.summary} />
  <div class="shell__content">
    {@render children?.()}
  </div>
</div>

<style lang="scss">
  @use '../styles/fonts';
  @use '../styles/variables' as *;

  // shared by every page; the map's scroll lock is .shell--locked, which
  // switches off on navigation (a global overflow rule would not)
  :global(html) {
    overscroll-behavior: none;
    // reserve the scrollbar's space on every page, so the layout doesn't
    // shift between the news pages (which scroll) and the map (which doesn't)
    scrollbar-gutter: stable;
  }

  :global(::view-transition-group(root)) {
    animation-duration: 250ms;
  }

  :global(body) {
    margin: 0;
    padding: 0;
    font-family: $sans-text;
    font-weight: 400;
    background: $primary;
    color: $primary;
    overscroll-behavior: none;
  }

  // panel first in the markup (menu first for keyboard and screen readers):
  // on top below 1024px, on the right above it
  .shell {
    display: flex;
    flex-direction: column;
    min-height: 100vh;

    @media (min-width: 1024px) {
      flex-direction: row-reverse;
    }
  }

  .shell--locked {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100vh; // fallback for browsers without dvh
    // vh is the large viewport (bars retracted), so on iOS the bottom of the
    // map, and the legend pinned to it, sat behind the browser's bottom bar
    height: 100dvh;
    min-height: 0; // drop .shell's 100vh minimum so the dvh height applies
    overflow: hidden;
  }

  .shell__content {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
</style>
