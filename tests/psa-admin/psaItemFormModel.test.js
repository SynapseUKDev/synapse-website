import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  createEmptyRecord,
  formToRecord,
  issuePathToField,
  issueCountsByTab,
  optionsInOrder,
  recordToForm,
  setIn,
  sortSbaOptions,
} from '../../src/dashboard/admin/psa/editor/psaItemFormModel'
import { moveItem } from '../../src/dashboard/admin/psa/editor/listOps'

const here = dirname(fileURLToPath(import.meta.url))
const neutral = readFileSync(join(here, '../../../synapse-backend/src/__tests__/fixtures/psa/neutral.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l))

describe('psaItemFormModel', () => {
  for (const record of neutral) {
    it(`${record.external_id} round-trips unchanged`, () => {
      expect(formToRecord(recordToForm(record))).toEqual(record)
    })
  }

  it('gives list entries stable keys that survive reordering', () => {
    const man = neutral.find((r) => r.item_type === 'MAN')
    const form = recordToForm(man)
    const keysBefore = form.candidate_content.options.map((o) => o._key)
    const moved = setIn(form, ['candidate_content', 'options'], moveItem(form.candidate_content.options, 0, 4))
    expect(moved.candidate_content.options.map((o) => o._key)).toEqual([...keysBefore.slice(1), keysBefore[0]])
    // Feedback is keyed by option_id, so it stays with its option.
    const rec = formToRecord(moved)
    const first = man.candidate_content.options[0]
    expect(rec.candidate_content.options[4]).toEqual(first)
    expect(rec.feedback.per_option?.[first.option_id]).toEqual(man.feedback.per_option?.[first.option_id])
  })

  it('reordering REV rows and PWS rules keeps keys and ids attached', () => {
    const rev = recordToForm(neutral.find((r) => r.item_type === 'REV'))
    const rows = rev.candidate_content.prescriptions
    const moved = moveItem(rows, 5, 0)
    expect(moved[0]).toBe(rows[5])
    expect(moved[0].row_id).toBe('rx_6')
    const pws = recordToForm(neutral.find((r) => r.item_type === 'PWS'))
    expect(pws.mark_scheme.dosage_rules.every((r) => r._key)).toBe(true)
  })

  it('"Sort options" applies the alphabetical rule with number- and Greek-leading texts first', () => {
    const options = [
      { option_id: 'opt_a', text: 'Warfarin dose review' },
      { option_id: 'opt_b', text: 'β-blocker review' },
      { option_id: 'opt_c', text: 'Apixaban review' },
      { option_id: 'opt_d', text: '10 mg once daily' },
      { option_id: 'opt_e', text: '2 mg once daily' },
    ]
    expect(optionsInOrder(options)).toBe(false)
    const sorted = sortSbaOptions(options)
    expect(sorted.map((o) => o.option_id)).toEqual(['opt_e', 'opt_d', 'opt_b', 'opt_c', 'opt_a'])
    expect(optionsInOrder(sorted)).toBe(true)
  })

  it('maps validator paths to editor tabs and field ids', () => {
    expect(issuePathToField('$.candidate_content.options[2].text')).toEqual({ tab: 'answer', fieldId: 'psa-f-candidate_content-options-2-text' })
    expect(issuePathToField('$.mark_scheme.product_rules[1].product_id').tab).toBe('marking')
    expect(issuePathToField('$.candidate_content.task.lead_in').tab).toBe('case')
    expect(issuePathToField('$.references').tab).toBe('tags')
    expect(issuePathToField('$.self_test[0]').tab).toBe('selftests')
    expect(issueCountsByTab([{ path: '$.references' }, { path: '$.textbook_links[0].anchor' }, { path: '$.mark_scheme.task_b.max' }])).toEqual({ tags: 2, marking: 1 })
  })

  it('creates an empty record of every type with the right marks and scorer', () => {
    expect(createEmptyRecord('PWS', 'PSA-PWS-0001')).toMatchObject({ maximum_marks: 10, scorer_version: 'pws_v1' })
    expect(createEmptyRecord('REV', 'PSA-REV-0001').candidate_content.prescriptions).toHaveLength(6)
    expect(createEmptyRecord('ADR', 'PSA-ADR-0001').candidate_content.options).toHaveLength(5)
  })
})
