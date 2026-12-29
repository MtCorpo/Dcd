import React from 'react';

// Fallback mapy bez klucza Google: OpenStreetMap (embed, bez klucza API).
// Z kluczem VITE_GOOGLE_MAPS_API_KEY (sekret Actions) działa Google Maps
// jak w dillocrocodillo.ai.studio; bez klucza mapa nadal się pokazuje.
export const OsmFallbackMap: React.FC<{ className?: string; title?: string }> = ({
  className = 'h-full w-full min-h-[280px]',
  title = 'Mapa OpenStreetMap — fallback bez klucza Google Maps',
}) => (
  <div className={`relative overflow-hidden ${className}`}>
    <iframe
      title={title}
      src="https://www.openstreetmap.org/export/embed.html?bbox=14.0%2C49.0%2C24.2%2C54.9&layer=mapnik"
      className="absolute inset-0 h-full w-full border-0"
      loading="lazy"
    />
    <p className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 text-[11px] text-[#F5EFE0]">
      OpenStreetMap — dodaj sekret VITE_GOOGLE_MAPS_API_KEY, aby włączyć Google Maps
    </p>
  </div>
);
