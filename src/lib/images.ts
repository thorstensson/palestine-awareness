import type { Action } from 'svelte/action'

/**
 * Publisher images narrower than this are usually logos or thumbnails that
 * fall apart when stretched across a card. A starting point, to be tuned.
 */
export const MIN_IMAGE_WIDTH = 480

/**
 * Reports whether a hotlinked image is usable: loaded, and wide enough.
 * Works for images that finished loading before hydration too, which a plain
 * onload handler can miss.
 */
export const checkImage: Action<HTMLImageElement, (usable: boolean) => void> = (
  img,
  report
) => {
  const evaluate = () => report(img.naturalWidth >= MIN_IMAGE_WIDTH)
  const fail = () => report(false)

  if (img.complete) {
    // complete with no width means it failed
    if (img.naturalWidth > 0) evaluate()
    else fail()
    return
  }

  img.addEventListener('load', evaluate, { once: true })
  img.addEventListener('error', fail, { once: true })

  return {
    destroy() {
      img.removeEventListener('load', evaluate)
      img.removeEventListener('error', fail)
    },
  }
}
