'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, FlaskRound } from 'lucide-react'
import { LABS_SEMANAL, rotuloLab, type LabSemanal } from '@/lib/semanal-filtros'
import { cx, focusRing } from '@/components/ui'

/** Seletor de laboratório da barra superior (os mesmos do Painel da Semanal), ao lado do período. */
export function LabSelect({ value, onChange }: { value: LabSemanal; onChange: (l: LabSemanal) => void }) {
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fechar = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('mousedown', fechar)
    document.addEventListener('keydown', fechar)
    return () => { document.removeEventListener('mousedown', fechar); document.removeEventListener('keydown', fechar) }
  }, [aberto])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAberto(a => !a)}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-label={`Laboratório: ${rotuloLab(value)}`}
        className={cx('flex h-9 items-center gap-2 rounded-full border border-beon-line bg-white px-3.5 text-sm font-medium text-beon-ink hover:bg-beon-soft', focusRing)}
      >
        <FlaskRound className="h-4 w-4 text-beon-muted" aria-hidden />
        <span className="hidden sm:inline">{rotuloLab(value)}</span>
        <ChevronDown className="h-3.5 w-3.5 text-beon-muted" aria-hidden />
      </button>
      {aberto && (
        <ul role="listbox" aria-label="Laboratório" className="absolute right-0 z-40 mt-2 w-72 rounded-xl border border-beon-line bg-white p-1.5 shadow-xl">
          {LABS_SEMANAL.map(l => {
            const ativo = l.id === value
            return (
              <li key={l.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={ativo}
                  onClick={() => { onChange(l.id); setAberto(false) }}
                  className={cx('flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm',
                    ativo ? 'bg-beon-tint font-semibold text-beon-red' : 'text-beon-body hover:bg-beon-soft hover:text-beon-ink', focusRing)}
                >
                  <span>
                    {l.label}
                    <span className="block text-xs font-normal text-beon-muted">{l.descricao}</span>
                  </span>
                  {ativo && <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
