// خانة رقم كوينز للأدمن: بتعرض وبتكتب بوحدة العرض، وبترجّع الرقم الداخلي (cu.js)
import { useEffect, useState } from 'react'
import { cvS, inC } from '../cu.js'

export default function CoinInput({ value, onChange, min, max, ...rest }) {
  const [text, setText] = useState(cvS(value ?? ''))
  useEffect(() => { if (inC(text) !== Number(value || 0)) setText(cvS(value ?? '')) }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input {...rest} type="number" inputMode="numeric"
      min={min == null ? undefined : cvS(min)} max={max == null ? undefined : cvS(max)}
      value={text} onChange={(e) => { setText(e.target.value); onChange(inC(e.target.value)) }} />
  )
}
