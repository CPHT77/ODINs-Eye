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

/** Name of the nearest town of some size, for things that come as a position or a grid square. */
export function townFinder(cities: [string, string, string, string, number, number, number][], least = 60_000) {
  const big = cities.filter((c) => c[6] >= least);
  return ([lon, lat]: [number, number]) => {
    let best = "";
    let d = Infinity;
    for (const c of big) {
      const k = ((c[5] - lon) * Math.cos((lat * Math.PI) / 180)) ** 2 + (c[4] - lat) ** 2;
      if (k < d) [d, best] = [k, c[0]];
    }
    return best;
  };
}
