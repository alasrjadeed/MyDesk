import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
} from 'lucide-react';

interface WeatherGlyphProps {
  code: number;
  className?: string;
}

export function WeatherGlyph({ code, className = 'h-7 w-7' }: WeatherGlyphProps) {
  if (code === 0 || code === 1) return <Sun className={className} strokeWidth={1.75} />;
  if (code === 2) return <CloudSun className={className} strokeWidth={1.75} />;
  if (code === 3) return <Cloud className={className} strokeWidth={1.75} />;
  if (code === 45 || code === 48) return <CloudFog className={className} strokeWidth={1.75} />;
  if (code >= 51 && code <= 57) return <CloudDrizzle className={className} strokeWidth={1.75} />;
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain className={className} strokeWidth={1.75} />;
  }
  if (code >= 71 && code <= 77) return <CloudSnow className={className} strokeWidth={1.75} />;
  if (code >= 95) return <CloudLightning className={className} strokeWidth={1.75} />;
  return <CloudSun className={className} strokeWidth={1.75} />;
}
