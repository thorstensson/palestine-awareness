<script lang="ts">
  import { onMount } from 'svelte'
  import { checkImage } from '$lib/images'
  import type { NewsArticle } from '$lib/server/news'

  type Card = Pick<
    NewsArticle,
    'id' | 'title' | 'excerpt' | 'image' | 'date' | 'source'
  >

  // the page shows at once; the list loads inside it
  let articles = $state<Card[] | null>(null)
  let failed = $state(false)

  onMount(async () => {
    try {
      const response = await fetch('/api/news')
      if (!response.ok) throw new Error(`status ${response.status}`)
      articles = await response.json()
    } catch (error) {
      console.error('Failed to load news:', error)
      failed = true
    }
  })

  // publisher images are hotlinked: some fail, some are small logos. Each
  // stays invisible until checked, then shows (true) or is dropped (false)
  let usableImages = $state<Record<number, boolean>>({})

  /** First two and last two span half the row: 2 / 3 / 3 / 2 with ten. */
  const isWide = (index: number) =>
    index < 2 || index >= (articles?.length ?? 0) - 2
</script>

<svelte:head>
  <title>Palestine News &#x2022; Palestine Dispatch</title>
  <meta
    name="description"
    content="The latest news on Gaza, the West Bank and Palestine"
  />
</svelte:head>

<h1 class="heading">News</h1>

{#if failed}
  <p class="status">News is unavailable right now. Please try again later.</p>
{:else if articles === null}
  <p class="status">Loading…</p>
{:else if articles.length === 0}
  <p class="status">No articles right now.</p>
{:else}
  <ul class="articles">
    {#each articles as article, index (article.id)}
      {@const hasImage = article.image && usableImages[article.id] !== false}
      <li class="item" class:item--wide={isWide(index)}>
        <a href="/news/{article.id}" class="card">
          {#if hasImage}
            <img
              src={article.image}
              alt=""
              loading="lazy"
              referrerpolicy="no-referrer"
              use:checkImage={(usable) => (usableImages[article.id] = usable)}
              class="card__image"
              class:card__image--shown={usableImages[article.id] === true}
            />
          {/if}
          <div class="card__text">
            {#if article.source}
              <span class="card__tag">{article.source}</span>
            {/if}
            <h2 class="card__title">{article.title}</h2>
            {#if article.date}
              <p class="card__date">{article.date}</p>
            {/if}
            <p class="card__excerpt">{article.excerpt}</p>
          </div>
        </a>
      </li>
    {/each}
  </ul>
{/if}

<style lang="scss">
  @use '../../styles/global.scss' as *;

  .heading {
    margin: 0 0 clamped(32px, 64px, 380px, 1920px) 0;
    padding-bottom: 1rem;
    // full width of the content area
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

  .articles {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 1.5rem;
    grid-template-columns: 1fr;

    @media (min-width: 640px) {
      grid-template-columns: repeat(2, 1fr);
    }

    // six columns: wide cards span three, the rest two
    @media (min-width: 1024px) {
      grid-template-columns: repeat(6, 1fr);
    }
  }

  .item {
    @media (min-width: 1024px) {
      grid-column: span 2;
    }
  }

  .item--wide {
    @media (min-width: 1024px) {
      grid-column: span 3;
    }
  }

  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    height: 100%;
    // extra height goes to the image: the text sits at the bottom
    min-height: 26.25rem;
    overflow: hidden;
    border-radius: 0.5rem;
    background: $accent3;

    &:hover .card__title {
      text-decoration: underline;
    }
  }

  .item--wide .card {
    @media (min-width: 1024px) {
      min-height: 32.25rem;
    }
  }

  .card__image {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transition: opacity 0.4s ease;
  }

  .card__image--shown {
    opacity: 1;
  }

  // dark gradient under the text so it stays readable on any image
  .card__text {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 4rem 1.25rem 1.25rem 1.25rem;
    background: linear-gradient(
      to top,
      rgba(0, 0, 0, 0.9) 0%,
      rgba(0, 0, 0, 0.7) 60%,
      rgba(0, 0, 0, 0) 100%
    );
  }

  .card__tag {
    margin-bottom: 0.625rem;
    padding: 0.25rem 0.5rem;
    background: $secondary;
    color: $primary;
    font-size: clamped(8px, 10px, 380px, 1920px);
    text-transform: uppercase;
    letter-spacing: 0.12em;
  }

  .card__title {
    margin: 0 0 0.5rem 0;
    font-size: clamped(16px, 20px, 380px, 1920px);
    font-weight: 500;
    line-height: 1.25;
    color: $secondary;
  }

  .item--wide .card__title {
    @media (min-width: 1024px) {
      font-size: clamped(20px, 28px, 1024px, 1920px);
    }
  }

  .card__date {
    margin: 0 0 0.5rem 0;
    font-size: clamped(8px, 10px, 380px, 1920px);
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: $accent2;
  }

  .card__excerpt {
    margin: 0;
    font-size: clamped(12px, 14px, 380px, 1920px);
    line-height: 1.5;
    color: rgba($secondary, 0.8);
  }
</style>
