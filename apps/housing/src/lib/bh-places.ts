import branches from "@/data/bh-places.json";
import { computeDistanceKm } from "@/lib/geocoding";

// OpenStreetMap contributors, ODbL. Point or building center, not entrance.
export const brands = ["Sam’s Club", "McDonald’s"] as const;
export const bhPlaces = branches.map(place => {
  const shopping = place.name.startsWith("Sam");
  return { ...place, brand: shopping ? brands[0] : brands[1],
    color: shopping ? "#2563eb" : "#dc2626", symbol: shopping ? "S" : "M" };
});

export function closestPlaces(lat: number, lng: number) {
  return brands.flatMap(brand => {
    const nearest = bhPlaces.filter(place => place.brand === brand)
      .map(place => ({ ...place, km: computeDistanceKm(lat, lng, place.lat, place.lng) }))
      .sort((a, b) => a.km - b.km)[0];
    return nearest ? [nearest] : [];
  });
}
