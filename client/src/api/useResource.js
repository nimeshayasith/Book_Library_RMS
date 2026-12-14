import { useEffect, useState } from 'react'
import { request } from './request'

export function useResource(path) {
  const [state, setState] = useState({})
  useEffect(() => {
    let active = true
    request(path).then(data => {
      if (active) setState({ path, data })
    }).catch(error => {
      if (active) setState({ path, error: error.message })
    })
    return () => { active = false }
  }, [path])
  return state.path === path ? state : {}
}
