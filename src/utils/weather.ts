import type { LocationConfig, WeatherCache } from '../types';

export function weatherCodeLabel(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code === 1) return 'Mainly Clear';
  if (code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Light Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Fair';
}

export function windCompass(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8] ?? 'N';
}

export function aqiLabel(aqi: number): string {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Sensitive';
  if (aqi <= 200) return 'Unhealthy';
  return 'Very Unhealthy';
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

export async function fetchLiveWeather(location: LocationConfig): Promise<WeatherCache> {
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&wind_speed_unit=kn`;

  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${location.lat}&longitude=${location.lon}` +
    `&current=us_aqi,pm2_5,uv_index`;

  const [weatherRes, aqRes] = await Promise.allSettled([
    fetchWithTimeout(weatherUrl),
    fetchWithTimeout(aqUrl),
  ]);

  if (weatherRes.status !== 'fulfilled' || !weatherRes.value.ok) {
    throw new Error('Weather service unavailable');
  }
  const data = await weatherRes.value.json();
  const cur = data.current;
  const daily = data.daily;

  let aqi: number | undefined;
  let pm25: number | undefined;
  let uvIndex: number | undefined;
  if (aqRes.status === 'fulfilled' && aqRes.value.ok) {
    try {
      const aqData = await aqRes.value.json();
      const aqCur = aqData?.current;
      if (typeof aqCur?.us_aqi === 'number') aqi = Math.round(aqCur.us_aqi);
      if (typeof aqCur?.pm2_5 === 'number') pm25 = Number(aqCur.pm2_5.toFixed(1));
      if (typeof aqCur?.uv_index === 'number') uvIndex = Number(aqCur.uv_index.toFixed(1));
    } catch {
      // Ignore optional air-quality parse issues
    }
  }

  const days = Array.isArray(daily?.time)
    ? daily.time.slice(0, 7).map((date: string, i: number) => ({
        date,
        code: Number(daily.weather_code?.[i] ?? 1),
        maxTemp: Math.round(Number(daily.temperature_2m_max?.[i] ?? 24)),
        minTemp: Math.round(Number(daily.temperature_2m_min?.[i] ?? 18)),
      }))
    : [];

  return {
    locationId: location.id,
    fetchedAt: Date.now(),
    temp: Math.round(Number(cur.temperature_2m)),
    feelsLike: Math.round(Number(cur.apparent_temperature)),
    humidity: Math.round(Number(cur.relative_humidity_2m)),
    windKts: Math.round(Number(cur.wind_speed_10m)),
    windDirDeg: Math.round(Number(cur.wind_direction_10m)),
    pressureHpa: Math.round(Number(cur.surface_pressure)),
    code: Number(cur.weather_code ?? 1),
    daily: days,
    aqi,
    pm25,
    uvIndex,
    isFallback: false,
  };
}

