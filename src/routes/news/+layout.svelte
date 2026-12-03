<script lang="ts">
  let { children } = $props()
</script>

<div class="news">
  <main class="news__main">
    {@render children?.()}
  </main>

  <footer class="news__footer">
    News: <a
      href="https://worldnewsapi.com/"
      target="_blank"
      rel="noopener noreferrer"
      class="news__link">World News API</a
    >
  </footer>
</div>

<style lang="scss">
  @use '../../styles/global.scss' as *;

  .news {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background: $primary;
    color: $secondary;
    font-family: $sans-text;
  }

  // the menu is in the side panel now
  .news__main {
    flex: 1;
    width: 100%;
    max-width: 80rem;
    margin: 0 auto;
    padding: 1.5rem 1rem 1rem 1rem;
  }

  .news__footer {
    padding: 1.5rem 1rem;
    text-align: center;
    font-size: clamped(7px, 9px, 380px, 1920px);
    color: $accent1;
    text-transform: uppercase;
    letter-spacing: 0.14em;
  }

  .news__link {
    color: $accent2;

    &:hover {
      text-decoration: underline;
    }
  }
</style>
