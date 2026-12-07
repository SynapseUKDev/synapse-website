import * as api from '../psaAdminApi'

/**
 * Lets the learner PrescriptionForm run inside the admin preview. The learner vocabulary routes
 * sit behind the psa feature flag (Off while authoring), so the preview uses the admin picker
 * endpoint instead — same ranking, same lists.
 */
export const adminVocabApi = {
  async getChoices({ kind, version }) {
    const res = await api.searchVocab({ kind, q: '', version })
    return { items: (res.items || []).map((c) => ({ id: c.id, label: c.label, aliases: [] })) }
  },
  async searchProducts({ q, version }) {
    const res = await api.searchVocab({ kind: 'product', q, version })
    return { items: (res.items || []).map((p) => ({ id: p.id, name: p.label, dose_choices: p.dose_choices || [] })) }
  },
  async getProductsByIds({ ids, version }) {
    const out = []
    for (const id of ids) {
      const res = await api.searchVocab({ kind: 'product', q: id, version })
      const hit = (res.items || []).find((p) => p.id === id)
      if (hit) out.push({ id: hit.id, name: hit.label, dose_choices: hit.dose_choices || [] })
    }
    return { items: out }
  },
}
