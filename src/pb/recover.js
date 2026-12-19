// PocketBase 0.26 registers the listener synchronously, before the POST.
// Recover the same listener so a retry cannot duplicate event delivery.
let recovery
function reconnect(rt) {
  if (!recovery) recovery = (async () => {
    for (const delay of [350, 1500, 4000]) {
      await new Promise(resolve => setTimeout(resolve, delay))
      if (!rt.hasSubscriptionListeners()) return
      try { await rt.connect(); return } catch (error) {
        if (delay === 4000 || (error.status && error.status !== 404)) throw error
      }
    }
  })().finally(() => { recovery = undefined })
  return recovery
}

export async function subscribe(rt, topic, callback, options) {
  if (typeof rt.getSubscriptionsByTopic !== "function" || typeof rt.connect !== "function") {
    return rt.subscribe(topic, callback, options)
  }
  const listeners = () => Object.values(rt.getSubscriptionsByTopic(topic)).flat()
  const before = new Set(listeners())
  const pending = rt.subscribe(topic, callback, options)
  const added = listeners().find(fn => !before.has(fn))
  try { return await pending } catch (error) {
    if (!added) throw error
    const remove = () => rt.unsubscribeByTopicAndListener(topic, added)
    if (error.status === 404 && /client id/i.test(error.response?.message || error.message)) {
      try { await reconnect(rt); return remove } catch (next) { error = next }
    }
    await remove().catch(() => {})
    throw error
  }
}
