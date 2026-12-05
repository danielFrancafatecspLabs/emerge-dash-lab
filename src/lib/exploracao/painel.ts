// Painel e portfólio da Exploração, com dados do Jira. Uma lista só (`itens`) alimenta as duas visões, para os
// números nunca se contradizerem:
// - Em estruturação: Iniciativas do board de Ideação ainda em análise (Backlog / Em refinamento, ou um status com o nome
//   de uma das etapas abaixo) e sem experimento aberto. São as "novas iniciativas".
// - Direcionadas para Experimentação: Epics do board de Experimentação nas colunas Backlog e Refinamento — as ideias já
//   avaliadas como experimento (a mesma regra da seção "Exploração" do deck Semanal).
// As etapas 1 a 5 do processo vêm do status da Iniciativa (pelo nome); as saídas, do que já deixou as etapas.

import { limparDescricao } from '../report-utils'
import { nomeDeCancelado } from '../concluido'
import { statusIdsDeExploracao } from '../weekly'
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

/** Status do board de Ideação que são exploração (ids estáveis, os mesmos da Weekly). */
const IDEACAO_EM_ANALISE = new Set(['10057', '14538'])
const JANELA_CANCELADAS_DIAS = 90
const DIA = 86_400_000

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
  entrada: string | null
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
  porEntrada: Contagem[]
  etapas: { n: number; nome: string; quantidade: number }[]
  saidas: { experimentacao: number; outrasEsteiras: number; canceladas: number; janelaCanceladasDias: number }
  insights: string[]
  grupos: GrupoPortfolio[]
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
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

/** Etapa do processo pelo status da Iniciativa (pelo nome; os ids de Backlog e Em refinamento como reserva). */
export function etapaDoStatus(status: { id?: string; name?: string } | null | undefined): number | null {
  const n = semAcento(status?.name ?? '')
  if (n.includes('direcion')) return 5
  if (n.includes('gate') || n.includes('e experimento')) return 4
  if (n.includes('ficha')) return 3
  if (n.includes('estrutur') || n.includes('refinamento') || status?.id === '14538') return 2
  if (n.includes('analis') || n.includes('backlog') || status?.id === '10057') return 1
  return null
}

const ativo = (e: EpicDetail) => !nomeDeCancelado(e.status?.name) && e.status?.id !== '10015'

function itemDaIniciativa(i: Iniciativa, etapa: number): ItemExploracao {
  const beneficio = i.beneficioQuantitativo && i.beneficioQuantitativo > 0 ? i.beneficioQuantitativo : null
  return {
    key: i.key,
    nome: i.nome,
    descricao: descricaoOuStatus(i.descricao, i.status.name),
    tipo: 'iniciativa',
    status: 'Exploração',
    statusJira: i.status.name,
    lab: nomeDoLab(i.timeResponsavel),
    area: texto(i.dominio),
    diretor: texto(i.sponsor),
    beneficio,
    etapa,
    entrada: (i as any).entrada ?? null,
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
    entrada: (e as any).entrada ?? null,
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

export function montarPainelExploracao(data: DashboardData, board2735Config?: JiraBoardConfiguration, hoje = new Date()): PainelExploracao {
  const labDaIniciativa = new Map(data.iniciativas.map(i => [i.key, i.timeResponsavel ?? null]))

  // Em estruturação: iniciativas em análise, ainda sem experimento aberto.
  const estruturacao = data.iniciativas
    .filter(i => !nomeDeCancelado(i.status?.name) && !i.epics.some(ativo))
    .map(i => ({ i, etapa: IDEACAO_EM_ANALISE.has(i.status?.id) || /analis|estrutur|ficha|gate|direcion/.test(semAcento(i.status?.name ?? '')) ? etapaDoStatus(i.status) : null }))
    .filter((x): x is { i: Iniciativa; etapa: number } => x.etapa !== null)
    .map(x => itemDaIniciativa(x.i, x.etapa))

  // Direcionadas para Experimentação: Epics nas colunas Backlog e Refinamento do board de Experimentação.
  const idsExploracao = new Set(statusIdsDeExploracao(board2735Config))
  const direcionadas = data.allEpics.filter(e => idsExploracao.has(e.status?.id) && ativo(e)).map(e => itemDoEpic(e, labDaIniciativa))

  const itens = [...estruturacao, ...direcionadas]
  const porLab = contar(direcionadas.map(i => i.lab))
  const porArea = contar(itens.map(i => i.area))
  const porEntrada = contar(itens.map(i => i.entrada))

  const desde = hoje.getTime() - JANELA_CANCELADAS_DIAS * DIA
  const canceladas = data.iniciativas.filter(i => nomeDeCancelado(i.status?.name) && !i.epics.length
    && i.atualizadoEm && new Date(i.atualizadoEm).getTime() >= desde).length
  const outrasEsteiras = data.iniciativas.filter(i => /esteira/.test(semAcento(i.status?.name ?? ''))).length

  const labs = contar(direcionadas.map(i => i.lab ?? 'Sem laboratório definido'))
  const grupos: GrupoPortfolio[] = [
    ...(estruturacao.length ? [{ id: 'estruturacao', titulo: 'Em estruturação', unidade: 'iniciativa' as const, responsaveis: [], quantidade: estruturacao.length, diretorias: porDiretoria(estruturacao) }] : []),
    ...labs.map(l => {
      const doLab = direcionadas.filter(i => (i.lab ?? 'Sem laboratório definido') === l.nome)
      return { id: `lab-${l.nome}`, titulo: l.nome, unidade: 'experimento' as const, responsaveis: RESPONSAVEIS_DO_LAB[l.nome] ?? [], quantidade: doLab.length, diretorias: porDiretoria(doLab) }
    }),
  ]

  return {
    total: itens.length,
    emEstruturacao: estruturacao.length,
    direcionadas: direcionadas.length,
    comBeneficio: itens.filter(i => i.beneficio).length,
    porLab,
    porArea,
    porEntrada,
    etapas: ETAPAS_EXPLORACAO.map(e => ({ ...e, quantidade: estruturacao.filter(i => i.etapa === e.n).length })),
    saidas: { experimentacao: direcionadas.length, outrasEsteiras, canceladas, janelaCanceladasDias: JANELA_CANCELADAS_DIAS },
    insights: montarInsights(itens, estruturacao, porArea, porLab),
    grupos,
  }
}
