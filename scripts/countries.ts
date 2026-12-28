type Ring = [number, number][];
const inside = (x: number, y: number, ring: Ring) => {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
};

/** Tells the country at a position by its borders; at sea there is none. */
export function countryFinder(features: any[], code: (name: string) => string | undefined) {
  const parts = features.flatMap((f) => {
    const iso = code(f.id) ?? code(f.properties.name);
    const polygons: Ring[][] = f.geometry?.type === "Polygon" ? [f.geometry.coordinates] : (f.geometry?.coordinates ?? []);
    return iso ? polygons.map((rings) => ({ iso, rings })) : [];
  });
  return (x: number, y: number) => parts.find(({ rings }) => inside(x, y, rings[0]) && !rings.slice(1).some((r) => inside(x, y, r)))?.iso;
}
