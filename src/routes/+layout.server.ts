import type { LayoutServerLoad } from './$types'
import { getSummary } from '$lib/server/events'

/** The side panel shows the displacement figures on every page. */
export const load: LayoutServerLoad = async () => {
  try {
    return { summary: await getSummary() }
  } catch (error) {
    // the panel still renders its menu without figures
    console.error('Error loading displacement summary:', error)
    return { summary: null }
  }
}
