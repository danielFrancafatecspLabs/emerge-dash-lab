'use client'

// Menu lateral do desktop: uma barra escura, arredondada e flutuante.
// - Recolhida: os seis grupos com ícone e nome. Passar o mouse (ou clicar) abre o painel do grupo com as telas.
//   Em cima, a busca rápida e as telas fixadas.
// - Expandida: a busca, as fixadas e os grupos com as telas (cada grupo pode ser recolhido).
// A estrela fixa a tela no topo da barra. A escolha de expandir, as seções fechadas e as fixadas ficam neste navegador.

import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, PenSquare, Search, Star } from 'lucide-react'
import { topicLabel } from '@/lib/community/topics'
import { topicIcon } from '@/components/comunidade/visuals'
import { CountBadge, cx } from '@/components/ui'
import { isNavActive, type MenuGroup, type NavItem } from './nav'
import { useAtalhos } from './atalhos'

export type Badges = Record<NonNullable<NavItem['badge']>, number>

const CHAVE_MENU = 'beon:menu-aberto'
const CHAVE_SECOES = 'beon:menu-secoes-fechadas'
const FUNDO_MENU = '#141518'
const anel = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60'

/** Rótulo ao passar o mouse (barra recolhida): fica fora da barra, para não ser cortado pela rolagem. */
interface Dica { texto: string; top: number; left: number }
/** Painel do grupo aberto na barra recolhida. */
interface Painel { id: MenuGroup['id']; top: number; left: number }

/** Uma tela no menu (expandido ou no painel do grupo): o link e a estrela de fixar ao lado. */
function LinhaDoMenu({ item, path, badges, fixo, onFixar, onNavigate }: {
  item: NavItem; path: string; badges: Badges; fixo: boolean; onFixar: (href: string) => void; onNavigate?: () => void
}) {
  const active = isNavActive(path, item)
  const badge = item.badge ? badges[item.badge] : 0
  const Icon = item.icon
  return (
    <div className={cx('group/item relative flex h-10 items-center rounded-[14px] transition-colors',
      active ? 'bg-white text-beon-ink shadow-[0_6px_18px_-8px_rgba(255,255,255,0.55)]' : 'text-white/65 hover:bg-white/[0.08] hover:text-white')}>
      <Link href={item.href} onClick={onNavigate} aria-current={active ? 'page' : undefined}
        className={cx('flex h-full min-w-0 flex-1 items-center gap-3 rounded-[14px] pl-3 pr-1 text-[13.5px]', anel)}>
        <Icon className={cx('h-[18px] w-[18px] shrink-0', active ? 'text-beon-red' : 'transition-transform group-hover/item:scale-110')} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
        <span className={cx('truncate', active ? 'font-semibold' : 'font-medium')}>{item.label}</span>
        {!!badge && <CountBadge n={badge} className="ml-auto" />}
        {!!badge && <span className="sr-only">({badge} novos)</span>}
      </Link>
      <button type="button" onClick={() => onFixar(item.href)} aria-pressed={fixo}
        aria-label={fixo ? `Desafixar ${item.label}` : `Fixar ${item.label} no topo do menu`} title={fixo ? 'Desafixar' : 'Fixar no topo'}
        className={cx('mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-opacity', anel,
          fixo ? 'text-amber-400 opacity-100' : 'opacity-0 group-hover/item:opacity-100 focus-visible:opacity-100',
          !fixo && (active ? 'text-beon-muted hover:bg-black/5' : 'text-white/50 hover:bg-white/10 hover:text-white'))}>
        <Star className={cx('h-[15px] w-[15px]', fixo && 'fill-amber-400')} aria-hidden />
      </button>
    </div>
  )
}

