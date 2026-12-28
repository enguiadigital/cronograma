import type { Category } from '../types'

type Props = {
  categories: Category[]
}

/** Legenda com todas as categorias e suas cores (exibida na impressão / PDF). */
export function Legend({ categories }: Props) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-(--theme-text-700)">
      {categories.map((c) => (
        <li key={c.id} className="flex items-center gap-1.5">
          <span className="size-3 rounded" style={{ backgroundColor: c.color }} />
          {c.name}
        </li>
      ))}
    </ul>
  )
}
