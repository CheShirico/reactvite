import SvgIcon from '@mui/material/SvgIcon'
import type { ReactNode } from 'react'
import type { ArtKind } from '../shared/catalog.ts'

const drawings: Record<ArtKind, ReactNode> = {
  cobbler: <path d="M38 38h44l-7 66H45zM42 38l6-14h24l6 14M52 24v-9h16v9M41 52h38" />,
  boston: <path d="M30 34h34l-6 70H36zM68 50h24l-4 54H72zM31 46h32M69 60h22" />,
  jigger: <path d="M38 18h44L66 60h-12zM54 60h12l12 44H42zM44 32h32M48 90h24" />,
  spoon: <path d="M70 14 52 84M64 22l8 8M61 34l8 8M58 46l8 8M52 84c-12 0-18 16-8 22s20-6 16-18c-2-3-5-4-8-4z" />,
  strainer: <path d="M30 52a26 26 0 1 0 52 0 26 26 0 1 0-52 0M40 52a16 16 0 1 0 32 0 16 16 0 1 0-32 0M76 66l24 34M28 52h-8M82 52h8" />,
  muddler: <path d="M48 14h24l-4 14v52l8 12v14H44V92l8-12V28zM50 92h20" />,
  pourer: <path d="M46 62h28l-4 40H50zM42 62h36M54 62l4-24 26-20 6 8-22 20-2 16M52 76h16M52 86h16" />,
  mat: <path d="M18 38h84v48H18zM30 50h2M46 50h2M62 50h2M78 50h2M90 50h2M38 62h2M54 62h2M70 62h2M86 62h2M30 74h2M46 74h2M62 74h2M78 74h2M90 74h2" />,
  rocks: <path d="M32 40h56l-6 62H38zM37 88h46M46 60l16-6 6 16-16 6z" />,
  coupe: <path d="M24 32h72c-2 22-18 32-36 32S26 54 24 32zM60 64v38M40 104h40M30 42h60" />,
  set: <path d="M20 52h30l-5 52H25zM26 52l4-14h10l4 14M58 40h26L74 68h-6zM68 68h6l8 36H60zM100 20 90 104M94 28l8 6" />,
}

export function ProductArt({ kind }: { kind: ArtKind }) {
  return (
    <SvgIcon
      viewBox="0 0 120 120"
      sx={{ width: '70%', height: '70%', fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' }}
    >
      {drawings[kind]}
    </SvgIcon>
  )
}
