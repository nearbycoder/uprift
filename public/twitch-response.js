{
  const params = new URLSearchParams(location.hash.slice(1) || location.search.slice(1))
  history.replaceState(null, '', location.pathname)
  const state = params.get('state')
  if (state && /^[a-f0-9-]{36}$/.test(state)) {
    const channel = new BroadcastChannel('uprift-link-'+state)
    channel.postMessage({state,token:params.get('access_token')})
    channel.close()
    window.close()
  }
}
