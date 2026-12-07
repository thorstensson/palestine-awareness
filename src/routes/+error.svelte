<script lang="ts">
  import { page } from '$app/state'
</script>

<svelte:head>
  <title>{page.status} &#x2022; Palestine Dispatch</title>
</svelte:head>

<main class="error">
  <h1 class="heading">{page.status}</h1>
  <p class="status">{page.error?.message}</p>
</main>

<style lang="scss">
  @use '../styles/global.scss' as *;

  // same column, heading and status line as News and Voices
  .error {
    flex: 1;
    width: 100%;
    max-width: 80rem;
    margin: 0 auto;
    padding: 1.5rem 1rem 1rem 1rem;
    color: $secondary;
    font-family: $sans-text;
  }

  .heading {
    margin: 0 0 clamped(32px, 64px, 380px, 1920px) 0;
    padding-bottom: 1rem;
    border-bottom: 1px double $accent1;
    font-size: clamped(36px, 64px, 380px, 1920px);
    font-weight: 400;
    line-height: 1.1;
    color: $secondary;
  }

  .status {
    margin: 3rem 0;
    text-align: center;
    font-size: clamped(10px, 13px, 380px, 1920px);
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: $accent2;
  }
</style>
