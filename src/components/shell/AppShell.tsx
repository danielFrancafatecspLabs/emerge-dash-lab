'use client'

// Moldura única do app. A Comunidade é a casa de todos os perfis; as visões executivas e a administração
// ficam no mesmo menu para quem tem acesso, então trocar de área nunca troca de "aplicativo".
// Desktop: menu lateral (ícones no tablet, completo a partir de 1280px). Celular: barra superior,
// navegação inferior com as áreas da Comunidade e gaveta com o menu completo.

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, LogOut, Menu, MessageCircle, MoreHorizontal, PenSquare, Settings2, UserRound, X } from 'lucide-react'
import { ROLE_LABEL, logout } from '@/lib/auth/client'
import { topicLabel } from '@/lib/community/topics'
import { useCommunity } from '@/components/comunidade/CommunityProvider'
import { Composer } from '@/components/comunidade/Composer'
import { NotificationsDialog, NotificationPrefsDialog } from '@/components/comunidade/Notifications'
import { EntradaDoRadar } from '@/components/newsletter/Alertas'
import { Onboarding } from '@/components/comunidade/Onboarding'
import { Toaster } from '@/components/comunidade/Toaster'
import { topicIcon } from '@/components/comunidade/visuals'
import { Avatar, CountBadge, IconButton, cx, focusRing } from '@/components/ui'
import { useChromeHidden } from './AppChrome'
import { COMMUNITY_EXTRAS, COMMUNITY_SHORTCUTS, FUTURE_THINKING, communityAreasFor, isNavActive, portalGroupsFor, type NavGroup, type NavItem } from './nav'
import { usePendingSignups } from './usePendingSignups'

type Badges = Record<NonNullable<NavItem['badge']>, number>

function NavLink({ item, path, badges, compact, onNavigate }: {
  item: NavItem; path: string; badges: Badges; compact?: boolean; onNavigate?: () => void
}) {
  const active = isNavActive(path, item)
  const badge = item.badge ? badges[item.badge] : 0
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      title={compact ? item.label : undefined}
      className={cx(
        'group relative flex items-center gap-3 rounded-xl px-3 py-[7px] text-[15px] transition-colors',
        active ? 'bg-beon-soft font-semibold text-beon-ink' : 'text-beon-body hover:bg-beon-soft/70 hover:text-beon-ink',
        compact && 'justify-center xl:justify-start',
        focusRing,
      )}
    >
      {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-beon-red" aria-hidden />}
      <Icon className={cx('h-5 w-5 shrink-0', active ? 'text-beon-red' : 'text-beon-muted group-hover:text-beon-ink')} aria-hidden />
      <span className={cx('truncate', compact && 'hidden xl:inline')}>{item.label}</span>
      {!!badge && <CountBadge n={badge} className={cx('ml-auto', compact && 'absolute right-1 top-0.5 xl:static')} />}
      {!!badge && <span className="sr-only">({badge} novos)</span>}
    </Link>
  )
}

function GroupLabel({ children, compact, first }: { children: ReactNode; compact?: boolean; first?: boolean }) {
  const label = cx('mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-beon-muted', first ? 'mt-0' : 'mt-4')
  return compact
    ? <>{!first && <div className="mx-auto my-3 h-px w-8 bg-beon-line xl:hidden" aria-hidden />}<p className={cx(label, 'hidden xl:block')}>{children}</p></>
    : <p className={label}>{children}</p>
}

