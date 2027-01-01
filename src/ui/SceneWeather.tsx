import type { Weather } from '@questender/engine/types'
import './sceneWeather.css'

/** A page's weather, drawn over its picture. Loaded only by pages that have some; decorative, and never in the way of a click. */
export default function SceneWeather({ weather }: { weather: Weather }) {
  return (
    <span className={`weather weather-${weather}`} aria-hidden="true">
      <i />
      <i />
    </span>
  )
}
