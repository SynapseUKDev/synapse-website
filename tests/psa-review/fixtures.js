/** Neutral test questions, not clinical content. */
export const SBA = {
  external_id: 'PSA-MAN-0001',
  item_type: 'MAN',
  section_label: 'Planning Management',
  section_number: 3,
  maximum_marks: 2,
  vocab_version: null,
  candidate_content: {
    case: { patient: { age: 40, sex: 'female' }, blocks: [{ kind: 'presenting_complaint', title: 'Case', text: 'Fixture case text.' }] },
    task: { lead_in: 'Which fixture option is best?' },
    options: [
      { option_id: 'a', text: 'Alpha' },
      { option_id: 'b', text: 'Bravo' },
    ],
  },
  assets: [],
  edit_revision: 3,
  my_state: 'to_do',
  previous_id: null,
  next_id: 'v2',
}

export const REVIEW = {
  state: 'scored',
  outcome: 'correct',
  item_type: 'MAN',
  status_text: 'Correct: 2 of 2 marks',
  your_answer: { display: 'Bravo' },
  expected: { option_id: 'b', display: 'Bravo' },
  explanations: { quick: 'Quick text.', detailed: 'Detailed text.', eli5: 'Simple text.' },
  reasoning: 'Reasoning text.',
  option_feedback: [{ option_id: 'a', text: 'Alpha feedback.' }],
  field_outcomes: [],
  references: [{ title: 'Fixture reference', publisher: 'Fixture', url: 'https://example.org/x' }],
  no_rule_for_answer: false,
  mark_scheme_summary: ['Correct answer: Bravo (2 marks).'],
}

export const REV = {
  ...SBA,
  external_id: 'PSA-REV-0001',
  item_type: 'REV',
  section_label: 'Prescription Review',
  candidate_content: {
    case: { blocks: [{ kind: 'presenting_complaint', title: 'Case', text: 'Fixture chart case.' }] },
    tasks: {
      A: { text: 'Fixture question A?', required_selection_count: 1 },
      B: { text: 'Fixture question B?', required_selection_count: 1 },
    },
    prescriptions: [
      { row_id: 'r1', medicine: 'Fixturol', dose: '1 unit', route: 'Oral', frequency: 'Daily' },
      { row_id: 'r2', medicine: 'Testamycin', dose: '2 units', route: 'Oral', frequency: 'Daily' },
    ],
  },
}

export const PWS = {
  ...SBA,
  external_id: 'PSA-PWS-0001',
  item_type: 'PWS',
  section_label: 'Prescribing',
  vocab_version: 'fixture-1',
  candidate_content: {
    case: { blocks: [{ kind: 'presenting_complaint', title: 'Case', text: 'Fixture prescribing case.' }] },
    task: { lead_in: 'Write one fixture prescription.' },
    form_type: 'hospital_regular',
    editable_fields: ['product', 'dose', 'route', 'frequency'],
  },
}