/** Todo o menu: a seção Comunidade (áreas, atalhos pessoais e notificações), Future Thinking e as visões do perfil. */
function Navigation({ path, areas, groups, badges, compact, onNavigate, onNotifications, notificacoes }: {
  path: string; areas: NavItem[]; groups: NavGroup[]; badges: Badges; compact?: boolean; onNavigate?: () => void
  onNotifications: () => void; notificacoes: number
}) {
  return (
    <>
      <nav aria-label="Comunidade" className="space-y-0.5">
        <GroupLabel compact={compact} first>Comunidade</GroupLabel>
        {[...areas, ...COMMUNITY_EXTRAS].map(item => <NavLink key={item.href} item={item} path={path} badges={badges} compact={compact} onNavigate={onNavigate} />)}
        {COMMUNITY_SHORTCUTS.map(item => <NavLink key={item.href} item={item} path={path} badges={badges} compact={compact} onNavigate={onNavigate} />)}
        <button
          type="button"
          onClick={() => { onNavigate?.(); onNotifications() }}
          title={compact ? 'Notificações' : undefined}
          className={cx(
            'relative flex w-full items-center gap-3 rounded-xl px-3 py-[7px] text-[15px] text-beon-body hover:bg-beon-soft/70 hover:text-beon-ink',
            compact && 'justify-center xl:justify-start',
            focusRing,
          )}
        >
          <Bell className="h-5 w-5 shrink-0 text-beon-muted" aria-hidden />
          <span className={cx(compact && 'hidden xl:inline')}>Notificações</span>
          {!!notificacoes && <CountBadge n={notificacoes} className={cx('ml-auto', compact && 'absolute right-1 top-0.5 xl:static')} />}
          <span className="sr-only">{notificacoes ? `${notificacoes} não lidas` : ''}</span>
        </button>
      </nav>
      {[FUTURE_THINKING, ...groups].map(group => (
        <nav key={group.label} aria-label={group.label}>
          <GroupLabel compact={compact}>{group.label}</GroupLabel>
          <div className="space-y-0.5">
            {group.items.map(item => <NavLink key={item.href} item={item} path={path} badges={badges} compact={compact} onNavigate={onNavigate} />)}
          </div>
        </nav>
      ))}
    </>
  )
}

function ProfileMenu({ onPrefs, full, escuro, compacto }: { onPrefs: () => void; full?: boolean; escuro?: boolean; compacto?: boolean }) {
  const { me } = useCommunity()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])
  if (!me) return null
  const itemCls = cx('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-beon-body hover:bg-beon-soft hover:text-beon-ink', focusRing)
  const subtitulo = me.role === 'community' ? (me.profile.especialidade || me.laboratorio || 'Ver perfil') : ROLE_LABEL[me.role]
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Menu da conta"
        className={cx('flex w-full items-center gap-3 rounded-xl p-2 text-left', escuro ? 'rounded-full hover:bg-white/10' : 'hover:bg-beon-soft', compacto && 'justify-center p-0.5', focusRing)}
      >
        <span className={cx('shrink-0 rounded-full', escuro && 'ring-2 ring-white/15')}><Avatar nome={me.nome} src={me.avatar} size={36} /></span>
        {!compacto && (
          <span className={cx('min-w-0 flex-1', full || escuro ? 'block' : 'hidden xl:block')}>
            <span className={cx('block truncate text-sm font-semibold', escuro ? 'text-white' : 'text-beon-ink')}>{me.nome}</span>
            <span className={cx('block truncate text-xs', escuro ? 'text-white/50' : 'text-beon-muted')}>{subtitulo}</span>
          </span>
        )}
        {!compacto && <MoreHorizontal className={cx('h-4 w-4', escuro ? 'text-white/50' : 'text-beon-muted', full || escuro ? 'block' : 'hidden xl:block')} aria-hidden />}
      </button>
      {open && (
        <div role="menu" className={cx('absolute z-40 w-60 rounded-xl border border-beon-line bg-white p-1.5 shadow-xl', compacto ? 'bottom-0 left-full ml-3' : 'bottom-full left-0 mb-2')}>
          <Link role="menuitem" href="/comunidade/perfil" className={itemCls} onClick={() => setOpen(false)}>
            <UserRound className="h-4 w-4" aria-hidden /> Meu perfil
          </Link>
          <button role="menuitem" type="button" className={itemCls} onClick={() => { setOpen(false); onPrefs() }}>
            <Settings2 className="h-4 w-4" aria-hidden /> Preferências de notificação
          </button>
          <button role="menuitem" type="button" className={itemCls} onClick={() => logout()}>
            <LogOut className="h-4 w-4" aria-hidden /> Sair
          </button>
        </div>
      )}
    </div>
  )
}

/** Escolha do menu neste navegador (aberto por padrão; só recolhe quando a pessoa clica na seta). */
const CHAVE_MENU = 'beon:menu-aberto'
const CHAVE_SECOES = 'beon:menu-secoes-fechadas'

/** Rótulo do ícone ao passar o mouse (menu recolhido): fica fora da barra, para não ser cortado pela rolagem. */
interface Dica { texto: string; secao?: string; top: number; left: number }

