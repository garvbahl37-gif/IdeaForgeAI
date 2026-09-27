import type { SVGProps } from 'react'
import type { Source } from '../lib/types'

/** Path for a source glyph centred on (x, y) with radius r. Shape encodes source type. */
export function glyphPath(source: Source, x: number, y: number, r: number) {
  switch (source) {
    case 'patent':
      return `M${x - r * 0.85},${y - r * 0.85}h${r * 1.7}v${r * 1.7}h${-r * 1.7}z`
    case 'paper':
      return `M${x - r},${y}a${r},${r} 0 1,0 ${r * 2},0a${r},${r} 0 1,0 ${-r * 2},0`
    case 'startup':
      return `M${x},${y - r * 1.1}L${x + r * 1.05},${y + r * 0.75}L${x - r * 1.05},${y + r * 0.75}z`
    case 'repo':
      return `M${x},${y - r * 1.15}L${x + r * 1.15},${y}L${x},${y + r * 1.15}L${x - r * 1.15},${y}z`
  }
}

export function Glyph({ source, size = 12, ...rest }: { source: Source; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" {...rest}>
      <path d={glyphPath(source, 6, 6, 4.4)} fill="currentColor" />
    </svg>
  )
}
