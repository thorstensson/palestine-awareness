<script lang="ts">
  let { data } = $props()
</script>

<svelte:head>
  <title>Palestinian Voices &#x2022; Palestine Dispatch</title>
  <meta
    name="description"
    content="Voices from Palestine: essays and reports from the West Bank"
  />
</svelte:head>

<div class="voices">
  <main class="voices__main">
    <h1 class="heading">Voices</h1>

    {#if data.error}
      <p class="status">{data.error}</p>
    {:else if data.voices.length === 0}
      <p class="status">No voices right now.</p>
    {:else}
      <ul class="list">
        {#each data.voices as voice (voice.url)}
          <li class="voice">
            <h2 class="voice__title">{voice.title}</h2>
            <p class="voice__meta">
              {#if voice.author}<span>{voice.author}</span>{/if}
              {#if voice.date}<span>{voice.date}</span>{/if}
              <a
                href={voice.url}
                target="_blank"
                rel="noopener noreferrer"
                class="voice__link"
              >
                Read on Substack
              </a>
            </p>
          </li>
        {/each}
      </ul>
    {/if}
  </main>

  <footer class="voices__footer">
    Voices: <a
      href={data.sectionUrl}
      target="_blank"
      rel="noopener noreferrer"
      class="voices__credit"
    >
      The Floutist — Palestinian Voices
    </a>
  </footer>
</div>

<style lang="scss">
  @use '../../styles/global.scss' as *;

  .voices {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background: $primary;
    color: $secondary;
    font-family: $sans-text;
  }

  .voices__main {
    flex: 1;
    width: 100%;
    max-width: 80rem;
    margin: 0 auto;
    padding: 1.5rem 1rem 1rem 1rem;
  }

  // same heading as News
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

  // one narrow column of spoken lines: no cards, no images
  .list {
    list-style: none;
    max-width: 48rem;
    margin: 0;
    padding: 0;
  }

  .voice {
    margin: 0 0 clamped(48px, 96px, 380px, 1920px) 0;

    &:last-child {
      margin-bottom: 0;
    }
  }

  .voice__title {
    margin: 0 0 1rem 0;
    font-size: clamped(24px, 40px, 380px, 1920px);
    font-weight: 400;
    line-height: 1.2;
    color: $secondary;
  }

  .voice__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.75rem;
    margin: 0;
    font-size: clamped(11px, 13px, 380px, 1920px);
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: $accent2;

    // a dot between author, date and link
    > * + *::before {
      content: '•';
      margin-right: 0.75rem;
      color: $accent1;
    }
  }

  .voice__link {
    color: $secondary;

    &:hover {
      text-decoration: underline;
    }
  }

  .voices__footer {
    padding: 1.5rem 1rem;
    text-align: center;
    font-size: clamped(7px, 9px, 380px, 1920px);
    color: $accent1;
    text-transform: uppercase;
    letter-spacing: 0.14em;
  }

  .voices__credit {
    color: $accent2;

    &:hover {
      text-decoration: underline;
    }
  }
</style>
