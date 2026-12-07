import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import PsaPublishDialog from '../../src/dashboard/admin/psa/editor/PsaPublishDialog.jsx'

describe('publish dialog', () => {
  it('needs a 20-character note and the typed PUBLISH, and shows the affected attempts', () => {
    const onPublish = vi.fn()
    render(<PsaPublishDialog open versionNumber={3} affectedAttempts={12} onPublish={onPublish} onClose={() => {}} />)
    expect(screen.getByText(/12 answered attempts used earlier versions/)).toBeInTheDocument()
    const publish = screen.getByRole('button', { name: 'Publish' })
    expect(publish).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Release note/), { target: { value: 'Too short' } })
    fireEvent.change(screen.getByLabelText('Type PUBLISH to confirm'), { target: { value: 'PUBLISH' } })
    expect(publish).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Release note/), { target: { value: 'Corrected the dose in option C.' } })
    expect(publish).toBeEnabled()
    fireEvent.change(screen.getByLabelText('Type PUBLISH to confirm'), { target: { value: 'publish' } })
    expect(publish).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Type PUBLISH to confirm'), { target: { value: 'PUBLISH' } })
    fireEvent.click(publish)
    expect(onPublish).toHaveBeenCalledWith({ releaseNote: 'Corrected the dose in option C.', regrade: 'none' })
  })

  it('offers the regrade choice, with rescoring arriving with report handling', () => {
    render(<PsaPublishDialog open versionNumber={2} affectedAttempts={0} onPublish={() => {}} onClose={() => {}} />)
    expect(screen.getByLabelText(/No regrade/)).toBeChecked()
    expect(screen.getByLabelText(/Rescore affected attempts/)).toBeDisabled()
    expect(screen.getByLabelText(/Exclude from totals/)).toBeDisabled()
  })
})
