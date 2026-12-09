import { describe, expect, it } from 'vitest'
import { decideAccess } from '@/lib/auth/access-policy'
import type { AuthSessionRole } from '@/lib/auth/session'
import { COMMUNITY_EXTRAS, COMMUNITY_SHORTCUTS, FUTURE_THINKING, MENU_GROUPS, communityAreasFor, menuGroupsFor, ondeEstou, portalGroupsFor } from './nav'

const PERFIS: AuthSessionRole[] = ['admin', 'executivo', 'financeiro', 'viewer', 'community']

describe('menu', () => {
  it.each(PERFIS)('só mostra ao perfil %s itens que ele pode abrir', role => {
    const itens = [...communityAreasFor(role), ...COMMUNITY_EXTRAS, ...COMMUNITY_SHORTCUTS, ...FUTURE_THINKING.items, ...portalGroupsFor(role).flatMap(g => g.items)]
    const bloqueados = itens.filter(i => decideAccess(i.href, 'GET', { role }).type !== 'allow').map(i => i.href)
    expect(bloqueados).toEqual([])
  })

  it('o OSINT aparece para todos os perfis', () => {
    for (const role of PERFIS) expect(communityAreasFor(role).map(i => i.href)).toContain('/osint')
  })

  it.each(PERFIS)('o menu em grupos (%s) só tem telas que o perfil abre', role => {
    const bloqueados = menuGroupsFor(role).flatMap(g => g.items).filter(i => decideAccess(i.href, 'GET', { role }).type !== 'allow').map(i => i.href)
    expect(bloqueados).toEqual([])
  })

  it('o menu em grupos tem todas as telas do menu antigo, sem repetir (o OSINT fica só no Future Thinking)', () => {
    const antigo = new Set([...communityAreasFor('admin'), ...COMMUNITY_EXTRAS, ...COMMUNITY_SHORTCUTS, ...FUTURE_THINKING.items, ...portalGroupsFor('admin').flatMap(g => g.items)].map(i => i.href))
    const novo = MENU_GROUPS.flatMap(g => g.items.map(i => i.href))
    expect(new Set(novo)).toEqual(antigo)
    expect(novo.length).toBe(new Set(novo).size)
  })

  it('executivo vê os Painéis primeiro; admin vê a Comunidade primeiro', () => {
    expect(menuGroupsFor('executivo')[0].id).toBe('paineis')
    expect(menuGroupsFor('admin')[0].id).toBe('comunidade')
    expect(menuGroupsFor('community').map(g => g.id)).toEqual(['comunidade', 'pesquisa', 'future'])
  })

  it('sabe em que grupo está cada tela', () => {
    const grupos = menuGroupsFor('admin')
    expect(ondeEstou('/estrategia', grupos)?.grupo.label).toBe('Painéis')
    expect(ondeEstou('/semanal', grupos)?.grupo.label).toBe('Governança')
    expect(ondeEstou('/osint', grupos)?.item.label).toBe('Radar OSINT')
  })
})
