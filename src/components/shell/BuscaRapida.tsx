'use client'

// Busca rápida (Ctrl K / ⌘ K): acha qualquer tela do menu pelo nome e abre com Enter. Sem digitar nada, mostra as
// telas recentes, as fixadas e as ações (publicar, notificações).

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDown, ArrowUp, CornerDownLeft, Search, type LucideIcon } from 'lucide-react'
import { cx } from '@/components/ui'
import type { MenuGroup } from './nav'

export interface AcaoDaBusca { label: string; icon: LucideIcon; run: () => void }

interface Resultado { chave: string; label: string; icon: LucideIcon; onde: string; abrir: () => void }

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function Destaque({ texto, busca }: { texto: string; busca: string }) {
  const q = normal(busca.trim())
  const i = q ? normal(texto).indexOf(q) : -1
  if (i < 0) return <>{texto}</>
  return <>{texto.slice(0, i)}<mark className="bg-transparent font-bold text-beon-red">{texto.slice(i, i + q.length)}</mark>{texto.slice(i + q.length)}</>
}

export function BuscaRapida({ open, onOpenChange, grupos, fixos, recentes, acoes }: {
  open: boolean
  onOpenChange: (aberta: boolean) => void
  grupos: MenuGroup[]
  fixos: string[]
  recentes: string[]
  acoes: AcaoDaBusca[]
}) {
  const router = useRouter()
  const [busca, setBusca] = useState('')
  const [sel, setSel] = useState(0)
  const lista = useRef<HTMLDivElement>(null)

  // Ctrl K / ⌘ K abre e fecha de qualquer tela
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); onOpenChange(!open) }
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [open, onOpenChange])
  useEffect(() => { if (open) { setBusca(''); setSel(0) } }, [open])

  const secoes = useMemo(() => {
    const fechar = () => onOpenChange(false)
    const telas: Resultado[] = grupos.flatMap(g => g.items.map(i => ({
      chave: i.href, label: i.label, icon: i.icon, onde: g.label, abrir: () => { fechar(); router.push(i.href) },
    })))
    const porHref = new Map(telas.map(t => [t.chave, t]))
    const deAcao: Resultado[] = acoes.map(a => ({ chave: `acao:${a.label}`, label: a.label, icon: a.icon, onde: 'Ação', abrir: () => { fechar(); a.run() } }))
    const q = normal(busca.trim())
    if (!q) {
      const rec = recentes.map(h => porHref.get(h)).filter((t): t is Resultado => !!t).slice(0, 4)
      const fix = fixos.map(h => porHref.get(h)).filter((t): t is Resultado => !!t)
      return ([['Recentes', rec], ['Fixados', fix], ['Ações', deAcao]] as const).filter(([, xs]) => xs.length > 0)
    }
    const acha = (r: Resultado) => normal(`${r.label} ${r.onde}`).includes(q)
    return ([['Telas', telas.filter(acha)], ['Ações', deAcao.filter(acha)]] as const).filter(([, xs]) => xs.length > 0)
  }, [busca, grupos, fixos, recentes, acoes, router, onOpenChange])
  const todos = secoes.flatMap(([, xs]) => xs)
  const atual = Math.min(sel, Math.max(0, todos.length - 1))

  useEffect(() => {
    lista.current?.querySelector('[data-sel="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [atual, busca])

  if (!open || typeof document === 'undefined') return null

  const teclado = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onOpenChange(false) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((atual + 1) % Math.max(1, todos.length)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((atual - 1 + todos.length) % Math.max(1, todos.length)) }
    else if (e.key === 'Enter') { e.preventDefault(); todos[atual]?.abrir() }
  }

  let n = 0
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Buscar telas e ações">
      <button type="button" aria-label="Fechar a busca" className="absolute inset-0 bg-stone-950/40 backdrop-blur-[2px]" onClick={() => onOpenChange(false)} />
      <div className="relative w-full max-w-[600px] overflow-hidden rounded-[20px] border border-beon-line bg-white shadow-[0_40px_80px_-30px_rgba(10,12,18,0.6)]" onKeyDown={teclado}>
        <div className="flex items-center gap-3 border-b border-beon-line px-4">
          <Search className="h-[18px] w-[18px] shrink-0 text-beon-muted" aria-hidden />
          <input
            autoFocus value={busca} onChange={e => { setBusca(e.target.value); setSel(0) }}
            placeholder="Buscar telas e ações" aria-label="Buscar telas e ações" role="combobox" aria-expanded="true" aria-controls="busca-rapida-lista"
            className="h-14 min-w-0 flex-1 bg-transparent text-[16px] font-medium text-beon-ink outline-none placeholder:text-beon-muted"
          />
          <kbd className="rounded-md border border-beon-line px-1.5 py-0.5 text-[11px] font-semibold text-beon-muted">Esc</kbd>
        </div>
        <div ref={lista} id="busca-rapida-lista" role="listbox" className="max-h-[min(380px,60vh)] overflow-y-auto p-2">
          {todos.length === 0 && <p className="px-4 py-8 text-center text-sm text-beon-muted">Nenhuma tela com “{busca}”.</p>}
          {secoes.map(([titulo, xs]) => (
            <div key={titulo}>
              <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-semibold text-beon-muted">{titulo}</p>
              {xs.map(r => {
                const i = n++
                const ativo = i === atual
                const Icon = r.icon
                return (
                  <button key={`${titulo}-${r.chave}`} type="button" role="option" aria-selected={ativo} data-sel={ativo}
                    onMouseMove={() => setSel(i)} onClick={r.abrir}
                    className={cx('flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[14px] font-medium text-beon-ink', ativo && 'bg-beon-tint')}>
                    <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]', ativo ? 'bg-white text-beon-red' : 'bg-beon-soft text-beon-body')}>
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 truncate"><Destaque texto={r.label} busca={busca} /></span>
                    <span className="shrink-0 text-xs text-beon-muted">{r.onde}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 border-t border-beon-line bg-stone-50 px-4 py-2.5 text-xs text-beon-muted">
          <span className="inline-flex items-center gap-1"><ArrowUp className="h-3 w-3" aria-hidden /><ArrowDown className="h-3 w-3" aria-hidden /> navegar</span>
          <span className="inline-flex items-center gap-1"><CornerDownLeft className="h-3 w-3" aria-hidden /> abrir</span>
          <span>Esc fechar</span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