const FUNDO_MENU = '#141518'

function ItemDoMenu({ item, path, badges, expandido, secao, onDica }: {
  item: NavItem; path: string; badges: Badges; expandido: boolean; secao: string; onDica: (d: Dica | null) => void
}) {
  const active = isNavActive(path, item)
  const badge = item.badge ? badges[item.badge] : 0
  const Icon = item.icon
  const mostrar = (el: HTMLElement) => {
    if (expandido) return
    const r = el.getBoundingClientRect()
    onDica({ texto: badge ? `${item.label} · ${badge}` : item.label, secao, top: r.top + r.height / 2, left: r.right + 14 })
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      aria-label={expandido ? undefined : item.label}
      onMouseEnter={e => mostrar(e.currentTarget)} onMouseLeave={() => onDica(null)}
      onFocus={e => mostrar(e.currentTarget)} onBlur={() => onDica(null)}
      className={cx(
        'group/item relative flex shrink-0 items-center transition-all duration-200',
        expandido ? 'h-10 w-full gap-3 rounded-[14px] px-3 text-[13.5px]' : 'h-10 w-10 justify-center rounded-full',
        active
          ? 'bg-white text-beon-ink shadow-[0_6px_18px_-8px_rgba(255,255,255,0.55)]'
          : 'text-white/60 hover:bg-white/[0.08] hover:text-white',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
      )}
    >
      {/* Marcador da página atual, colado na borda da barra */}
      {active && !expandido && <span className="absolute -left-[15px] top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-beon-red shadow-[0_0_10px_rgba(211,24,9,0.9)]" aria-hidden />}
      <Icon className={cx('h-[18px] w-[18px] shrink-0 transition-transform duration-200', active ? 'text-beon-red' : 'group-hover/item:scale-110')} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
      {expandido && <span className={cx('truncate', active ? 'font-semibold' : 'font-medium')}>{item.label}</span>}
      {expandido && active && !badge && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-beon-red" aria-hidden />}
      {!!badge && (expandido
        ? <CountBadge n={badge} className="ml-auto" />
        : <span className="absolute right-[7px] top-[7px] h-2 w-2 rounded-full bg-beon-red ring-2" style={{ ['--tw-ring-color' as string]: FUNDO_MENU }} aria-hidden />)}
      {!!badge && <span className="sr-only">({badge} novos)</span>}
    </Link>
  )
}

/** Menu lateral do desktop: uma barra escura, arredondada e flutuante, com os ícones agrupados em cápsulas.
 * Recolhida mostra só os ícones (com o nome ao passar o mouse); expandida mostra os nomes e as seções.
 * A escolha fica salva neste navegador. */
function MenuFlutuante({ path, areas, groups, badges, onNotifications, notificacoes, onPrefs, onPublicar, topicos }: {
  path: string; areas: NavItem[]; groups: NavGroup[]; badges: Badges; onNotifications: () => void; notificacoes: number
  onPrefs: () => void; onPublicar: () => void; topicos: string[]
}) {
  const [expandido, setExpandido] = useState(true)
  const [fechadas, setFechadas] = useState<string[]>([])
  const [dica, setDica] = useState<Dica | null>(null)
  useEffect(() => {
    try {
      setExpandido(window.localStorage.getItem(CHAVE_MENU) !== '0')
      setFechadas(JSON.parse(window.localStorage.getItem(CHAVE_SECOES) ?? '[]'))
    } catch { /* sem armazenamento */ }
  }, [])
  const alternarSecao = (label: string) => setFechadas(f => {
    const novas = f.includes(label) ? f.filter(x => x !== label) : [...f, label]
    try { window.localStorage.setItem(CHAVE_SECOES, JSON.stringify(novas)) } catch { /* sem armazenamento */ }
    return novas
  })
  const alternar = () => setExpandido(e => {
    try { window.localStorage.setItem(CHAVE_MENU, e ? '0' : '1') } catch { /* sem armazenamento */ }
    setDica(null)
    return !e
  })
  const secoes: { label: string; items: NavItem[] }[] = [
    { label: 'Comunidade', items: [...areas, ...COMMUNITY_EXTRAS, ...COMMUNITY_SHORTCUTS] },
    FUTURE_THINKING,
    ...groups,
  ]
  const dicaDe = (texto: string, secao?: string) => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
      if (expandido) return
      const r = e.currentTarget.getBoundingClientRect()
      setDica({ texto, secao, top: r.top + r.height / 2, left: r.right + 14 })
    },
    onMouseLeave: () => setDica(null),
  })
  const anel = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60'
  const capsula = cx('flex flex-col gap-0.5 bg-white/[0.035] p-1 ring-1 ring-inset ring-white/[0.05] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]',
    expandido ? 'rounded-[18px]' : 'items-center rounded-full')
  const rotulo = 'mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/30'

  return (
    <aside className="sticky top-0 z-40 hidden h-dvh shrink-0 p-3 md:block">
      <div
        className={cx('relative flex h-full flex-col rounded-[32px] py-4 ring-1 ring-white/[0.06] transition-[width] duration-300 ease-out',
          'shadow-[0_24px_50px_-22px_rgba(10,12,18,0.75),0_2px_6px_rgba(10,12,18,0.18),inset_0_1px_0_rgba(255,255,255,0.07)]',
          expandido ? 'w-[256px] px-3' : 'w-[72px] items-center px-0')}
        style={{ background: `radial-gradient(130% 38% at 50% 0%, rgba(211,24,9,0.14), transparent 62%), linear-gradient(180deg, #1C1D22 0%, ${FUNDO_MENU} 55%, #101114 100%)` }}
      >
        {/* Marca: o logo direto sobre a barra (recolhida, em tamanho reduzido) */}
        <Link href="/comunidade" aria-label="beOn Labs — início" {...dicaDe('beOn Labs')}
          className={cx('flex shrink-0 items-center rounded-2xl transition-opacity hover:opacity-90', anel, expandido ? 'h-[60px] w-full px-3' : 'h-12 w-[60px] justify-center')}>
          {expandido ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/jira/logobeonlabs.png" alt="" className="h-[46px] w-auto drop-shadow-[0_4px_14px_rgba(211,24,9,0.35)]" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/jira/logobeonlabs.png" alt="" className="w-[54px] max-w-none drop-shadow-[0_4px_12px_rgba(211,24,9,0.35)]" />
          )}
        </Link>

        {/* Abrir e fechar: botão preso na borda da barra */}
        <button type="button" onClick={alternar} aria-label={expandido ? 'Recolher o menu' : 'Expandir o menu'} aria-expanded={expandido}
          {...dicaDe('Expandir o menu')}
          className={cx('absolute -right-3 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white text-beon-ink shadow-[0_4px_12px_-2px_rgba(10,12,18,0.35)] ring-1 ring-black/10 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beon-red', expandido ? 'top-[34px]' : 'top-[82px]')}>
          {expandido ? <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> : <ChevronRight className="h-3.5 w-3.5" aria-hidden />}
        </button>

        {/* Navegação (rola por dentro, com as bordas esmaecidas) */}
        <div
          className="mt-4 min-h-0 w-full flex-1 overflow-y-auto overscroll-contain py-2 [mask-image:linear-gradient(to_bottom,transparent,black_14px,black_calc(100%-14px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={() => setDica(null)}
        >
          <div className={cx('flex flex-col', expandido ? 'gap-4' : 'items-center gap-2.5')}>
            {secoes.map((sec, k) => {
              // Expandido, a seção pode ser recolhida; a da página atual fica sempre aberta.
              const temAtivo = sec.items.some(i => isNavActive(path, i))
              const aberta = !expandido || temAtivo || !fechadas.includes(sec.label)
              const novidades = sec.items.reduce((n, i) => n + (i.badge ? badges[i.badge] ?? 0 : 0), 0) + (k === 0 ? notificacoes : 0)
              return (
              <nav key={sec.label} aria-label={sec.label} className={cx(expandido && 'w-full')}>
                {expandido && (
                  <button type="button" onClick={() => alternarSecao(sec.label)} disabled={temAtivo} aria-expanded={aberta}
                    className={cx('group/sec mb-1.5 flex w-full items-center gap-2 rounded-full px-3 py-0.5 text-left', anel, !temAtivo && 'hover:text-white/60')}>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/30 group-hover/sec:text-white/55">{sec.label}</span>
                    {!aberta && novidades > 0 && <span className="h-1.5 w-1.5 rounded-full bg-beon-red" aria-label={`${novidades} novidades`} />}
                    {!aberta && <span className="ml-auto rounded-full bg-white/[0.06] px-1.5 text-[10px] font-semibold tabular-nums text-white/40">{sec.items.length + (k === 0 ? 1 : 0)}</span>}
                    {!temAtivo && <ChevronDown className={cx('h-3.5 w-3.5 text-white/25 transition-transform duration-200 group-hover/sec:text-white/55', aberta && 'ml-auto', !aberta && '-rotate-90')} aria-hidden />}
                  </button>
                )}
                {aberta && (
                <div className={capsula}>
                  {sec.items.map(item => <ItemDoMenu key={`${sec.label}-${item.href}`} item={item} path={path} badges={badges} expandido={expandido} secao={sec.label} onDica={setDica} />)}
                  {k === 0 && (
                    <button type="button" onClick={onNotifications} aria-label={expandido ? undefined : 'Notificações'} {...dicaDe(notificacoes ? `Notificações · ${notificacoes}` : 'Notificações', 'Comunidade')}
                      className={cx('relative flex shrink-0 items-center text-white/55 transition-all duration-200 hover:bg-white/[0.08] hover:text-white', anel,
                        expandido ? 'h-10 w-full gap-3 rounded-[14px] px-3 text-[13.5px] font-medium' : 'h-10 w-10 justify-center rounded-full')}>
                      <Bell className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden />
                      {expandido && <span>Notificações</span>}
                      {!!notificacoes && (expandido ? <CountBadge n={notificacoes} className="ml-auto" />
                        : <span className="absolute right-[7px] top-[7px] h-2 w-2 rounded-full bg-beon-red ring-2" style={{ ['--tw-ring-color' as string]: FUNDO_MENU }} aria-hidden />)}
                      <span className="sr-only">{notificacoes ? `${notificacoes} não lidas` : ''}</span>
                    </button>
                  )}
                </div>
                )}
              </nav>
              )
            })}
            {expandido && topicos.length > 0 && (
              <div className="w-full">
                <p className={rotulo}>Tópicos que acompanho</p>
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
            <ProfileMenu escuro compacto={!expandido} onPrefs={onPrefs} />
          </div>
        </div>
      </div>
      {dica && !expandido && (
        <span role="tooltip" className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-xl px-3 py-2 text-[12.5px] font-semibold text-white shadow-[0_10px_24px_-8px_rgba(10,12,18,0.6)] ring-1 ring-white/10"
          style={{ top: dica.top, left: dica.left, background: FUNDO_MENU }}>
          <span className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45" style={{ background: FUNDO_MENU }} aria-hidden />
          <span className="block leading-tight">{dica.texto}</span>
          {dica.secao && <span className="block text-[10.5px] font-medium leading-tight text-white/45">{dica.secao}</span>}
        </span>
      )}
    </aside>
  )
}

