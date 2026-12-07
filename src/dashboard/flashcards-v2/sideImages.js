/** A card side's images in order; an older backend sends only the cover (media.front / media.back). */
export function sideImages(media, side) {
  const list = media?.[`${side}Images`]
  if (Array.isArray(list)) return list
  return media?.[side]?.url ? [media[side]] : []
}
