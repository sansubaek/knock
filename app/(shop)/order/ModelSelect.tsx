import { MODEL_GROUPS } from '@/lib/shop/shop-catalog'

export function ModelSelect({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  return (
    <label>
      <span>휴대폰 기종</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">골라 주세요</option>
        {MODEL_GROUPS.map((g) =>
          g.open ? (
            <optgroup key={g.group} label={g.group}>
              {g.models.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </optgroup>
          ) : (
            <option key={g.group} disabled>
              {g.group} (준비 중)
            </option>
          ),
        )}
      </select>
    </label>
  )
}
