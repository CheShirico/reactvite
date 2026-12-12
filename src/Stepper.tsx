import AddIcon from '@mui/icons-material/Add'
import RemoveIcon from '@mui/icons-material/Remove'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { MAX_QUANTITY } from '../shared/order.ts'

interface Props {
  name: string
  quantity: number
  onChange: (quantity: number) => void
}

/** Выбор количества: «− 1 +». */
export function Stepper({ name, quantity, onChange }: Props) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, minHeight: 42, border: 1, borderColor: 'divider', borderRadius: 1 }}>
      <IconButton color="primary" onClick={() => onChange(quantity - 1)} aria-label={`Убрать одну штуку: ${name}`}>
        <RemoveIcon fontSize="small" />
      </IconButton>
      <Typography component="span" sx={{ minWidth: '2ch', textAlign: 'center', fontWeight: 500 }}>
        {quantity}
      </Typography>
      <IconButton color="primary" onClick={() => onChange(quantity + 1)} disabled={quantity >= MAX_QUANTITY} aria-label={`Добавить одну штуку: ${name}`}>
        <AddIcon fontSize="small" />
      </IconButton>
    </Stack>
  )
}
