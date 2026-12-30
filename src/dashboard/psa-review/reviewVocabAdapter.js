import * as api from './psaReviewApi'

/** Lets the learner PrescriptionForm search medicines through the reviewer routes, which ignore the psa switch. */
export const reviewVocabApi = {
  getChoices: ({ kind, version }, opts) => api.vocabularyChoices({ kind, version }, opts),
  searchProducts: ({ q, formType, version, page = 1 }, opts) => api.vocabularyProducts({ q, form_type: formType, version, page }, opts),
  getProductsByIds: ({ ids, version }, opts) => api.vocabularyProducts({ ids: ids.join(','), version }, opts),
}
