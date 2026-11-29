export async function isCookYourselfEnabled(): Promise<boolean> {
  const key =
    process.env.FLAGSMITH_SERVER_KEY ||
    process.env.FLAGSMITH_SERVER_SIDE_ENVIRONMENT_KEY ||
    process.env.NEXT_PUBLIC_FLAGSMITH_ENVIRONMENT_ID ||
    'XwttovMMSnU3HSHuwaDeBz'

  try {
    const res = await fetch('https://edge.api.flagsmith.com/api/v1/flags/', {
      headers: { 'X-Environment-Key': key },
      cache: 'no-store',
    })
    if (!res.ok) {
      console.warn(`Flagsmith returned status ${res.status}, falling back to true`)
      return true
    }
    const data = (await res.json()) as Array<{
      feature?: { name: string }
      enabled: boolean
    }>
    const flag = data.find((f) => f.feature?.name === 'cook_yourself_enabled')
    return flag ? flag.enabled : true
  } catch (err) {
    console.error('Error fetching Flagsmith flags:', err)
    return true
  }
}
