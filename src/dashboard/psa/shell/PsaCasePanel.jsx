import React from 'react'
import PsaPanel from '../renderers/PsaPanel'
import TextBlock from '../TextBlock'

function patientLine(p) {
  if (!p) return null
  const parts = []
  if (typeof p.age === 'number') parts.push(`${p.age} years`)
  else if (typeof p.age_months === 'number') parts.push(`${p.age_months} months`)
  if (p.sex) parts.push(p.sex)
  if (typeof p.weight_kg === 'number') parts.push(`${p.weight_kg} kg`)
  if (typeof p.height_cm === 'number') parts.push(`${p.height_cm} cm`)
  return parts.length ? parts.join(' · ') : null
}

function Rows({ block }) {
  const rows = block.rows || []
  if (rows.length && !Array.isArray(rows[0])) {
    const hasRef = rows.some((r) => r.ref_interval)
    const hasTime = rows.some((r) => r.sampled_at)
    return (
      <div className="tablewrap">
        <table aria-label={block.title}>
          <thead>
            <tr>
              <th scope="col">Test</th>
              <th scope="col">Result</th>
              {hasRef ? <th scope="col">Reference interval</th> : null}
              {hasTime ? <th scope="col">Sampled</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <th scope="row">{r.name}</th>
                <td>
                  {r.value}
                  {r.unit ? ` ${r.unit}` : ''}
                </td>
                {hasRef ? <td>{r.ref_interval || ''}</td> : null}
                {hasTime ? <td>{r.sampled_at || ''}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  const [head, ...body] = rows
  return (
    <div className="tablewrap">
      <table aria-label={block.title}>
        <thead>
          <tr>
            {(head || []).map((c, i) => (
              <th scope="col" key={i}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, i) => (
            <tr key={i}>
              {row.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Case presentation (cyan panel, T075): patient line and ordered case blocks. */
export default function PsaCasePanel({ caseData, setting, assets = [] }) {
  const patient = patientLine(caseData?.patient)
  return (
    <PsaPanel title="Case presentation" icon="file" variant="case" tag={setting}>
      <div className="pad">
        {patient ? <p className="small">{patient}</p> : null}
        {(caseData?.blocks || []).map((block, i) => (
          <div key={i}>
            <TextBlock id={`case:${i + 1}`}>
              {i > 0 || block.kind !== 'presenting_complaint' ? <h3>{block.title}</h3> : null}
              {block.text ? <p>{block.text}</p> : null}
              {block.rows ? <Rows block={block} /> : null}
            </TextBlock>
          </div>
        ))}
        {assets
          .filter((a) => a.type === 'image' && a.url)
          .map((a) => (
            <figure key={a.asset_id}>
              <img src={a.url} alt={a.alt_text} loading="lazy" />
              {a.credit ? <figcaption className="small">{a.credit}</figcaption> : null}
            </figure>
          ))}
      </div>
    </PsaPanel>
  )
}
