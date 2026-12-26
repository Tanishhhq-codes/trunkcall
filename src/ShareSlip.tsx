import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout'
import { HStack } from '@astryxdesign/core/Stack'
import { Download, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Job } from '../shared/core.ts'
import { asText, drawSlip } from './share.ts'

const save = ({ file, url }: { file: File; url: string }) => Object.assign(document.createElement('a'), { href: url, download: file.name }).click()

/** See the slip before it goes anywhere. Nothing is sent until the user picks where. */
export function ShareSlip({ job }: { job: Job }) {
  const [open, setOpen] = useState(false)
  const [made, setMade] = useState<{ file: File; url: string }>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open) return
    let gone = false
    setError('')
    drawSlip(job).then(async (b) => {
      // A data address, because the site's security policy allows no other kind of made-up picture.
      const url = await new Promise<string>((ok) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.readAsDataURL(b) })
      if (!gone) setMade({ url, file: new File([b], `${job.what.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').slice(0, 40)}-slip.png`, { type: 'image/png' }) })
    }, (e: Error) => setError(e.message))
    return () => { gone = true; setMade(undefined) }
  }, [open, job])
  const canShare = made && navigator.canShare?.({ files: [made.file] })
  return (
    <>
      <Button size="lg" label="Share this slip" icon={<Share2 size={16} />} onClick={() => setOpen(true)} />
      {open && (
        <Dialog isOpen onOpenChange={() => setOpen(false)} width={560}>
          <Layout height="fill" header={<DialogHeader title="Share this slip" subtitle="A picture of the answers, without phone numbers or your name." onOpenChange={() => setOpen(false)} />}
            content={<LayoutContent padding={4}>{error ? <Banner status="error" title={error} /> : made ? <img src={made.url} alt={asText(job)} className="mx-auto max-h-[60vh] rounded-container" /> : null}</LayoutContent>}
            footer={<LayoutFooter><HStack gap={2} hAlign="end" wrap="wrap">
              <Button label="Send as text on WhatsApp" href={`https://wa.me/?text=${encodeURIComponent(asText(job))}`} target="_blank" rel="noopener noreferrer" />
              <Button label="Save picture" variant={canShare ? 'secondary' : 'primary'} icon={<Download size={16} />} isDisabled={!made} onClick={() => made && save(made)} />
              {canShare && <Button label="Share picture" variant="primary" icon={<Share2 size={16} />} onClick={() => void navigator.share({ files: [made.file] }).catch(() => {})} />}
            </HStack></LayoutFooter>} />
        </Dialog>
      )}
    </>
  )
}
