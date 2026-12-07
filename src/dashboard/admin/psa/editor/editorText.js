/** Editor messages (kept out of component files for React fast refresh). */
export function conflictMessage(details) {
  const rev = details?.current_revision ?? '?'
  const who = details?.updated_by_name || details?.updated_by || 'another admin'
  return `Someone else saved this draft (rev ${rev} by ${who}). Reload to see their changes, or copy your JSON first.`
}
