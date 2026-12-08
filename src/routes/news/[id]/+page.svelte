<script lang="ts">
  import { checkImage } from '$lib/images'

  let { data } = $props()
  const article = $derived(data.article)

  // hotlinked images can fail or be small logos: each stays out of the
  // layout until checked, then shows (true) or is dropped (false). Keyed by
  // id so one article's result doesn't carry over to the next
  let usableImages = $state<Record<number, boolean>>({})

  const meta = $derived(
    [article.source, article.date].filter(Boolean).join(' • ')
  )
</script>

<svelte:head>
  <title>{article.title} &#x2022; Palestine News</title>
  <meta name="description" content={article.excerpt} />
</svelte:head>

<article class="article">
  <a href="/news" class="article__back">← All news</a>

  <header class="article__header">
    <p class="article__meta">{meta}</p>
    <h1 class="article__title">{article.title}</h1>
    {#if article.authors.length > 0}
      <p class="article__authors">By {article.authors.join(', ')}</p>
    {/if}
  </header>

  {#if article.image && usableImages[article.id] !== false}
    <img
      src={article.image}
      alt=""
      referrerpolicy="no-referrer"
      use:checkImage={(usable) => (usableImages[article.id] = usable)}
      class="article__image"
      class:article__image--shown={usableImages[article.id] === true}
    />
  {/if}

  <div class="article__body">
    {#each article.paragraphs as paragraph}
      <p>{paragraph}</p>
    {/each}
  </div>

  <a
    href={article.url}
    target="_blank"
    rel="noopener noreferrer"
    class="article__source"
  >
    Read the original at {article.source}
  </a>
</article>

<style lang="scss">
  @use '../../../styles/global.scss' as *;

  .article {
    padding: 0.5rem 0 2rem 0;
  }

  .article__back,
  .article__meta,
  .article__authors {
    font-size: clamped(11px, 13px, 380px, 1920px);
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: $accent2;
  }

  .article__back {
    display: inline-block;
    margin-bottom: 1.5rem;

    &:hover {
      color: $secondary;
    }
  }

  // same space below as the News heading, whether it ends with the
  // writer's name or (when there is none) the title
  .article__header {
    margin-bottom: clamped(16px, 64px, 380px, 1920px);

    > :last-child {
      margin-bottom: 0;
    }
  }

  .article__meta {
    margin: 0 0 0.5rem 0;
  }

  .article__title {
    margin: 0 0 0.75rem 0;
    font-size: clamped(24px, 32px, 380px, 1920px);
    font-weight: 400;
    line-height: 1.25;
    color: $secondary;
    width: 100%;
    margin: clamped(16px, 20px, 380px, 1920px) 0
      clamped(16px, 20px, 380px, 1920px) 0;

    @include this-and-above('lg') {
      width: 70%;
    }
  }

  // colour comes from the shared rule above ($accent2, as the stats)
  .article__authors {
    margin: 0;
  }

  // still downloads while display: none, so it can be checked unseen
  .article__image {
    display: none;
    width: auto;
    max-width: 100%;

    @include this-and-above('lg') {
      max-width: 70%;
    }
    height: auto;
    margin: 0 0 clamped(16px, 64px, 380px, 1920px) 0;
    border-radius: 0.5rem;
    background: $accent3;
  }

  .article__image--shown {
    display: block;
    animation: fade-in 0.4s ease;
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .article__body p {
    margin: 0 0 1rem 0;
    font-size: clamped(14px, 16px, 380px, 1920px);
    line-height: 1.65;
    color: rgba($secondary, 0.88);
  }

  // book-style drop cap, sunk three lines; browsers without initial-letter
  // (Firefox) show a normal first letter
  .article__body p:first-child::first-letter {
    initial-letter: 3;
    margin-right: 0.5rem;
    color: $secondary;
  }

  .article__source {
    display: inline-block;
    margin-top: 1rem;
    font-size: clamped(10px, 12px, 380px, 1920px);
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: $accent2;

    &:hover {
      text-decoration: underline;
    }
  }
</style>
