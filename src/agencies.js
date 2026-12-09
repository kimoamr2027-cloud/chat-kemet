import { useEffect, useState } from 'react'
import { pb } from './pb/client.js'

export const AGENCIES_ON = import.meta.env.VITE_BACKEND === 'pb'
const endpoint = '/api/kemet/agencies'

export const getAgencies = (query, signal) => pb.send(endpoint, { query, signal, requestKey: null })
export const agencyAction = (action, fields) => pb.send(endpoint, {
  method: 'POST', body: { ...fields, action }, requestKey: null,
})

export function useProfileAgency(uid) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!AGENCIES_ON || !uid) return
    const controller = new AbortController()
    getAgencies({ member: uid }, controller.signal).then(({ agency }) => {
      if (!controller.signal.aborted) setResult({ uid, agency })
    }).catch(() => {})
    return () => controller.abort()
  }, [uid])
  return result?.uid === uid ? result.agency : null
}
