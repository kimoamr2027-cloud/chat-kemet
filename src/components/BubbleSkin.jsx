import { bubbleVars } from '../assetRegistry.js'

// 💬 فقاعة 9-slice: الصورة في طبقة لوحدها ورا الكلام، والزوايا والزخارف مقاسها ثابت مهما طالت الرسالة
export default function BubbleSkin({ src, spec, className = '', children }) {
  if (!src) return <span dir="auto">{children}</span>
  return (
    <span className={`kb-bubble ${className}`} dir="rtl" style={bubbleVars(src, spec)}>
      <i className="kb-skin" aria-hidden="true" />
      <span className="kb-text" dir="auto">{children}</span>
    </span>
  )
}