function Logo({ withName }: { withName?: boolean }) {
  return (
    <Link href="/comunidade" className={cx('flex items-center gap-2.5 rounded-xl', focusRing)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/jira/logobeonlabs.png" alt="beOn Labs" className="h-8 w-auto" />
      {withName && <span className="text-[15px] font-semibold tracking-tight text-beon-ink">beOn Labs</span>}
    </Link>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname()
  const hidden = useChromeHidden() || (typeof document !== 'undefined' && document.body.classList.contains('modo-apresentacao'))
  const { me, counts, openComposer } = useCommunity()
  const [notifOpen, setNotifOpen] = useState(false)
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const areas = communityAreasFor(me?.role)
  const groups = portalGroupsFor(me?.role)
  const pendentes = usePendingSignups(me?.role === 'admin')
  const badges: Badges = { mensagens: counts.mensagens, pendentes }
  const naComunidade = path.startsWith('/comunidade')
  const topicos = me?.role === 'community' ? me.profile.topicosSeguidos : []

  useEffect(() => { setDrawer(false) }, [path])
  useEffect(() => {
    if (!drawer) return
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [drawer])

  const dialogs = (
    <>
      <Composer />
      <NotificationsDialog open={notifOpen} onClose={() => setNotifOpen(false)} />
      <EntradaDoRadar />
      <NotificationPrefsDialog open={prefsOpen} onClose={() => setPrefsOpen(false)} />
      <Onboarding />
      <Toaster />
    </>
  )

  // Sem menu e barras (apresentação ou página maximizada) a árvore continua a mesma: só as barras deixam de
  // ser renderizadas, para a página não ser remontada (e não perder o estado) ao alternar.
  return (
    <div className="beon-root min-h-dvh bg-white font-sans text-beon-ink antialiased">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow">
        Pular para o conteúdo
      </a>

      {/* Barra superior — celular */}
      {!hidden && <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-beon-line bg-white/95 px-2 backdrop-blur md:hidden">
        <div className="flex items-center gap-1">
          <IconButton icon={Menu} label="Abrir menu" onClick={() => setDrawer(true)} />
          <Logo />
        </div>
        <div className="flex items-center gap-0.5">
          <IconButton icon={Bell} label="Notificações" badge={counts.notificacoes} onClick={() => setNotifOpen(true)} />
          <Link href="/comunidade/mensagens" aria-label={`Mensagens${counts.mensagens ? ` (${counts.mensagens} não lidas)` : ''}`} className={cx('relative inline-flex h-9 w-9 items-center justify-center rounded-full text-beon-body hover:bg-beon-soft', focusRing)}>
            <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
            {!!counts.mensagens && <CountBadge n={counts.mensagens} className="absolute -right-0.5 -top-0.5" />}
          </Link>
          {me && (
            <Link href="/comunidade/perfil" aria-label="Meu perfil" className={cx('ml-1 rounded-full', focusRing)}>
              <Avatar nome={me.nome} src={me.avatar} size={30} />
            </Link>
          )}
        </div>
      </header>}

      {/* Gaveta com o menu completo — celular */}
      {drawer && !hidden && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-stone-900/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white px-3 py-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between pl-2">
              <Logo withName />
              <IconButton icon={X} label="Fechar menu" onClick={() => setDrawer(false)} />
            </div>
            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-4">
              <Navigation path={path} areas={areas} groups={groups} badges={badges} onNavigate={() => setDrawer(false)} onNotifications={() => setNotifOpen(true)} notificacoes={counts.notificacoes} />
            </div>
            <div className="border-t border-beon-line pt-3"><ProfileMenu full onPrefs={() => setPrefsOpen(true)} /></div>
          </div>
        </div>
      )}

      <div className="flex">
        {/* Menu lateral — tablet e desktop: barra flutuante */}
        {!hidden && <MenuFlutuante path={path} areas={areas} groups={groups} badges={badges} onNotifications={() => setNotifOpen(true)} notificacoes={counts.notificacoes}
          onPrefs={() => setPrefsOpen(true)} onPublicar={() => openComposer()} topicos={topicos} />}

        <main id="conteudo" className={cx('min-w-0 flex-1', hidden ? '' : naComunidade ? 'pb-24 md:pb-10' : 'pb-16 md:pb-0')}>
          {/* Conteúdo junto ao menu e na largura toda: cada página da Comunidade define a própria largura máxima. */}
          {children}
        </main>
      </div>

      {/* Navegação inferior — celular */}
      {!hidden && <nav aria-label="Comunidade" className="fixed inset-x-0 bottom-0 z-30 grid border-t border-beon-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        style={{ gridTemplateColumns: `repeat(${areas.length}, minmax(0, 1fr))` }}>
        {areas.map(item => {
          const active = isNavActive(path, item)
          const Icon = item.icon
          return (
            <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={cx('flex flex-col items-center gap-0.5 py-2 text-[11px]', active ? 'font-semibold text-beon-red' : 'text-beon-muted', focusRing)}>
              <Icon className="h-5 w-5" aria-hidden />
              {item.short}
            </Link>
          )
        })}
      </nav>}
      {!hidden && naComunidade && !path.startsWith('/comunidade/mensagens') && !path.startsWith('/comunidade/cientista/') && (
        <button
          type="button"
          onClick={() => openComposer()}
          aria-label="Publicar"
          className={cx('fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-beon-red text-white shadow-lg shadow-beon-red/30 md:hidden', focusRing)}
        >
          <PenSquare className="h-5 w-5" aria-hidden />
        </button>
      )}

      {dialogs}
    </div>
  )
}
