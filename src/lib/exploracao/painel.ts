// Painel e portfólio da Exploração, com dados do Jira. Só entram as iniciativas da responsável da exploração
// (campo Responsável do Jira = RESPONSAVEL_DA_EXPLORACAO) e os experimentos delas. Uma lista só alimenta as duas
// visões, para os números nunca se contradizerem:
// - Oportunidades: as iniciativas da responsável.
// - Etapas: a coluna da iniciativa no board de Ideação (COLUNA_DA_ETAPA). Gate 1 e Direcionar ainda sem coluna.
// - Saídas: experimentação = experimentos dessas iniciativas no Backlog do board de Experimentação; outras esteiras =
//   campo Saída preenchido e diferente de Experimento; canceladas = iniciativas canceladas.
// - Por laboratório: Lab Responsável; por área solicitante: Diretoria (sem ela, Domínio).

import { limparDescricao } from '../report-utils'
import { nomeDeCancelado } from '../concluido'
import { statusIdsDeExploracao } from '../weekly'
import { ehStatusEmAndamento } from '../metricas/regras'
import type { DashboardData, EpicDetail, Iniciativa, JiraBoardConfiguration } from '../types'

export const ETAPAS_EXPLORACAO = [
  { n: 1, nome: 'Analisar oportunidades' },
  { n: 2, nome: 'Estruturar oportunidade' },
  { n: 3, nome: 'Estruturar ficha' },
  { n: 4, nome: 'Gate 1: é experimento?' },
  { n: 5, nome: 'Direcionar às esteiras' },
] as const

/** Responsáveis de cada laboratório (organização, não vem do Jira). */
export const RESPONSAVEIS_DO_LAB: Record<string, string[]> = {
  'beOn Labs': ['Marco Asterito', 'Daniel Frauches'],
  Digital: ['Rafael Boscolo', 'Maria Dolores', 'Gabriela Dias'],
  Hitss: ['Estevan Candido', 'Daniel Tonini', 'Junior Guedes'],
  Engenharia: ['Antônio Silvério'],
  'Startups e ICTs': ['Denise Pitan', 'Devanil Rueda'],
}

/** Responsável da exploração: só as iniciativas com ela no campo Responsável do Jira entram na aba. */
export const RESPONSAVEL_DA_EXPLORACAO = 'Débora'

/** A coluna do board de Ideação de cada etapa (null = ainda não definida). */
export const COLUNA_DA_ETAPA: Record<number, string | null> = {
  1: 'Backlog',
  2: 'Descoberta',
  3: 'Estruturação e Consolidação',
  4: null,
  5: null,
}

export type TipoItem = 'iniciativa' | 'epic'

export interface ItemExploracao {
  key: string
  nome: string
  descricao: string
  tipo: TipoItem
  /** Rótulo do selo de status. */
  status: string
  /** Nome do status no Jira. */
  statusJira: string
  lab: string | null
  area: string | null
  diretor: string | null
  beneficio: number | null
  /** Etapa do processo (só para quem está em estruturação). */
  etapa: number | null
}

export interface GrupoDiretoria {
  diretoria: string
  diretores: string[]
  itens: ItemExploracao[]
}

export interface GrupoPortfolio {
  id: string
  titulo: string
  /** O que o grupo conta: iniciativas (em estruturação) ou experimentos (nos laboratórios). */
  unidade: 'iniciativa' | 'experimento'
  responsaveis: string[]
  quantidade: number
  diretorias: GrupoDiretoria[]
}

export interface Contagem { nome: string; quantidade: number }