export function MenuLateral({ path, grupos, badges, onPublicar, onBuscar, topicos, perfil }: {
  path: string
  grupos: MenuGroup[]
  badges: Badges
  onPublicar: () => void
  onBuscar: () => void
  topicos: string[]
  /** O menu da conta (recebe se a barra está recolhida). */
  perfil: (compacto: boolean) => ReactNode
}) {
  const [expandido, setExpandido] = useState(true)
  const [fechadas, setFechadas] = useState<string[]>([])
  const [dica, setDica] = useState<Dica | null>(null)
  const [painel, setPainel] = useState<Painel | null>(null)
  const { fixos, alternarFixo } = useAtalhos()
  const barra = useRef<HTMLDivElement>(null)
  const caixaPainel = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    try {
      setExpandido(window.localStorage.getItem(CHAVE_MENU) !== '0')
      setFechadas(JSON.parse(window.localStorage.getItem(CHAVE_SECOES) ?? '[]'))
    } catch { /* sem armazenamento */ }
  }, [])
  useEffect(() => { setPainel(null); setDica(null) }, [path])
  useEffect(() => {
    if (!painel) return
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Node
      if (!caixaPainel.current?.contains(alvo) && !barra.current?.contains(alvo)) setPainel(null)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setPainel(null)
      barra.current?.querySelector<HTMLElement>(`[data-grupo="${painel.id}"]`)?.focus()
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [painel])
  useEffect(() => () => clearTimeout(timer.current), [])

  const alternarSecao = (id: string) => setFechadas(f => {
    const novas = f.includes(id) ? f.filter(x => x !== id) : [...f, id]
    try { window.localStorage.setItem(CHAVE_SECOES, JSON.stringify(novas)) } catch { /* sem armazenamento */ }
    return novas
  })
  const alternar = () => setExpandido(e => {
    try { window.localStorage.setItem(CHAVE_MENU, e ? '0' : '1') } catch { /* sem armazenamento */ }
    setDica(null); setPainel(null)
    return !e
  })
  const abrirPainel = (id: MenuGroup['id'], el: HTMLElement) => {
    clearTimeout(timer.current)
    const r = el.getBoundingClientRect()
    const b = barra.current?.getBoundingClientRect()
    setDica(null)
    setPainel({ id, top: r.top - 10, left: (b?.right ?? r.right) + 12 })
  }
  const fecharDepois = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setPainel(null), 220) }
  const dicaDe = (texto: string) => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
      if (expandido) return
      const r = e.currentTarget.getBoundingClientRect()
      setDica({ texto, top: r.top + r.height / 2, left: r.right + 14 })
    },
    onMouseLeave: () => setDica(null),
  })

  // Mantém o painel dentro da tela (ajusta depois de medir a altura)
  useEffect(() => {
    const el = caixaPainel.current
    if (!painel || !el) return
    const max = window.innerHeight - el.offsetHeight - 12
    if (painel.top > max) setPainel(p => (p ? { ...p, top: Math.max(12, max) } : p))
  }, [painel])

  const todos = grupos.flatMap(g => g.items)
  const fixados = fixos.map(h => todos.find(i => i.href === h)).filter((i): i is NavItem => !!i)
  const grupoAberto = painel ? grupos.find(g => g.id === painel.id) : null
  const rotulo = 'px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/35'
  const capsula = 'flex flex-col gap-0.5 rounded-[18px] bg-white/[0.035] p-1 ring-1 ring-inset ring-white/[0.05] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'

  return (
    <aside className="sticky top-0 z-40 hidden h-dvh shrink-0 p-3 md:block">
      <div ref={barra}
        className={cx('relative flex h-full flex-col rounded-[32px] py-4 ring-1 ring-white/[0.06] transition-[width] duration-300 ease-out',
          'shadow-[0_24px_50px_-22px_rgba(10,12,18,0.75),0_2px_6px_rgba(10,12,18,0.18),inset_0_1px_0_rgba(255,255,255,0.07)]',
          expandido ? 'w-[264px] px-3' : 'w-[88px] items-center px-0')}
        style={{ background: `radial-gradient(130% 38% at 50% 0%, rgba(211,24,9,0.14), transparent 62%), linear-gradient(180deg, #1C1D22 0%, ${FUNDO_MENU} 55%, #101114 100%)` }}
        onMouseLeave={() => { if (painel) fecharDepois() }}
      >
        {/* Marca: o logo numa bolinha branca */}
        <Link href="/comunidade" aria-label="beOn Labs — início" {...dicaDe('beOn Labs')}
          className={cx('flex shrink-0 items-center rounded-full transition-transform hover:scale-[1.03]', anel, expandido ? 'ml-2 self-start' : 'justify-center')}>
          <span className={cx('flex items-center justify-center rounded-full bg-white ring-1 ring-black/5 shadow-[0_6px_18px_-6px_rgba(0,0,0,0.55)]', expandido ? 'h-16 w-16' : 'h-12 w-12')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/jira/logobeonlabs.png" alt="" className={cx('h-auto max-w-none', expandido ? 'w-[50px]' : 'w-[38px]')} />
          </span>
        </Link>

        {/* Abrir e fechar: botão preso na borda da barra */}
        <button type="button" onClick={alternar} aria-label={expandido ? 'Recolher o menu' : 'Expandir o menu'} aria-expanded={expandido}
          {...dicaDe('Expandir o menu')}
          className={cx('absolute -right-3 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white text-beon-ink shadow-[0_4px_12px_-2px_rgba(10,12,18,0.35)] ring-1 ring-black/10 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beon-red', expandido ? 'top-[36px]' : 'top-[28px]')}>
          {expandido ? <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> : <ChevronRight className="h-3.5 w-3.5" aria-hidden />}
        </button>

        <div
          className="mt-3 min-h-0 w-full flex-1 overflow-y-auto overscroll-contain py-2 [mask-image:linear-gradient(to_bottom,transparent,black_12px,black_calc(100%-12px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={() => { setDica(null); setPainel(null) }}
        >
          {expandido ? (
            <div className="flex flex-col gap-4">
              <button type="button" onClick={onBuscar}
                className={cx('flex h-10 w-full items-center gap-2.5 rounded-[14px] bg-white/[0.06] px-3 text-[13px] font-medium text-white/50 ring-1 ring-inset ring-white/[0.08] transition-colors hover:bg-white/10 hover:text-white', anel)}>
                <Search className="h-4 w-4 shrink-0" aria-hidden />
                <span className="flex-1 truncate whitespace-nowrap text-left">Buscar</span>
                <kbd className="rounded-md border border-white/20 px-1.5 text-[10.5px] font-semibold">Ctrl K</kbd>
              </button>

              {fixados.length > 0 && (
                <nav aria-label="Fixados">
                  <p className={cx(rotulo, 'mb-1.5 flex items-center gap-1.5')}><Star className="h-3 w-3" aria-hidden /> Fixados</p>
                  <div className={capsula}>
                    {fixados.map(item => <LinhaDoMenu key={`fixo-${item.href}`} item={item} path={path} badges={badges} fixo onFixar={alternarFixo} />)}
                  </div>
                </nav>
              )}

              {grupos.map(g => {
                const temAtivo = g.items.some(i => isNavActive(path, i))
                const aberta = temAtivo || !fechadas.includes(g.label)
                const novidades = g.items.reduce((n, i) => n + (i.badge ? badges[i.badge] ?? 0 : 0), 0)
                const Icon = g.icon
                return (
                  <nav key={g.id} aria-label={g.label}>
                    <button type="button" onClick={() => alternarSecao(g.label)} disabled={temAtivo} aria-expanded={aberta}
                      className={cx('group/sec mb-1.5 flex w-full items-center gap-2 whitespace-nowrap rounded-full px-3 py-0.5 text-left', anel)}>
                      <Icon className="h-3.5 w-3.5 shrink-0 text-white/35 group-hover/sec:text-white/60" aria-hidden />
                      <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.1em] text-white/40 group-hover/sec:text-white/65">{g.label}</span>
                      {!aberta && novidades > 0 && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-beon-red" aria-label={`${novidades} novidades`} />}
                      {!aberta && <span className="ml-auto rounded-full bg-white/[0.06] px-1.5 text-[10px] font-semibold tabular-nums text-white/40">{g.items.length}</span>}
                      {!temAtivo && <ChevronDown className={cx('h-3.5 w-3.5 shrink-0 text-white/25 transition-transform duration-200 group-hover/sec:text-white/55', aberta && 'ml-auto', !aberta && '-rotate-90')} aria-hidden />}
                    </button>
                    {aberta && (
                      <div className={capsula}>
                        {g.items.map(item => <LinhaDoMenu key={`${g.id}-${item.href}`} item={item} path={path} badges={badges} fixo={fixos.includes(item.href)} onFixar={alternarFixo} />)}
                      </div>
                    )}
                  </nav>
                )
              })}

              {topicos.length > 0 && (
                <div>
                  <p className={cx(rotulo, 'mb-1.5')}>Tópicos que acompanho</p>
                  <div className={capsula}>
                    {topicos.slice(0, 6).map(t => {
                      const Icon = topicIcon(t)
                      return (
                        <Link key={t} href={`/comunidade?topico=${t}`} className={cx('flex h-9 items-center gap-3 rounded-[14px] px-3 text-[13px] text-white/55 hover:bg-white/[0.08] hover:text-white', anel)}>
                          <Icon className="h-4 w-4 shrink-0" aria-hidden /><span className="truncate">{topicLabel(t)}</span>
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center">
              {/* Busca rápida */}
              <button type="button" onClick={onBuscar} {...dicaDe('Buscar (Ctrl K)')}
                className={cx('group/g flex w-full flex-col items-center gap-1 py-1.5 text-[10.5px] font-medium text-white/60 hover:text-white', anel)}>
                <span className="flex h-[42px] w-[42px] items-center justify-center rounded-full border border-dashed border-white/20 transition-colors group-hover/g:bg-white/[0.09]">
                  <Search className="h-[18px] w-[18px]" aria-hidden />
                </span>
                Buscar
              </button>

              {/* Fixados */}
              {fixados.length > 0 && (
                <nav aria-label="Fixados" className="mt-1 flex w-full flex-col items-center gap-1">
                  <span className="my-1.5 h-px w-9 bg-white/[0.08]" aria-hidden />
                  <p className="mb-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/30">Fixados</p>
                  {fixados.map(item => {
                    const active = isNavActive(path, item)
                    const Icon = item.icon
                    return (
                      <Link key={`fixo-${item.href}`} href={item.href} aria-label={item.label} aria-current={active ? 'page' : undefined} {...dicaDe(item.label)}
                        className={cx('flex h-[38px] w-[38px] items-center justify-center rounded-full transition-colors', anel,
                          active ? 'bg-white text-beon-red' : 'bg-white/[0.04] text-white/60 hover:bg-white/10 hover:text-white')}>
                        <Icon className="h-[17px] w-[17px]" aria-hidden />
                      </Link>
                    )
                  })}
                </nav>
              )}

              <span className="my-2 h-px w-9 bg-white/[0.08]" aria-hidden />

              {/* Grupos com nome: o painel abre ao passar o mouse ou clicar */}
              {grupos.map(g => {
                const temAtivo = g.items.some(i => isNavActive(path, i))
                const novidades = g.items.reduce((n, i) => n + (i.badge ? badges[i.badge] ?? 0 : 0), 0)
                const aberto = painel?.id === g.id
                const Icon = g.icon
                return (
                  <button key={g.id} type="button" data-grupo={g.id} aria-haspopup="true" aria-expanded={aberto}
                    aria-label={`${g.label}${novidades ? ` (${novidades} novidades)` : ''}`}
                    onMouseEnter={e => abrirPainel(g.id, e.currentTarget)}
                    onClick={e => (aberto ? setPainel(null) : abrirPainel(g.id, e.currentTarget))}
                    className={cx('group/g relative flex w-full flex-col items-center gap-1 py-1 text-[10.5px] leading-tight', anel,
                      temAtivo ? 'font-semibold text-white' : aberto ? 'font-medium text-white' : 'font-medium text-white/60 hover:text-white')}>
                    {temAtivo && <span className="absolute left-0 top-[14px] h-[22px] w-[3px] rounded-r-full bg-beon-red shadow-[0_0_10px_rgba(211,24,9,0.9)]" aria-hidden />}
                    <span className={cx('flex h-[42px] w-[42px] items-center justify-center rounded-full transition-all duration-150',
                      temAtivo ? 'bg-white text-beon-red shadow-[0_6px_18px_-8px_rgba(255,255,255,0.55)]' : aberto ? 'bg-white/[0.1]' : 'group-hover/g:bg-white/[0.09]')}>
                      <Icon className="h-[18px] w-[18px]" strokeWidth={temAtivo ? 2.2 : 1.8} aria-hidden />
                    </span>
                    {g.short}
                    {novidades > 0 && <span className="absolute left-[calc(50%+9px)] top-[7px] h-2 w-2 rounded-full bg-beon-red ring-2" style={{ ['--tw-ring-color' as string]: FUNDO_MENU }} aria-hidden />}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Ações */}
        <div className={cx('mt-2 flex w-full shrink-0 flex-col gap-2.5 pt-3', expandido ? 'items-stretch' : 'items-center')}>
          <button type="button" onClick={onPublicar} aria-label={expandido ? undefined : 'Publicar na Comunidade'} {...dicaDe('Publicar na Comunidade')}
            className={cx('flex shrink-0 items-center justify-center gap-2 bg-beon-red font-semibold text-white transition-all hover:bg-beon-redhi',
              'shadow-[0_10px_24px_-8px_rgba(211,24,9,0.85)] hover:-translate-y-px', anel,
              expandido ? 'h-11 w-full rounded-full text-[14px]' : 'h-11 w-11 rounded-full')}>
            <PenSquare className="h-[18px] w-[18px] shrink-0" aria-hidden />{expandido && 'Publicar'}
          </button>
          <div className={cx('rounded-full', expandido ? 'bg-white/[0.04] ring-1 ring-inset ring-white/[0.06]' : 'flex justify-center')}>
            {perfil(!expandido)}
          </div>
        </div>
      </div>

      {/* Painel do grupo (barra recolhida) */}
      {grupoAberto && painel && !expandido && (
        <div ref={caixaPainel} role="menu" aria-label={grupoAberto.label}
          onMouseEnter={() => clearTimeout(timer.current)} onMouseLeave={fecharDepois}
          className="fixed z-50 w-[272px] rounded-[22px] p-2.5 ring-1 ring-white/[0.07] shadow-[0_24px_50px_-20px_rgba(10,12,18,0.8)] animate-[menu-painel_.16s_ease-out]"
          style={{ top: painel.top, left: painel.left, background: FUNDO_MENU }}>
          <p className="mb-1.5 flex items-center justify-between px-2.5 pt-1 text-[13px] font-semibold text-white">
            {grupoAberto.label}<span className="text-xs font-medium text-white/40">{grupoAberto.items.length}</span>
          </p>
          <div className="flex flex-col gap-0.5">
            {grupoAberto.items.map(item => (
              <LinhaDoMenu key={item.href} item={item} path={path} badges={badges} fixo={fixos.includes(item.href)} onFixar={alternarFixo} onNavigate={() => setPainel(null)} />
            ))}
          </div>
        </div>
      )}

      {dica && !expandido && !painel && (
        <span role="tooltip" className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-xl px-3 py-2 text-[12.5px] font-semibold text-white shadow-[0_10px_24px_-8px_rgba(10,12,18,0.6)] ring-1 ring-white/10"
          style={{ top: dica.top, left: dica.left, background: FUNDO_MENU }}>
          <span className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45" style={{ background: FUNDO_MENU }} aria-hidden />
          {dica.texto}
        </span>
      )}
    </aside>
  )
}
