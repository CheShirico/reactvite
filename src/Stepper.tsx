import { Button } from '@/components/ui/button'
import { MinusIcon, PlusIcon } from 'lucide-react'
import { MAX_QUANTITY } from '../shared/order.ts'

interface Props {
  name: string
  quantity: number
  onChange: (quantity: number) => void
  max?: number
}

/** Выбор количества: «− 1 +». */
export function Stepper({ name, quantity, onChange, max = MAX_QUANTITY }: Props) {
  return (
    <div className="flex h-9 shrink-0 items-center justify-between gap-1 rounded-md border bg-background px-px shadow-xs">
      <Button variant="ghost" size="icon-sm" onClick={() => onChange(quantity - 1)} aria-label={`Убрать одну штуку: ${name}`}>
        <MinusIcon />
      </Button>
      <span className="min-w-[2ch] text-center font-medium tabular-nums">{quantity}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => onChange(quantity + 1)}
        disabled={quantity >= max}
        aria-label={`Добавить одну штуку: ${name}`}
      >
        <PlusIcon />
      </Button>
    </div>
  )
}
