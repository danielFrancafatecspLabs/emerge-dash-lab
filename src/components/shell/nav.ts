// Mapa de navegação do app: a Comunidade é a casa de todos os perfis; as visões executivas e a
// administração aparecem no mesmo menu para quem tem acesso. O menu só esconde o que o perfil não usa —
// quem decide o acesso é a política em lib/auth/access-policy.

import {
  Activity, BarChart2, Gauge, Beaker, BookOpen, Bookmark, CalendarCheck, Compass, GitFork, FlaskConical, GitCompareArrows, Home, Images, LayoutDashboard, Library,
  Lightbulb, MessageCircle, Microscope, Network, Newspaper, Radar, Route, ScanSearch, Settings2, ShieldCheck, Target, Telescope, UserCog, Users, Wallet, type LucideIcon,
} from 'lucide-react'
import type { AuthSessionRole } from '@/lib/auth/session'

export interface NavItem {
  label: string
  /** Rótulo curto da navegação inferior no celular. */
  short?: string
  href: string
  icon: LucideIcon
  /** Perfis que veem o item; sem a lista, todos veem. */
  roles?: readonly AuthSessionRole[]
  /** Outras rotas que contam como esta área. */
  also?: string[]
  /** Contador exibido ao lado do item. */
  badge?: 'mensagens' | 'pendentes'
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

const ADMIN: AuthSessionRole[] = ['admin']

/** Áreas da Comunidade (também a navegação inferior no celular). */
export const COMMUNITY_AREAS: NavItem[] = [
  { label: 'Início', short: 'Início', href: '/comunidade', icon: Home },
  { label: 'Cientista', short: 'Cientista', href: '/comunidade/cientista', icon: FlaskConical },
  { label: 'Acervo de Pesquisas', short: 'Acervo', href: '/comunidade/pesquisas', icon: BookOpen, also: ['/comunidade/experimentos'] },
  { label: 'OSINT', short: 'OSINT', href: '/osint', icon: Radar },
  { label: 'Trilha de Experimentação', short: 'Trilha', href: '/comunidade/trilha', icon: Route },
]

/** Mais áreas da Comunidade, no menu (fora da navegação inferior do celular, que tem as cinco principais). */
export const COMMUNITY_EXTRAS: NavItem[] = [
  { label: 'Experimentos ativos', href: '/comunidade/experimentos-ativos', icon: Beaker },
  { label: 'Newsletter', href: '/comunidade/newsletter', icon: Newspaper },
  { label: 'Open Source World', href: '/comunidade/open-source', icon: GitFork },
]

/** Atalhos pessoais da Comunidade (Notificações é um botão à parte, que abre o painel). */
export const COMMUNITY_SHORTCUTS: NavItem[] = [
  { label: 'Pessoas', href: '/comunidade/pessoas', icon: Users },
  { label: 'Mensagens', href: '/comunidade/mensagens', icon: MessageCircle, badge: 'mensagens' },
  { label: 'Salvos e seguidos', href: '/comunidade/salvos', icon: Bookmark },
]

/** Future Thinking: propor sinais, o catálogo do vault de sinais e o radar OSINT. Para todos os perfis. */
export const FUTURE_THINKING: NavGroup = {
  label: 'Future Thinking',
  items: [
    { label: 'Propor Sinal', href: '/comunidade/future-thinking', icon: Lightbulb },
    { label: 'Catálogo de Sinais', href: '/ft', icon: Library },
    { label: 'Radar OSINT', href: '/osint', icon: Radar },
  ],
}

/** Visões executivas e administração, por perfil. */
export const PORTAL_GROUPS: NavGroup[] = [
  {
    label: 'Painéis',
    items: [
      { label: 'Estratégia', href: '/estrategia', icon: Target, roles: ['admin', 'executivo', 'financeiro', 'viewer'] },
      { label: 'Indicadores', href: '/indicadores', icon: Gauge, roles: ['admin', 'executivo', 'financeiro', 'viewer'] },
      { label: 'Operacional', href: '/operacional', icon: Activity, roles: ADMIN },
      { label: 'Benefícios', href: '/beneficios', icon: Wallet, roles: ['admin', 'financeiro'] },
      { label: 'Portfólio', href: '/portfolio', icon: BarChart2, roles: ADMIN },
      { label: 'Comparativo', href: '/comparativo', icon: GitCompareArrows, roles: ['admin', 'executivo', 'financeiro', 'viewer'] },
      { label: 'Exploração', href: '/exploracao', icon: Compass, roles: ADMIN },
    ],
  },
  {
    label: 'Rituais',
    items: [
      { label: 'Semanal', href: '/semanal', icon: CalendarCheck, roles: ADMIN },
    ],
  },
  {
    label: 'Análises',
    items: [
      { label: 'Mapa de Métricas', href: '/metricas', icon: Network, roles: ADMIN },
      { label: 'Auditor de Analytics', href: '/auditor', icon: ScanSearch, roles: ADMIN },
    ],
  },
  {
    label: 'Administração',
    items: [
      { label: 'Usuários', href: '/admin/users', icon: UserCog, roles: ADMIN, badge: 'pendentes' },
      { label: 'Stories', href: '/admin/stories', icon: Images, roles: ADMIN },
    ],
  },
]

/** Grupo do menu lateral: aparece com nome e ícone na barra recolhida e abre um painel com as telas. */
export interface MenuGroup extends NavGroup {
  id: 'comunidade' | 'pesquisa' | 'future' | 'paineis' | 'governanca' | 'administracao'
  /** Nome curto, embaixo do ícone na barra recolhida. */
  short: string
  icon: LucideIcon
}

const porHref = (href: string, lista: NavItem[]) => lista.find(i => i.href === href)!
const TODOS_COMUNIDADE = [...COMMUNITY_AREAS, ...COMMUNITY_EXTRAS, ...COMMUNITY_SHORTCUTS]
const PAINEIS = PORTAL_GROUPS.find(g => g.label === 'Painéis')!.items
const RITUAIS = PORTAL_GROUPS.find(g => g.label === 'Rituais')!.items
const ANALISES = PORTAL_GROUPS.find(g => g.label === 'Análises')!.items
const ADMINISTRACAO = PORTAL_GROUPS.find(g => g.label === 'Administração')!.items

/** O menu em seis grupos com nome. O OSINT fica só em Future Thinking (Radar OSINT); no celular, segue na barra inferior. */
export const MENU_GROUPS: MenuGroup[] = [
  { id: 'comunidade', label: 'Comunidade', short: 'Comunidade', icon: Users,
    items: ['/comunidade', '/comunidade/pessoas', '/comunidade/mensagens', '/comunidade/salvos', '/comunidade/newsletter'].map(h => porHref(h, TODOS_COMUNIDADE)) },
  { id: 'pesquisa', label: 'Pesquisa e experimentação', short: 'Pesquisa', icon: Microscope,
    items: ['/comunidade/cientista', '/comunidade/pesquisas', '/comunidade/trilha', '/comunidade/experimentos-ativos', '/comunidade/open-source'].map(h => porHref(h, TODOS_COMUNIDADE)) },
  { id: 'future', label: 'Future Thinking', short: 'Future', icon: Telescope, items: FUTURE_THINKING.items },
  { id: 'paineis', label: 'Painéis', short: 'Painéis', icon: LayoutDashboard,
    items: ['/estrategia', '/indicadores', '/beneficios', '/comparativo', '/portfolio', '/operacional', '/exploracao'].map(h => porHref(h, PAINEIS)) },
  { id: 'governanca', label: 'Governança', short: 'Governança', icon: ShieldCheck, items: [...RITUAIS, ...ANALISES] },
  { id: 'administracao', label: 'Administração', short: 'Admin', icon: Settings2, items: ADMINISTRACAO },
]

/** Os grupos que o perfil vê. Executivo, Financeiro e Viewer veem os Painéis primeiro. */
export function menuGroupsFor(role: AuthSessionRole | null | undefined): MenuGroup[] {
  const grupos = MENU_GROUPS
    .map(g => ({ ...g, items: g.items.filter(i => !i.roles || (!!role && i.roles.includes(role))) }))
    .filter(g => g.items.length > 0)
  if (role && role !== 'admin' && role !== 'community') grupos.sort((a, b) => Number(b.id === 'paineis') - Number(a.id === 'paineis'))
  return grupos
}

/** O grupo e o item da página atual (para o caminho no topo da tela). */
export function ondeEstou(path: string, grupos: MenuGroup[]): { grupo: MenuGroup; item: NavItem } | null {
  for (const grupo of grupos) for (const item of grupo.items) if (isNavActive(path, item)) return { grupo, item }
  return null
}

export function isNavActive(path: string, item: NavItem): boolean {
  if (item.href === '/comunidade') return path === '/comunidade' || path.startsWith('/comunidade/post')
  return [item.href, ...(item.also ?? [])].some(h => path === h || path.startsWith(`${h}/`))
}

/** Áreas da Comunidade que o perfil acessa. */
export function communityAreasFor(role: AuthSessionRole | null | undefined): NavItem[] {
  return COMMUNITY_AREAS.filter(i => !i.roles || (role && i.roles.includes(role)))
}

/** Grupos executivos e de administração visíveis para o perfil (nenhum enquanto o perfil não carrega). */
export function portalGroupsFor(role: AuthSessionRole | null | undefined): NavGroup[] {
  if (!role) return []
  return PORTAL_GROUPS
    .map(g => ({ ...g, items: g.items.filter(i => !i.roles || i.roles.includes(role)) }))
    .filter(g => g.items.length > 0)
}