export interface PainelExploracao {
  total: number
  emEstruturacao: number
  direcionadas: number
  comBeneficio: number
  porLab: Contagem[]
  porArea: Contagem[]
  etapas: { n: number; nome: string; quantidade: number; coluna: string | null }[]
  saidas: { experimentacao: number; outrasEsteiras: number; canceladas: number }
  responsavel: string
  insights: string[]
  grupos: GrupoPortfolio[]
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const texto = (v: string | null | undefined) => {
  const t = (v ?? '').trim()
  return t && !/^(n[aã]o definido|-|n\/a)$/i.test(t) ? t : null
}

/** Nome do laboratório como aparece no beOn Labs. */
export function nomeDoLab(lab: string | null | undefined): string | null {
  const t = texto(lab)
  if (!t) return null
  return semAcento(t).replace(/\s/g, '').includes('beon') ? 'beOn Labs' : t
}

/** A iniciativa é da responsável da exploração? (sem acento e caixa: "DEBORA APARECIDA…" casa com "Débora") */
export function ehDaResponsavel(nome: string | null | undefined, responsavel = RESPONSAVEL_DA_EXPLORACAO): boolean {
  const n = semAcento(nome ?? '')
  return !!n && n.split(/\s+/).includes(semAcento(responsavel))
}

/** Etapa pela coluna do board de Ideação (anotada na leitura do Jira); sem a coluna, pelo nome do status. */
export function etapaDaColuna(status: { name?: string; coluna?: string | null } | null | undefined): number | null {
  const n = semAcento((status?.coluna || status?.name) ?? '').trim()
  for (const [etapa, coluna] of Object.entries(COLUNA_DA_ETAPA)) if (coluna && n === semAcento(coluna)) return Number(etapa)
  if (!status?.coluna) {
    // Sem a coluna (dados de exemplo): os status de cada coluna hoje no board de Ideação.
    if (n === 'backlog') return 1
    if (n === 'refinamento' || n === 'em refinamento' || n === 'descoberta') return 2
    if (n === 'em progresso') return 3
  }
  return null
}

const ativo = (e: EpicDetail) => !nomeDeCancelado(e.status?.name) && e.status?.id !== '10015'

function itemDaIniciativa(i: Iniciativa, etapa: number | null): ItemExploracao {
  // Benefício: o dos experimentos; sem nenhum, o da iniciativa (a regra dos cartões da Semanal).
  const beneficio = i.beneficioQuantitativoTotal > 0 ? i.beneficioQuantitativoTotal : i.beneficioQuantitativo && i.beneficioQuantitativo > 0 ? i.beneficioQuantitativo : null
  return {
    key: i.key,
    nome: i.nome,
    descricao: descricaoOuStatus(i.descricao, i.status.name),
    tipo: 'iniciativa',
    status: 'Exploração',
    statusJira: i.status.name,
    lab: nomeDoLab(i.timeResponsavel),
    area: texto(i.diretoria) ?? texto(i.dominio),
    diretor: texto(i.sponsor),
    beneficio,
    etapa,
  }
}

function itemDoEpic(e: EpicDetail, labDaIniciativa: Map<string, string | null>): ItemExploracao {
  const emBacklog = semAcento(e.status.name).includes('backlog')
  return {
    key: e.key,
    nome: e.nome,
    descricao: descricaoOuStatus(e.descricao, e.status.name),
    tipo: 'epic',
    status: emBacklog ? 'Backlog Experimentação' : 'Exploração',
    statusJira: e.status.name,
    lab: nomeDoLab(labDaIniciativa.get(e.parentKey ?? '') ?? e.timeResponsavel),
    area: texto(e.diretoria) ?? texto(e.dominio),
    diretor: texto(e.sponsor),
    beneficio: e.beneficioQuantitativo && e.beneficioQuantitativo > 0 ? e.beneficioQuantitativo : null,
    etapa: null,
  }
}

function contar(valores: (string | null)[]): Contagem[] {
  const m = new Map<string, number>()
  for (const v of valores) if (v) m.set(v, (m.get(v) ?? 0) + 1)
  return [...m.entries()].map(([nome, quantidade]) => ({ nome, quantidade }))
    .sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** Descrição limpa; sem ela, o status do Jira (ex.: "Em refinamento"). */
function descricaoOuStatus(raw: string | null, status: string): string {
  const d = limparDescricao(raw)
  if (d && d !== '—') return d
  const s = status.trim().toLowerCase()
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '—'
}

const unicos = (v: (string | null)[]) => [...new Set(v.filter((x): x is string => !!x))]
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)

function porDiretoria(itens: ItemExploracao[]): GrupoDiretoria[] {
  const m = new Map<string, ItemExploracao[]>()
  for (const it of itens) {
    const d = it.area ?? 'A definir'
    m.set(d, [...(m.get(d) ?? []), it])
  }
  return [...m.entries()]
    .map(([diretoria, lista]) => ({
      diretoria,
      diretores: unicos(lista.map(i => i.diretor)),
      itens: [...lista].sort((a, b) => a.status.localeCompare(b.status, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR')),
    }))
    .sort((a, b) => (a.diretoria === 'A definir' ? 1 : b.diretoria === 'A definir' ? -1 : b.itens.length - a.itens.length || a.diretoria.localeCompare(b.diretoria, 'pt-BR')))
}

function montarInsights(itens: ItemExploracao[], estruturacao: ItemExploracao[], porArea: Contagem[], porLab: Contagem[]): string[] {
  const out: string[] = []
  const total = itens.length
  if (!total) return ['Nenhuma oportunidade em exploração no momento.']
  const topo = porArea[0]
  if (topo) {
    const diretores = unicos(itens.filter(i => i.area === topo.nome).map(i => i.diretor))
    const comQuem = diretores.length === 1 ? `, todas com diretor ${diretores[0]}` : ''
    out.push(`${topo.nome} concentra ${topo.quantidade} das ${total} oportunidades (${pct(topo.quantidade, total)}%)${comQuem}.`)
  }
  const sem = itens.filter(i => !i.beneficio).length
  out.push(sem === total
    ? 'Nenhuma oportunidade tem benefício potencial mapeado: calcular o benefício é o próximo passo para priorizar.'
    : sem
      ? `${sem} de ${total} oportunidades ainda sem benefício potencial mapeado: calcular o benefício é o próximo passo para priorizar.`
      : 'Todas as oportunidades têm benefício potencial mapeado.')
  const semDiretor = itens.filter(i => !i.diretor).length
  const partes: string[] = []
  if (estruturacao.length) partes.push(`${estruturacao.length} em estruturação até o Gate 1`)
  if (semDiretor) partes.push(`${semDiretor} sem diretor definido`)
  const labs = porLab.length === 1 ? `Todas as direcionadas rodam no ${porLab[0].nome}.` : porLab.length ? `Direcionadas em ${porLab.length} laboratórios.` : ''
  out.push([partes.length ? `Pendências: ${partes.join(' e ')}.` : 'Sem pendências de cadastro.', labs].filter(Boolean).join(' '))
  return out
}

export function montarPainelExploracao(data: DashboardData, board2735Config?: JiraBoardConfiguration, _hoje = new Date(), responsavel = RESPONSAVEL_DA_EXPLORACAO): PainelExploracao {
  const labDaIniciativa = new Map(data.iniciativas.map(i => [i.key, i.timeResponsavel ?? null]))

  // As iniciativas da responsável da exploração: o universo inteiro da aba.
  const dela = data.iniciativas.filter(i => ehDaResponsavel(i.responsavel, responsavel))
  const chaves = new Set(dela.map(i => i.key))
  const oportunidades = dela.map(i => itemDaIniciativa(i, nomeDeCancelado(i.status?.name) ? null : etapaDaColuna(i.status)))
  const estruturacao = oportunidades.filter(i => i.etapa !== null)

  // Saída para Experimentação: os experimentos dessas iniciativas no Backlog do board de Experimentação.
  const idsExploracao = new Set(statusIdsDeExploracao(board2735Config))
  const direcionadas = data.allEpics
    .filter(e => !!e.parentKey && chaves.has(e.parentKey) && idsExploracao.has(e.status?.id) && !ehStatusEmAndamento(e.status) && ativo(e))
    .map(e => itemDoEpic(e, labDaIniciativa))

  const porLab = contar(dela.map(i => nomeDoLab(i.timeResponsavel)))
  const porArea = contar(oportunidades.map(i => i.area))
  const canceladas = dela.filter(i => nomeDeCancelado(i.status?.name)).length
  // Outras esteiras: o campo Saída (da iniciativa ou de um experimento dela) preenchido e diferente de Experimento.
  const outrasEsteiras = dela.filter(i => {
    const saida = i.saida ?? i.epics.map(e => texto(e.saida)).find(Boolean) ?? null
    return !!texto(saida) && !semAcento(saida!).includes('experiment')
  }).length

  const labs = contar(direcionadas.map(i => i.lab ?? 'Sem laboratório definido'))
  const grupos: GrupoPortfolio[] = [
    ...(estruturacao.length ? [{ id: 'estruturacao', titulo: 'Em estruturação', unidade: 'iniciativa' as const, responsaveis: [], quantidade: estruturacao.length, diretorias: porDiretoria(estruturacao) }] : []),
    ...labs.map(l => {
      const doLab = direcionadas.filter(i => (i.lab ?? 'Sem laboratório definido') === l.nome)
      return { id: `lab-${l.nome}`, titulo: l.nome, unidade: 'experimento' as const, responsaveis: RESPONSAVEIS_DO_LAB[l.nome] ?? [], quantidade: doLab.length, diretorias: porDiretoria(doLab) }
    }),
  ]

  return {
    total: dela.length,
    emEstruturacao: estruturacao.length,
    direcionadas: direcionadas.length,
    comBeneficio: oportunidades.filter(i => i.beneficio).length,
    porLab,
    porArea,
    etapas: ETAPAS_EXPLORACAO.map(e => ({ ...e, coluna: COLUNA_DA_ETAPA[e.n] ?? null, quantidade: estruturacao.filter(i => i.etapa === e.n).length })),
    saidas: { experimentacao: direcionadas.length, outrasEsteiras, canceladas },
    responsavel,
    insights: montarInsights(oportunidades, estruturacao, porArea, labs),
    grupos,
  }
}
