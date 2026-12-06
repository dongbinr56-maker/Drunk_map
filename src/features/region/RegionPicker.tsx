import { useEffect, useRef, useState } from 'react'
import { Check, MapPin, X } from 'lucide-react'
import { regions } from './regions'
import { fullRegionName } from './regionNames'

type Props = { region: string; close: () => void; select: (region: string) => void }
export default function RegionPicker({ region, close, select }: Props) {
  const [draft, setDraft] = useState(region)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current!
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    node.showModal()
    const savedOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      node.close()
      document.body.style.overflow = savedOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      className="region-picker"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
      aria-labelledby="region-picker-title"
    >
      <div className="picker-body">
        <div className="picker-heading">
          <div className="quick-icon jade">
            <MapPin size={24} />
          </div>
          <button className="icon-button" onClick={close} aria-label="지역 선택 닫기">
            <X size={21} />
          </button>
        </div>
        <h2 id="region-picker-title">관심 지역 선택</h2>
        <p>조회할 지역을 선택해 주세요.</p>
        <fieldset className="region-list">
          <legend className="sr-only">관심 지역</legend>
          {regions.map((name) => (
            <label className={'region-option' + (draft === name ? ' checked' : '')} key={name}>
              <input
                type="radio"
                name="region"
                value={name}
                checked={draft === name}
                onChange={() => setDraft(name)}
              />
              {fullRegionName(name)}
              {draft === name && <Check size={16} />}
            </label>
          ))}
        </fieldset>
        <button className="primary-button full-width" onClick={() => select(draft)}>
          선택 완료
        </button>
      </div>
    </dialog>
  )
}
