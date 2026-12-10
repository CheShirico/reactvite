import { MAX_QUANTITY } from '../shared/order.ts'

interface Props {
  name: string
  quantity: number
  onChange: (quantity: number) => void
}

export function Stepper({ name, quantity, onChange }: Props) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(quantity - 1)} aria-label={`Убрать одну штуку: ${name}`}>
        −
      </button>
      <span>{quantity}</span>
      <button type="button" onClick={() => onChange(quantity + 1)} disabled={quantity >= MAX_QUANTITY} aria-label={`Добавить одну штуку: ${name}`}>
        +
      </button>
    </div>
  )
}
