/** "12 checked · 3 unchecked · 1 reported", or a dash when none of an import's questions are under review. */
export function reviewCounts(review) {
  if (!review?.under_review) return '—'
  return `${review.checked} checked · ${review.unchecked} unchecked · ${review.reported} reported`
}
