// Network calls for cloud saves (#2). Phones often drop the first request
// after the screen wakes or the app returns from the background, so a request
// that never reached the server is tried again a couple of times before sync
// calls itself offline.

/** The request never got an answer (no connection, or it was dropped on the way). */
export class Offline extends Error {
  constructor(cause?: unknown) {
    super('Couldn’t reach the save server.', { cause })
    this.name = 'Offline'
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * `fetch`, retried when the request fails without a response. A response of
 * any status is returned as is. Retrying is safe for this API: writes carry
 * If-Match, so a write that did land the first time comes back as a 412 the
 * sync already handles.
 */
export async function netFetch(url: string, init: RequestInit, delays: number[] = [400, 1500], doFetch: typeof fetch = (...a) => fetch(...a)): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await doFetch(url, init)
    } catch (e) {
      if (attempt >= delays.length) throw new Offline(e)
      await wait(delays[attempt])
    }
  }
}
