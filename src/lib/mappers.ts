import { ESTAGIO_DA_ETAPA, etapaValidada, hipoteseDoCampo } from './hipoteses'
import {
  JiraIssue,
  JiraStatus,
  EpicDetail,
  Iniciativa,
  DashboardData,
  PipelineCount,
  MercadoAgregado,
  LeadTimeStats,
  LeadTimeJornada,
  LeadTimeJornadaFase,
  CycleTimeEstagio,
  CycleTimeDiagnostico,
  ExperimentacaoDetalhe,
  MonitoramentoData,
  BeneficioPorArea,
  FunilEtapa,
  ConclusaoMensal,
  MaturidadeEstagio,
  InsightExecutivo,
  SerieMensal,
  PeriodoFiltro,
  IniciativaLab,
} from './types'
import type { ChangelogEntry } from './jira'
import { CAMPOS_BLOQUEIO_PADRAO, ehCampoDeBloqueio, epicBloqueado, sinaisDeBloqueio } from './bloqueio'
import { ehExperimentoConcluido, nomeDeCancelado, dataDoExperimento } from './concluido'
import { dataDoPeriodoAjustado } from './metricas/periodo-ajustado'
import type { MetaCategoria } from './portfolio-classifier'
import { metaDoCampoJira } from './meta-estrategica'
import { media, normalizarStatus, porMes, semOutliers } from './metricas/regras'
import { marcarBeneficiosRepetidos } from './metricas/beneficio-repetido'
// Simplified type for board configuration (shape varies by API); keep as any to avoid strict coupling here
type JiraBoardConfiguration = any
import type { SegmentoMercado } from './segmento-classifier'

// Mapeamento determinístico de domínio → mercado (mesmo do segmento-classifier)
const DOMAIN_TO_MARKET_FALLBACK: Record<string, SegmentoMercado> = {
  'Atendimento': 'Consumo',
  'Digital': 'Consumo',
  'TV': 'Consumo',
  'Comercial': 'Consumo',
  'Vendas': 'Consumo',
  'PME': 'PME/GE/GOV',
  'GE': 'PME/GE/GOV',
  'GOV': 'PME/GE/GOV',
  'Hitss': 'PME/GE/GOV',
  'TI': 'Corporativo',
  'Rede': 'Corporativo',
  'Operações Técnicas': 'Corporativo',
  'Financeiro / ADM': 'Corporativo',
  'Jurídico': 'Corporativo',
  'Corporativo': 'Corporativo',
  'RH': 'Corporativo',
  'Compras': 'Corporativo',
  'Dados e IA': 'Corporativo',
  'Segurança': 'Corporativo',
  'Engenharia': 'Corporativo',
}

// Fallback para epics sem classificação no mapa (não deve acontecer na prática)
function getSegmentoFallback(dominio: string | null | undefined): SegmentoMercado {
  const dom = (dominio ?? '').trim()
  if (dom.toLowerCase() === 'empresarial') return 'PME/GE/GOV'
  return DOMAIN_TO_MARKET_FALLBACK[dom] ?? 'Consumo'
}

// Status IDs confirmados via API (board 2734 — Iniciativas, board 2735 — Experimentos)
export const STATUS_PIPELINE: Record<string, keyof PipelineCount> = {
  '10004': 'BACKLOG',
  '10139': 'EM REFINAMENTO',
  '10067': 'PRONTO PARA EXECUÇÃO',
  '13045': 'AGUARDANDO PILOTO',
  '14468': 'AGUARDANDO PILOTO', // Board 2734 — Aguardando Piloto (atual)
  '12848': 'EM EXPERIMENTAÇÃO',
  '14460': 'EM EXPERIMENTAÇÃO', // Board 2734 — Em experimentação (atual)
  '14459': 'EM PILOTO',         // Board 2734 — EM PILOTO (atual)
  '12847': 'EM PILOTO',         // Board 2734 — EM PILOTO (legado)
  '10504': 'EM ESCALA',
  '13562': 'EM ESCALA',         // Board 2734 — coluna "EM ESCALA" usa status "Finalizado" (13562)
  '10019': 'FINALIZADO',        // Concluído (board 2734 Iniciativas e 2735 Epics)
  '10015': 'CANCELADO',         // Cancelado (board 2734)
  // Board 2735 (Experimentos/Epics) — status específicos
  '3': 'EM EXPERIMENTAÇÃO',     // "Em andamento" (legado)
  '10204': 'EM EXPERIMENTAÇÃO', // "EM VALIDAÇÃO"
  '11201': 'EM EXPERIMENTAÇÃO', // "Em validação"
  '10057': 'BACKLOG',           // "Backlog"
  '14538': 'EM REFINAMENTO',    // "Em refinamento (migrated)"
}

// Aliases de sponsors — nomes parciais ou com typo mapeados para o nome canônico
const SPONSOR_ALIASES: Record<string, string> = {
  'Assad':            'Rodrigo Assad',
  'Sidney':           'Sidney Neves',
  'Marcos Zumba':     'Marco Zumba',
  'Carla Tieme':      'Carla Tiemi',
  'Duclos':           'Rodrigo Duclos',
  'Rogerio Estrela':  'Rogério Estrela',
  'Patricia Mofato':  'Patrícia Mofato',
}

export function normalizeSponsor(raw: string): string {
  const trimmed = raw.trim()
  return SPONSOR_ALIASES[trimmed] ?? trimmed
}

// Aliases de Labs — normaliza variações de digitação do mesmo laboratório
const LAB_ALIASES: Record<string, string> = {
  'Beon Labs': 'Beon Labs',
  'BeOn Labs': 'Beon Labs',
  'BeON Labs': 'Beon Labs',
  'Beon Labs - TI': 'Beon Labs',
  'BeOn Labs - TI': 'Beon Labs',
  'BeON Labs - TI': 'Beon Labs',
  'Beon Labs-TI': 'Beon Labs',
  'BeOn Labs-TI': 'Beon Labs',
  'BeON Labs-TI': 'Beon Labs',
  'BeonLabs': 'Beon Labs',
  'Beonlabs': 'Beon Labs',
  'beon labs': 'Beon Labs',
  'beon labs - ti': 'Beon Labs',
  'LABORATÓRIO DE DADOS E IA': 'Laboratório de Dados e IA',
  'LAB DE DADOS E IA': 'Laboratório de Dados e IA',
  'Lab de Dados e IA': 'Laboratório de Dados e IA',
  'LAB DE DADOS': 'Laboratório de Dados e IA',
  'Lab de Dados': 'Laboratório de Dados e IA',
  'CIENTISTA DE DADOS': 'Laboratório de Dados e IA',
  'Cientista de Dados': 'Laboratório de Dados e IA',
  'CX LAB': 'CX Lab',
  'CX Lab': 'CX Lab',
  'Cx Lab': 'CX Lab',
}

/** Chaves das issues vinculadas (qualquer tipo de vínculo, nos dois sentidos). */
function chavesVinculadas(f: JiraIssue['fields']): string[] {
  return [...new Set((f.issuelinks ?? []).map(l => l.inwardIssue?.key ?? l.outwardIssue?.key).filter((k): k is string => !!k))]
}

/** Valor de um campo do Jira (option com .value ou texto), aparado; vazio = null. */
function valorDeCampo(v: unknown): string | null {
  const t = typeof v === 'object' && v !== null ? (v as { value?: unknown }).value : v
  const s = typeof t === 'string' ? t.trim() : ''
  return s || null
}

function normalizeLab(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  const direct = LAB_ALIASES[trimmed]
  if (direct) return direct
  // Fallback case-insensitive: busca parcial no alias map
  const upper = trimmed.toUpperCase()
  for (const [key, value] of Object.entries(LAB_ALIASES)) {
    if (key.toUpperCase() === upper) return value
  }
  return trimmed
}

function mapEpicToDetail(epic: JiraIssue, changelog?: ChangelogEntry[]): EpicDetail {
  const f = epic.fields
  const bloqueio = sinaisDeBloqueio(f)

  // Extrai data de conclusão do changelog: primeira vez que status mudou para um status de conclusão
  // O changelog da API retorna toString como o NOME do status (ex: "Done", "Concluído", "FINALIZADO")
  // e também pode retornar o ID numérico. Verificamos ambos.
  const STATUS_CONCLUIDO_IDS = new Set(['10003', '10019'])
  const STATUS_CONCLUIDO_NOMES = new Set(['Done', 'Concluído', 'FINALIZADO', 'Concluido'])
  let concluidoEm: string | null = null
  if (changelog && changelog.length > 0) {
    const sorted = [...changelog].sort(
      (a, b) => new Date(a.created).getTime() - new Date(b.created).getTime()
    )
    for (const entry of sorted) {
      for (const item of entry.items) {
        if (item.field === 'status') {
          const toStr = item.toString?.trim() ?? ''
          // O changelog traz o id do status em `to` e o nome em `toString` (que pode vir em caixa alta ou sem acento).
          const toId = (item as typeof item & { to?: string }).to ?? ''
          const nome = toStr.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
          if (STATUS_CONCLUIDO_IDS.has(toId) || STATUS_CONCLUIDO_IDS.has(toStr) || STATUS_CONCLUIDO_NOMES.has(toStr) || nome === 'CONCLUIDO' || nome === 'DONE') {
            concluidoEm = entry.created
            break
          }
        }
      }
      if (concluidoEm) break
    }
  }

  // Sem o histórico (a busca falhou nesta leitura), a data em que o status mudou de categoria no Jira: para quem está
  // em Concluído, é a conclusão. Assim o experimento não muda de período de uma leitura para outra.
  const mudouDeCategoria = (f as unknown as { statuscategorychangedate?: string | null }).statuscategorychangedate ?? null
  const STATUS_CONCLUIDO_ATUAL = f.status?.id === '10019' && !nomeDeCancelado(f.status?.name)
  if (!concluidoEm && STATUS_CONCLUIDO_ATUAL && mudouDeCategoria) concluidoEm = mudouDeCategoria

  // Data do cancelamento: a última vez que o status foi para Cancelado (o filtro de período da Estratégia usa).
  let canceladoEm: string | null = null
  for (const entry of changelog ?? []) {
    for (const item of entry.items) {
      if (item.field !== 'status') continue
      const toId = (item as typeof item & { to?: string }).to ?? ''
      const nome = (item.toString ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
      if ((toId === '10015' || nome.includes('CANCEL')) && (!canceladoEm || Date.parse(entry.created) > Date.parse(canceladoEm))) canceladoEm = entry.created
    }
  }

  if (!canceladoEm && (f.status?.id === '10015' || nomeDeCancelado(f.status?.name)) && mudouDeCategoria) canceladoEm = mudouDeCategoria

  return {
    key: epic.key,
    nome: f.summary,
    status: f.status,
    parentKey: epic.fields.parent?.key ?? null,
    tecnologia: (typeof (f.tecnologia as any) === 'object' && (f.tecnologia as any) !== null) ? ((f.tecnologia as any).value ?? null) : (f.tecnologia ?? null),
    sponsor: f.customfield_30394 ? normalizeSponsor(f.customfield_30394) : null,
    bo: f.customfield_30340 ?? null,
    complexidade: (typeof (f.customfield_30358 as any) === 'object' && (f.customfield_30358 as any) !== null) ? ((f.customfield_30358 as any).value ?? null) : (f.customfield_30358 ?? null),
    timeResponsavel: normalizeLab((typeof (f.customfield_31438 as any) === 'object' && (f.customfield_31438 as any) != null) ? ((f.customfield_31438 as any).value ?? ((typeof (f.customfield_30357 as any) === 'object' && (f.customfield_30357 as any) != null) ? (f.customfield_30357 as any).value : f.customfield_30357) ?? null) : ((typeof (f.customfield_30357 as any) === 'object' && (f.customfield_30357 as any) != null) ? ((f.customfield_30357 as any).value ?? null) : (f.customfield_30357 ?? null))),
    beneficioQuantitativo: f.customfield_30216 ?? null,
    beneficioQualitativo: f.customfield_30222 ?? null,
    dominio: f.customfield_30021?.value ?? f.customfield_11987?.value ?? f.customfield_11991?.value ?? null,
    custoEstimado: f.customfield_30402 ?? null,
    custoRealizado: f.customfield_30453 ?? null,
    segmento: f.customfield_30445?.value ?? null,
    portfolio: f.customfield_30110?.value ?? null,
    diretoria: f.customfield_21499 ?? null,
    metaCategoria: null,
    metaEstrategica: f.customfield_32432?.value ?? null,
    metaOrigem: null,
    tipo: f.issuetype?.name ?? null,
    mercado: getSegmentoFallback(f.customfield_11987?.value ?? f.customfield_30014),
    descricao: f.description ?? null,
    motivoBloqueio: bloqueio.motivo,
    flagged: bloqueio.flag || null,
    tipoImpedimento: bloqueio.tipo,
    sinaisBloqueio: bloqueio.sinais,
    statusDetalhado: f.lastComment ?? null,
    saida: f.saida ?? null,
    hipotese: hipoteseDoCampo((f as unknown as Record<string, unknown>).customfield_33647),
    conectadas: chavesVinculadas(f),
    prioridade: f.priority?.name ?? null,
    duedate: f.duedate ?? null,
    criadoEm: f.created ?? null,
    concluidoEm,
    canceladoEm,
    entrada: typeof (f as any).entrada === 'object' ? ((f as any).entrada?.value ?? null) : ((f as any).entrada ?? null),
    anexos: f.attachment?.map(a => ({
      filename: a.filename,
      url: `${process.env.JIRA_BASE_URL}/secure/attachment/${a.id}/${encodeURIComponent(a.filename)}`,
    })) ?? null,
  }
}

const DONUT_COLORS: Record<string, string> = {
  'BACKLOG':              '#D4D4D4',
  'EM REFINAMENTO':       '#a8a29e',
  'PRONTO PARA EXECUÇÃO': '#d4d4d4',
  'EM EXPERIMENTAÇÃO':    '#ea580c',
  'AGUARDANDO PILOTO':    '#84cc16',
  'EM PILOTO':            '#16a34a',
  'EM ESCALA':            '#22C55E',
  'FINALIZADO':           '#6b7280',
  'CANCELADO':            '#ef4444',
}

const STATUS_NAME_PIPELINE: Record<string, keyof PipelineCount> = {
  'EM ESCALA': 'EM ESCALA',
  'ESCALA': 'EM ESCALA',
  'AGUARDANDO PILOTO': 'AGUARDANDO PILOTO',
  'EM PILOTO': 'EM PILOTO',
  'EM EXPERIMENTAÇÃO': 'EM EXPERIMENTAÇÃO',
  'EM ANDAMENTO': 'EM EXPERIMENTAÇÃO',
  'EM VALIDAÇÃO': 'EM EXPERIMENTAÇÃO',
  'EM VALIDACAO': 'EM EXPERIMENTAÇÃO',
  'FINALIZADO': 'FINALIZADO',
  'CONCLUÍDO': 'FINALIZADO',
  'CONCLUIDO': 'FINALIZADO',
  'DONE': 'FINALIZADO',
  'CANCELADO': 'CANCELADO',
  'BACKLOG': 'BACKLOG',
  'EM REFINAMENTO': 'EM REFINAMENTO',
  'PRONTO PARA EXECUÇÃO': 'PRONTO PARA EXECUÇÃO',
}

export { nomeDeCancelado }

/**
 * Experimento cancelado (fica fora do benefício potencial). Vale o NOME do status: o Jira reaproveita ids entre
 * boards, então um "Cancelado" pode vir com um id que o mapa associa a outra etapa.
 */
export const epicCancelado = (e: Pick<EpicDetail, 'status'>) => e.status?.id === '10015' || nomeDeCancelado(e.status?.name)

export function getPipelineStage(status: JiraStatus): keyof PipelineCount | undefined {
  const normalized = status.name.trim().toUpperCase()
  // Cancelado pelo nome vem antes do id: o Jira reaproveita ids entre boards, e um status chamado "Cancelado" com um
  // id de outra etapa entrava como essa etapa (e o benefício dele ia para o total).
  if (nomeDeCancelado(status.name)) return 'CANCELADO'
  // Primeiro tenta pelo ID (mais preciso)
  const byId = STATUS_PIPELINE[status.id]
  if (byId) return byId
  // Depois tenta pelo nome exato
  const byName = STATUS_NAME_PIPELINE[normalized]
  if (byName) return byName
  // Fallback: busca parcial por palavras-chave
  if (normalized.includes('ESCALA') && !normalized.includes('AGUARDANDO')) return 'EM ESCALA'
  // "Aguardando" antes de "piloto": um status como "Aguardando validação do piloto" é aguardando, não em piloto.
  if (normalized.includes('AGUARDANDO')) return 'AGUARDANDO PILOTO'
  if (normalized.includes('PILOTO')) return 'EM PILOTO'
  if (normalized.includes('EXPERIMENTA') || normalized.includes('ANDAMENTO') || normalized.includes('VALIDAÇÃO') || normalized.includes('VALIDACAO')) return 'EM EXPERIMENTAÇÃO'
  if (normalized.includes('CONCLUÍ') || normalized.includes('CONCLUI') || normalized === 'DONE') return 'FINALIZADO'
  if (normalized.includes('CANCEL') || normalized.includes('DESCONTINU')) return 'CANCELADO'
  if (normalized.includes('BACKLOG')) return 'BACKLOG'
  if (normalized.includes('REFINAMENTO')) return 'EM REFINAMENTO'
  if (normalized.includes('PRONTO')) return 'PRONTO PARA EXECUÇÃO'
  return undefined
}

export function buildDashboardData(
  iniciativasRaw: JiraIssue[],
  epicsRaw: JiraIssue[],
  portfolioClassification: Record<string, MetaCategoria> = {},
  segmentoClassification: Record<string, SegmentoMercado> = {},
  boardConfig?: JiraBoardConfiguration,
  epicChangelogs: Record<string, ChangelogEntry[]> = {},
  iniciativaChangelogs: Record<string, ChangelogEntry[]> = {}
): DashboardData {
  // 1. Mapear todos os epics com metaCategoria e segmento (LLM)
  const epicDetailMap = new Map(
    epicsRaw.map(e => {
      const detail = mapEpicToDetail(e, epicChangelogs[e.key])
      const seg = segmentoClassification[e.key]
      if (seg) detail.mercado = seg
      return [e.key, { ...detail, metaCategoria: portfolioClassification[e.key] ?? null }]
    })
  )

  // 1.0 Benefício repetido (ciclos e cópias do mesmo experimento): conta uma vez só, em todas as telas.
  marcarBeneficiosRepetidos([...epicDetailMap.values()])
  // Exceção de período (lib/metricas/periodo-ajustado.ts): itens que contam num ano diferente do da regra.
  for (const e of epicDetailMap.values()) {
    const d = dataDoPeriodoAjustado(e.key, e.parentKey)
    if (d) e.dataNoPeriodo = d
  }

  // 1.1 Meta estratégica: o campo "Meta Estratégica" do Jira manda. Vale o do Epic; quando vazio, o da
  // Iniciativa-mãe; a classificação por IA fica só como último recurso (para quem não tem o campo preenchido).
  const metaDaIniciativa = new Map<string, MetaCategoria | null>()
  for (const ini of iniciativasRaw) {
    metaDaIniciativa.set(ini.key, metaDoCampoJira(ini.fields.customfield_32432?.value))
  }
  for (const epic of epicsRaw) {
    const detail = epicDetailMap.get(epic.key)
    if (!detail) continue
    const doEpic = metaDoCampoJira(epic.fields.customfield_32432?.value)
    const daMae = epic.fields.parent?.key ? metaDaIniciativa.get(epic.fields.parent.key) ?? null : null
    if (doEpic) {
      detail.metaCategoria = doEpic
      detail.metaOrigem = 'epic'
    } else if (daMae) {
      detail.metaCategoria = daMae
      detail.metaOrigem = 'iniciativa'
    } else if (detail.metaCategoria) {
      detail.metaOrigem = 'ia'
    } else {
      detail.metaOrigem = null
    }
  }

  // 2. Agrupar Epics por Iniciativa-mãe (via parent.key)
  const epicsByParent = new Map<string, JiraIssue[]>()
  for (const epic of epicsRaw) {
    const parentKey = epic.fields.parent?.key
    if (!parentKey) continue
    if (!epicsByParent.has(parentKey)) epicsByParent.set(parentKey, [])
    epicsByParent.get(parentKey)!.push(epic)
  }

  // 2.1 Propagar timeResponsavel e dominio da Iniciativa (pai) para os Epics filhos
  const iniciativaParentMap = new Map<string, JiraIssue>()
  for (const ini of iniciativasRaw) {
    iniciativaParentMap.set(ini.key, ini)
  }
  for (const [parentKey, epics] of epicsByParent) {
    const parent = iniciativaParentMap.get(parentKey)
    if (!parent) continue
    const parentFields = parent.fields
    const timeResp = normalizeLab((typeof (parentFields.customfield_31438 as any) === 'object' && (parentFields.customfield_31438 as any) != null)
      ? ((parentFields.customfield_31438 as any).value ?? ((typeof (parentFields.customfield_30357 as any) === 'object' && (parentFields.customfield_30357 as any) != null) ? (parentFields.customfield_30357 as any).value : parentFields.customfield_30357) ?? null)
      : ((typeof (parentFields.customfield_30357 as any) === 'object' && (parentFields.customfield_30357 as any) != null) ? ((parentFields.customfield_30357 as any).value ?? null) : (parentFields.customfield_30357 ?? null)))
    const dominio = (typeof (parentFields.customfield_30021 as any) === 'object' && (parentFields.customfield_30021 as any) != null)
      ? ((parentFields.customfield_30021 as any).value ?? (typeof (parentFields.customfield_11987 as any) === 'object' && (parentFields.customfield_11987 as any) != null ? (parentFields.customfield_11987 as any).value : parentFields.customfield_11987) ?? (typeof (parentFields.customfield_11991 as any) === 'object' && (parentFields.customfield_11991 as any) != null ? (parentFields.customfield_11991 as any).value : parentFields.customfield_11991) ?? null)
      : (parentFields.customfield_30021?.value ?? parentFields.customfield_11987?.value ?? parentFields.customfield_11991?.value ?? null)
    for (const epic of epics) {
      const detail = epicDetailMap.get(epic.key)
      if (detail) {
        if (!detail.timeResponsavel && timeResp) detail.timeResponsavel = timeResp
        if (!detail.dominio && dominio) detail.dominio = dominio
      }
    }
  }

  // 3. Montar Iniciativas com Epics agregados
  const iniciativas: Iniciativa[] = iniciativasRaw.map(ini => {
    const myEpics = (epicsByParent.get(ini.key) ?? []).map(e => epicDetailMap.get(e.key)!)
    const metaCounts = new Map<MetaCategoria, { count: number; valor: number }>()
    for (const epic of myEpics) {
      const meta = epic.metaCategoria
      if (!meta) continue
      // meta may be a string; ensure it's treated as MetaCategoria when indexing
      const metaKey = meta as MetaCategoria
      const existing = metaCounts.get(metaKey) ?? { count: 0, valor: 0 }
      existing.count += 1
      existing.valor += epic.beneficioQuantitativo ?? 0
      metaCounts.set(metaKey, existing)
    }
    // A meta da Iniciativa é a do próprio campo "Meta Estratégica"; sem ele, a meta dominante entre os Epics.
    const metaCategoria = metaDaIniciativa.get(ini.key)
      ?? Array.from(metaCounts.entries())
        .sort((a, b) => {
          if (b[1].count !== a[1].count) return b[1].count - a[1].count
          return b[1].valor - a[1].valor
        })[0]?.[0] ?? null
    return {
      key: ini.key,
      nome: ini.fields.summary,
      status: ini.fields.status,
      metaCategoria,
      epics: myEpics,
      beneficioQuantitativo: ini.fields.customfield_30216 ?? null,
      beneficioQuantitativoTotal: myEpics.reduce(
        (s, e) => s + (e.beneficioQuantitativo ?? 0), 0
      ),
      dominios: Array.from(new Set(myEpics.map(e => e.dominio).filter(Boolean) as string[])),
      sponsors: Array.from(new Set(myEpics.map(e => e.sponsor).filter(Boolean) as string[])),
      segmentos: Array.from(new Set(myEpics.map(e => e.segmento).filter(Boolean) as string[])),
      timeResponsavel: normalizeLab(ini.fields.customfield_31438?.value ?? ini.fields.customfield_30357 ?? null),
      sponsor: ini.fields.customfield_30394 ? normalizeSponsor(ini.fields.customfield_30394) : null,
      criadoEm: ini.fields.created ?? null,
      atualizadoEm: ini.fields.updated ?? null,
      descricao: ini.fields.description ?? null,
      bo: ini.fields.customfield_30340 ?? null,
      dominio: ini.fields.customfield_30021?.value ?? ini.fields.customfield_11987?.value ?? ini.fields.customfield_11991?.value ?? null,
      responsavel: (ini.fields as any).assignee?.displayName ?? null,
      diretoria: valorDeCampo((ini.fields as any).customfield_33646) ?? valorDeCampo((ini.fields as any).customfield_21499),
      saida: valorDeCampo((ini.fields as any).customfield_32820),
      entrada: typeof (ini.fields as any).entrada === 'object' ? ((ini.fields as any).entrada?.value ?? null) : ((ini.fields as any).entrada ?? null),
      statusDetalhado: ini.fields.lastComment ?? null,
      conectadas: chavesVinculadas(ini.fields),
    }
  })

  // 3. Pipeline — contagem por coluna (Iniciativas)
  // Extrai os status IDs de cada coluna do board 2734 a partir do boardConfig
  const colunaStatusIds = new Map<string, string[]>()
  const colunaNomeNormalizado = new Map<string, string>()
  if (boardConfig?.columnConfig?.columns) {
    for (const col of boardConfig.columnConfig.columns) {
      const nomeUpper = col.name.trim().toUpperCase()
      colunaNomeNormalizado.set(nomeUpper, col.name.trim())
      colunaStatusIds.set(nomeUpper, (col.statuses || []).map((s: any) => s.id))
    }
  }

  // Função auxiliar: dado um status, descobre a qual coluna pertence
  function getColunaPeloStatus(status: JiraStatus): string | undefined {
    for (const [colNome, ids] of colunaStatusIds.entries()) {
      if (ids.includes(status.id)) return colNome
    }
    return undefined
  }

  // Mapeia nome da coluna → chave do PipelineCount
  function colunaParaPipelineKey(colNome: string): keyof PipelineCount | undefined {
    const n = colNome.toUpperCase()
    if (n.includes('BACKLOG')) return 'BACKLOG'
    if (n.includes('REFINAMENTO')) return 'EM REFINAMENTO'
    if (n.includes('PRONTO')) return 'PRONTO PARA EXECUÇÃO'
    if (n.includes('EXPERIMENTA')) return 'EM EXPERIMENTAÇÃO'
    if (n.includes('AGUARDANDO PILOTO')) return 'AGUARDANDO PILOTO'
    if (n === 'EM PILOTO' || n.includes('PILOTO')) return 'EM PILOTO'
    if (n.includes('ESCALA')) return 'EM ESCALA'
    if (n.includes('FINALIZADO') || n.includes('CONCLUÍDO')) return 'FINALIZADO'
    if (n.includes('CANCELADO')) return 'CANCELADO'
    return undefined
  }

  // IDs das colunas EM PILOTO e EM ESCALA (para exportar no DashboardData)
  const pilotoStatusIds: string[] = colunaStatusIds.get('EM PILOTO') ?? ['12847']
  const escalaStatusIds: string[] = colunaStatusIds.get('EM ESCALA') ?? []

  const pipelineActual: PipelineCount = {
    BACKLOG: 0, 'EM REFINAMENTO': 0, 'PRONTO PARA EXECUÇÃO': 0,
    'EM EXPERIMENTAÇÃO': 0, 'AGUARDANDO PILOTO': 0, 'EM PILOTO': 0,
    'EM ESCALA': 0, FINALIZADO: 0, CANCELADO: 0,
  }
  for (const ini of iniciativas) {
    // Aguardando piloto, piloto e escala (Finalizado incluído): a regra oficial, igual em todas as telas.
    const etapa = etapaValidada(ini.status)
    if (etapa) { pipelineActual[ESTAGIO_DA_ETAPA[etapa]]++; continue }
    // Tenta primeiro pelo boardConfig (mais preciso)
    const colNome = getColunaPeloStatus(ini.status)
    if (colNome) {
      const key = colunaParaPipelineKey(colNome)
      if (key) { pipelineActual[key]++; continue }
    }
    // Fallback: usa o mapeamento antigo por status ID/nome
    const col = getPipelineStage(ini.status)
    if (col) pipelineActual[col]++
  }

  const pipeline: PipelineCount = { ...pipelineActual }

  // Contagens específicas por status ID para os cards do Resumo do Portfólio
  const iniciativasAguardandoPiloto = iniciativas.filter(i => i.status.id === '13045').length
  const iniciativasEmPiloto         = iniciativas.filter(i => i.status.id === '12847').length

  // 4. Métricas de Epics ativos
  const epicsAtivos = epicsRaw.filter(e =>
    e.fields.status.id !== '10015' && e.fields.status.id !== '10019' && !nomeDeCancelado(e.fields.status.name)
  )
  const allEpicDetails = Array.from(epicDetailMap.values())

  // Ordenar por prioridade: itens com prioridade mais alta aparecem primeiro.
  // Definimos uma ordem de prioridade conhecida (Ex: Blocker > Critical > High > Medium > Low)
  const PRIORITY_ORDER = ['High', 'Medium', 'Low']
  allEpicDetails.sort((a, b) => {
    const ai = PRIORITY_ORDER.indexOf((a.prioridade ?? '').toString())
    const bi = PRIORITY_ORDER.indexOf((b.prioridade ?? '').toString())
    const aIndex = ai === -1 ? PRIORITY_ORDER.length : ai
    const bIndex = bi === -1 ? PRIORITY_ORDER.length : bi
    if (aIndex !== bIndex) return aIndex - bIndex
    // Fallback para ordenar por beneficio quantitativo decrescente
    return (b.beneficioQuantitativo ?? 0) - (a.beneficioQuantitativo ?? 0)
  })

  // Benefício vem dos Epics (customfield_30216 preenchido no board 2735); o potencial nunca soma os cancelados.
  const epicsComBeneficio = allEpicDetails.filter(e => (e.beneficioQuantitativo ?? 0) > 0 && !epicCancelado(e))
  const beneficioTotal = epicsComBeneficio.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0)
  const beneficioMedio = epicsComBeneficio.length ? beneficioTotal / epicsComBeneficio.length : 0

  // 5. Portfólio por mercado (via classificação LLM: EBITDA / NPS / Receita, por epic.key)
  const mercadoMap = new Map<string, EpicDetail[]>()
  for (const e of allEpicDetails) {
    const cat = portfolioClassification[e.key] ?? 'Não classificado'
    if (!mercadoMap.has(cat)) mercadoMap.set(cat, [])
    mercadoMap.get(cat)!.push(e)
  }

  const mercados: MercadoAgregado[] = Array.from(mercadoMap.entries()).map(([nome, epics]) => {
    const domCount = new Map<string, number>()
    for (const e of epics) {
      if (e.dominio) domCount.set(e.dominio, (domCount.get(e.dominio) ?? 0) + 1)
    }
    const total = epics.length
    const dominios = Array.from(domCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([n, count]) => ({ nome: n, count, pct: Math.round((count / total) * 100) }))
    return {
      nome,
      qtdExperimentos: epics.length,
      valorPotencial: epics.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0),
      dominios,
      epics,
      alertas: {
        bloqueadosIA:       epics.filter(epicBloqueado).length,
        aguardandoDelivery: epics.filter(e => e.status.id === '10067').length,
        semSponsor:         epics.filter(e => !e.sponsor).length,
      },
    }
  }).sort((a, b) => b.qtdExperimentos - a.qtdExperimentos)

  // 6. Portfólio por segmento de mercado (Consumo / Corporativo / PME/GE/GOV)
  const dominioByKey = new Map(epicsRaw.map(e => [e.key, e.fields.customfield_30014 ?? null]))
  const SEGMENTOS: SegmentoMercado[] = ['Consumo', 'Corporativo', 'PME/GE/GOV']
  const segMap = new Map<SegmentoMercado, EpicDetail[]>(SEGMENTOS.map(s => [s, []]))
  for (const e of allEpicDetails) {
    const seg: SegmentoMercado =
      segmentoClassification[e.key] ?? getSegmentoFallback(dominioByKey.get(e.key))
    const bucket = segMap.get(seg)
    if (bucket) bucket.push(e)
    else segMap.get('Consumo')!.push(e)
  }
  const mercadosSegmento: MercadoAgregado[] = SEGMENTOS.map(seg => {
    const epics = segMap.get(seg)!
    const domCount = new Map<string, number>()
    for (const e of epics) {
      if (e.dominio) domCount.set(e.dominio, (domCount.get(e.dominio) ?? 0) + 1)
    }
    const total = epics.length
    const dominios = Array.from(domCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([n, count]) => ({ nome: n, count, pct: Math.round((count / total) * 100) }))
    return {
      nome: seg,
      qtdExperimentos: epics.length,
      valorPotencial: epics.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0),
      dominios,
      epics,
      alertas: {
        bloqueadosIA:       epics.filter(epicBloqueado).length,
        aguardandoDelivery: epics.filter(e => e.status.id === '10067').length,
        semSponsor:         epics.filter(e => !e.sponsor).length,
      },
    }
  })

  // 7. Top 5 Epics por benefício quantitativo
  const top5Epics: EpicDetail[] = [...allEpicDetails]
    .filter(e => (e.beneficioQuantitativo ?? 0) > 0)
    .sort((a, b) => (b.beneficioQuantitativo ?? 0) - (a.beneficioQuantitativo ?? 0))
    .slice(0, 5)

  // 7. Top Sponsors
  const sponsorCount = new Map<string, number>()
  for (const e of allEpicDetails) {
    if (e.sponsor) sponsorCount.set(e.sponsor, (sponsorCount.get(e.sponsor) ?? 0) + 1)
  }
  const topSponsors = Array.from(sponsorCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([nome, count]) => ({ nome, count }))

  // 8. Distribuição do donut (Situação do Portfólio) — ordem e nomes customizados
  const STATUS_DONUT_ORDER: (keyof PipelineCount)[] = [
    'EM ESCALA', 'EM PILOTO', 'AGUARDANDO PILOTO', 'FINALIZADO', 'EM EXPERIMENTAÇÃO', 'PRONTO PARA EXECUÇÃO', 'EM REFINAMENTO', 'BACKLOG', 'CANCELADO',
  ]
  const STATUS_DISPLAY_NAME: Partial<Record<keyof PipelineCount, string>> = {
    'CANCELADO':  'DESCONTINUADO',
    'FINALIZADO': 'CONCLUÍDO',
  }
  const statusDistribuicao = STATUS_DONUT_ORDER
    .map(key => {
      const baseValue = pipelineActual[key] ?? 0
      return {
        name: STATUS_DISPLAY_NAME[key] ?? key,
        value: baseValue,
        color: DONUT_COLORS[key] ?? '#888',
      }
    })
    .filter(d => d.value > 0)

  // 9. Metas agregadas por categoria
  // Cada Epic conta na meta do campo "Meta Estratégica" do Jira (do próprio Epic ou, quando vazio, da
  // iniciativa-mãe — ver bloco 1.1). O count reflete número de experimentos, não de iniciativas.
  const metasAgregadas: Record<MetaCategoria, { count: number; valor: number }> = {
    EBITDA:  { count: 0, valor: 0 },
    NPS:     { count: 0, valor: 0 },
    Receita: { count: 0, valor: 0 },
  }

  const epicsPorMeta: Record<MetaCategoria, EpicDetail[]> = {
    EBITDA: [],
    NPS: [],
    Receita: [],
  }
  for (const epic of allEpicDetails) {
    const meta = epic.metaCategoria as MetaCategoria | null
    if (!meta || !(meta in metasAgregadas)) continue
    epicsPorMeta[meta].push(epic)
    metasAgregadas[meta].count++
    metasAgregadas[meta].valor += epic.beneficioQuantitativo ?? 0
  }

  const cycleTimeExpResult = calculateCycleTimeExperimentacaoDetalhado(epicChangelogs, epicsRaw)
  const leadTimeResult = calculateLeadTime(iniciativas, epicChangelogs, epicsRaw)
  const cycleTimeIdeacaoResult = calculateCycleTimeIdeacao(iniciativasRaw, iniciativaChangelogs)
  const leadTimeJornadaResult = calculateLeadTimeJornada(
    cycleTimeIdeacaoResult,
    cycleTimeExpResult.ciclos,
    cycleTimeExpResult.geral,
    epicChangelogs,
    epicsRaw
  )
  leadTimeJornadaResult.experimentacaoMensal = experimentacaoMensal(cycleTimeExpResult.mantidos)
  leadTimeJornadaResult.experimentacaoDetalhe = cycleTimeExpResult.detalhe

  return {
    iniciativas,
    allEpics: allEpicDetails,
    totalEpicsAtivos: epicsAtivos.length,
    beneficioTotal,
    beneficioMedio,
    pipeline,
    iniciativasAguardandoPiloto,
    iniciativasEmPiloto,
    mercados,
    mercadosSegmento,
    top5Epics,
    topSponsors,
    statusDistribuicao,
    metasAgregadas,
    epicsPorMeta,
    leadTime: leadTimeResult,
    cycleTimeIdeacao: cycleTimeIdeacaoResult,
    cycleTimeExperimentacao: cycleTimeExpResult.ciclos,
    cycleTimeExperimentacaoGeral: cycleTimeExpResult.geral,
    cycleTimeDiagnostico: cycleTimeExpResult.diagnostico,
    leadTimeJornada: leadTimeJornadaResult,
    pilotoStatusIds,
    escalaStatusIds,
  }
}

function calculateLeadTime(iniciativas: Iniciativa[], epicChangelogs: Record<string, ChangelogEntry[]>, epicsRaw: JiraIssue[]): LeadTimeStats {
  const agora = Date.now()
  const MS_POR_DIA = 1000 * 60 * 60 * 24

  // Lead time por estágio: média de dias desde created até agora para cada estágio
  const leadtimePorEstagio: Partial<Record<keyof PipelineCount, number>> = {}
  const estagioDias: Record<string, number[]> = {}

  for (const ini of iniciativas) {
    if (!ini.criadoEm) continue
    const criado = new Date(ini.criadoEm).getTime()
    if (isNaN(criado)) continue
    const dias = Math.round((agora - criado) / MS_POR_DIA)

    const estagio = getPipelineStage(ini.status)
    if (estagio) {
      if (!estagioDias[estagio]) estagioDias[estagio] = []
      estagioDias[estagio].push(dias)
    }
  }

  for (const [estagio, diasArr] of Object.entries(estagioDias)) {
    if (diasArr.length > 0) {
      const avg = Math.round(diasArr.reduce((s, d) => s + d, 0) / diasArr.length)
      leadtimePorEstagio[estagio as keyof PipelineCount] = avg
    }
  }

  // Lead time total: média para todas as iniciativas ativas (não CANCELADO, não FINALIZADO)
  const ativas = iniciativas.filter(i => {
    const stage = getPipelineStage(i.status)
    return stage && stage !== 'CANCELADO' && stage !== 'FINALIZADO' && i.criadoEm
  })
  const diasAtivas = ativas.map(i => {
    const criado = new Date(i.criadoEm!).getTime()
    return Math.round((agora - criado) / MS_POR_DIA)
  }).filter(d => !isNaN(d))

  const leadtimeTotalDias = diasAtivas.length > 0
    ? Math.round(diasAtivas.reduce((s, d) => s + d, 0) / diasAtivas.length)
    : 0

  // Lead time concluídas: média de dias desde created até agora para FINALIZADO
  const concluidas = iniciativas.filter(i => {
    const stage = getPipelineStage(i.status)
    return stage === 'FINALIZADO' && i.criadoEm
  })
  const diasConcluidas = concluidas.map(i => {
    const criado = new Date(i.criadoEm!).getTime()
    return Math.round((agora - criado) / MS_POR_DIA)
  }).filter(d => !isNaN(d))

  const leadtimeConcluidasDias = diasConcluidas.length > 0
    ? Math.round(diasConcluidas.reduce((s, d) => s + d, 0) / diasConcluidas.length)
    : 0

  // Cycle time de experimentação: analisa changelogs para calcular dias no status "EM EXPERIMENTAÇÃO"
  const cycleTimeExperimentacaoDias = calculateCycleTimeExperimentacao(epicChangelogs, epicsRaw)

  // Blocked time: média de dias no status atual para Epics com motivoBloqueio preenchido
  const blockedTimeDias = calculateBlockedTime(epicChangelogs, epicsRaw)

  // Blocked time específico dos Epics em experimentação
  const blockedTimeExperimentacaoDias = calculateBlockedTimeExperimentacao(epicChangelogs, epicsRaw)

  return { leadtimeTotalDias, leadtimeConcluidasDias, leadtimePorEstagio, cycleTimeExperimentacaoDias, blockedTimeDias, blockedTimeExperimentacaoDias }
}

/**
 * Calcula o tempo médio (em dias) que os Epics do board de experimentação (2735)
 * passaram nos status BACKLOG e EM REFINAMENTO — fase de "Exploração".
 * Usa o changelog dos Epics para rastrear entrada e saída desses status.
 * Considera APENAS Epics CONCLUÍDOS (status 10003 ou 10019).
 */
function calculateExploracaoDias(
  epicChangelogs: Record<string, ChangelogEntry[]>,
  epicsRaw: JiraIssue[]
): number {
  const MS_POR_DIA = 1000 * 60 * 60 * 24
  const EXPLORACAO_NAMES = new Set(['Backlog', 'BACKLOG', 'Em refinamento', 'EM REFINAMENTO'])
  const CONCLUIDO_IDS = new Set(['10003', '10019'])
  const todosDias: number[] = []

  const epicsConcluidos = epicsRaw.filter(e => CONCLUIDO_IDS.has(e.fields.status.id))

  for (const epic of epicsConcluidos) {
    const changelog = epicChangelogs[epic.key]
    if (!changelog || changelog.length === 0) continue

    const sorted = [...changelog].sort(
      (a, b) => new Date(a.created).getTime() - new Date(b.created).getTime()
    )

    // Coletar períodos em exploração como intervalos { inicio, fim }
    const periodos: { inicio: number; fim: number }[] = []
    let entrouEm: number | null = null

    for (const entry of sorted) {
      for (const item of entry.items) {
        if (item.field !== 'status') continue

        const entrou = EXPLORACAO_NAMES.has(item.toString ?? '')
        const saiu = EXPLORACAO_NAMES.has(item.fromString ?? '')

        if (entrou && !saiu) {
          entrouEm = new Date(entry.created).getTime()
        } else if (saiu && !entrou) {
          if (entrouEm !== null) {
            periodos.push({ inicio: entrouEm, fim: new Date(entry.created).getTime() })
            entrouEm = null
          }
        }
      }
    }

    if (periodos.length === 0) continue

    // Subtrair dias bloqueados que caem dentro dos períodos de exploração
    const bloqueios = getPeriodosBloqueio(epic.key, epicChangelogs)
    const totalExploracao = subtrairBloqueios(periodos, bloqueios)

    if (totalExploracao > 0) {
      todosDias.push(totalExploracao)
    }
  }

  if (todosDias.length === 0) return 0
  return Math.round(todosDias.reduce((s, d) => s + d, 0) / todosDias.length)
}

/**
 * Tempo de experimentação dos últimos 6 meses, mês a mês: a média (sem bloqueio e sem outliers) dos experimentos que
 * terminaram a experimentação em cada mês. Mês sem experimento terminado fica de fora.
 */
/**
 * Evolução do tempo de experimentação: em cada um dos últimos meses (12 por padrão, o atual incluído), a média
 * acumulada de TODOS os experimentos concluídos até o fim daquele mês (sem bloqueio e sem os fora da curva). Mês sem
 * conclusão repete a média anterior; o último ponto é a régua da Jornada. Antes da primeira conclusão, dias = null.
 */
export function experimentacaoMensal(registros: { dias: number; fim: number }[], hoje = new Date(), meses = 12) {
  const serie: { mes: string; ano: number; dias: number | null; experimentos: number; noMes: number }[] = []
  for (let i = meses - 1; i >= 0; i--) {
    const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
    const fimDoMes = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 1).getTime()
    const ate = registros.filter(r => r.fim < fimDoMes)
    const noMes = ate.filter(r => r.fim >= inicio.getTime()).length
    serie.push({ mes: MESES_ABREV[inicio.getMonth()], ano: inicio.getFullYear(), dias: ate.length ? media(ate.map(r => r.dias)) : null, experimentos: ate.length, noMes })
  }
  return serie
}

/**
 * Calcula o Lead Time da Jornada de Adoção de Tecnologia.
 * Usa os dados de cycleTimeIdeacao (já calculados via changelog) para montar
 * as fases da jornada: Exploração → Experimentação → Transição para Piloto → Piloto → Escala.
 */
function calculateLeadTimeJornada(
  cycleTimeIdeacao: CycleTimeEstagio[],
  cycleTimeExperimentacao: CycleTimeEstagio[],
  cicloGeral: CycleTimeEstagio,
  epicChangelogs: Record<string, ChangelogEntry[]>,
  epicsRaw: JiraIssue[]
): LeadTimeJornada {
  // Constrói um mapa: estagio → mediaDias
  const mapa: Record<string, number> = {}
  for (const c of cycleTimeIdeacao) {
    mapa[c.estagio] = c.mediaDias
  }

  // Fases da jornada (agregadas)
  // Exploração: tempo que os Epics ficaram em BACKLOG + EM REFINAMENTO (board 2735)
  const exploracaoDias = calculateExploracaoDias(epicChangelogs, epicsRaw)
  const experimentacaoDias = cicloGeral.mediaDias  // usa o cycle time geral de experimentação (já desconta bloqueio)
  const transicaoPilotoDias = mapa['AGUARDANDO PILOTO'] ?? 0
  const pilotoDias = mapa['EM PILOTO'] ?? 0
  const escalaDias = mapa['EM ESCALA'] ?? 0

  // Total considera todas as fases visíveis (Exploração, Experimentação, Transição, Piloto, Escala)
  const totalDias = exploracaoDias + experimentacaoDias + transicaoPilotoDias + pilotoDias + (escalaDias > 0 ? escalaDias : 0)
  const totalComFallback = totalDias > 0 ? totalDias : experimentacaoDias

  const calcPct = (d: number) => totalComFallback > 0 ? Math.round((d / totalComFallback) * 100) : 0

  // Fases exibidas (começa na Exploração)
  const fases: LeadTimeJornadaFase[] = totalDias > 0
    ? [
        { fase: 'Exploração', dias: exploracaoDias, pct: calcPct(exploracaoDias), cor: '#6366F1', destaque: false },
        { fase: 'Experimentação', dias: experimentacaoDias, pct: calcPct(experimentacaoDias), cor: '#F59E0B', destaque: true },
        { fase: 'Transição para Piloto', dias: transicaoPilotoDias, pct: calcPct(transicaoPilotoDias), cor: '#9CA3AF' },
        { fase: 'Piloto', dias: pilotoDias, pct: calcPct(pilotoDias), cor: '#6B7280' },
        ...(escalaDias > 0 ? [{ fase: 'Escala', dias: escalaDias, pct: calcPct(escalaDias), cor: '#4B5563' }] : []),
      ]
    : [
        { fase: 'Exploração', dias: exploracaoDias, pct: exploracaoDias > 0 ? calcPct(exploracaoDias) : 0, cor: '#6366F1' },
        { fase: 'Experimentação', dias: experimentacaoDias, pct: 100, cor: '#F59E0B', destaque: true },
      ]

  // Bottleneck: fase com mais dias
  const sorted = [...fases].sort((a, b) => b.dias - a.dias)
  const bottleneck = sorted[0]
    ? { fase: sorted[0].fase, dias: sorted[0].dias, pct: sorted[0].pct }
    : { fase: 'N/A', dias: 0, pct: 0 }

  // Decomposição
  const tempoExploracaoDias = exploracaoDias
  const tempoGeracaoValorDias = experimentacaoDias + pilotoDias
  const tempoEsperaTransicaoDias = transicaoPilotoDias
  const tempoImplantacaoEscalaDias = escalaDias

  // Insights
  const insights: string[] = []
  if (bottleneck.fase === 'Exploração' && bottleneck.dias > 0) {
    insights.push(`A exploração (Backlog + Refinamento) consome ${bottleneck.pct}% do lead time total (${bottleneck.dias}d). Avalie se há excesso de experimentos parados nas fases iniciais.`)
  }
  if (bottleneck.fase === 'Experimentação' && bottleneck.dias > 0) {
    insights.push(`A experimentação é o maior gargalo (${bottleneck.dias}d, ${bottleneck.pct}% do total). O cycle time varia por complexidade: P=${cycleTimeExperimentacao.find(c => c.label.includes('P'))?.mediaDias ?? '?'}d, M=${cycleTimeExperimentacao.find(c => c.label.includes('M'))?.mediaDias ?? '?'}d, G=${cycleTimeExperimentacao.find(c => c.label.includes('G'))?.mediaDias ?? '?'}d.`)
  }
  if (bottleneck.fase === 'Transição para Piloto' && bottleneck.dias > 0) {
    insights.push(`A transição para piloto leva ${bottleneck.dias}d em média (${bottleneck.pct}% do total). Pode indicar dificuldade em encontrar áreas dispostas a testar.`)
  }
  if (bottleneck.fase === 'Piloto' && bottleneck.dias > 0) {
    insights.push(`O piloto consome ${bottleneck.dias}d (${bottleneck.pct}% do total). Avalie se os critérios de saída do piloto estão bem definidos.`)
  }
  if (tempoGeracaoValorDias > 0 && totalDias > 0) {
    const pctValor = Math.round((tempoGeracaoValorDias / totalDias) * 100)
    insights.push(`Apenas ${pctValor}% do lead time é dedicado à geração de valor (Experimentação + Piloto). ${100 - pctValor}% é consumido em exploração, espera e transições.`)
  }

  // ── Blocked Time: média de dias bloqueados dos experimentos concluídos ──
  const CONCLUIDO_IDS = new Set(['10003', '10019'])
  const epicsConcluidos = epicsRaw.filter(e => CONCLUIDO_IDS.has(e.fields.status.id))
  const blockedTotals: number[] = []
  const lifecycleTotals: number[] = []

  for (const epic of epicsConcluidos) {
    const changelog = epicChangelogs[epic.key]
    const criadoEm = epic.fields.created ? new Date(epic.fields.created).getTime() : null
    if (!criadoEm) continue

    // Tempo total do ciclo de vida (criação → agora, ou criação → conclusão)
    let fimCiclo = Date.now()
    if (changelog && changelog.length > 0) {
      const sorted = [...changelog].sort((a, b) => new Date(a.created).getTime() - new Date(b.created).getTime())
      for (const entry of sorted) {
        for (const item of entry.items) {
          if (item.field === 'status' && item.toString && CONCLUIDO_IDS.has(item.toString)) {
            fimCiclo = new Date(entry.created).getTime()
            break
          }
        }
      }
    }
    const totalDias = Math.round((fimCiclo - criadoEm) / (1000 * 60 * 60 * 24))
    if (totalDias <= 0) continue
    lifecycleTotals.push(totalDias)

    // Tempo bloqueado: soma dos períodos em que motivoBloqueio estava preenchido
    if (!changelog || changelog.length === 0) continue
    const sortedLog = [...changelog].sort((a, b) => new Date(a.created).getTime() - new Date(b.created).getTime())
    let blockedDias = 0
    let bloqueioInicio: number | null = null

    for (const entry of sortedLog) {
      for (const item of entry.items) {
        if (item.field !== 'Motivo de Bloqueio' && item.field !== 'customfield_13406') continue
        const foiPreenchido = item.toString && item.toString.trim() !== ''
        const foiLimpado = !item.toString || item.toString.trim() === ''

        if (foiPreenchido && bloqueioInicio === null) {
          bloqueioInicio = new Date(entry.created).getTime()
        } else if (foiLimpado && bloqueioInicio !== null) {
          blockedDias += Math.round((new Date(entry.created).getTime() - bloqueioInicio) / (1000 * 60 * 60 * 24))
          bloqueioInicio = null
        }
      }
    }
    // Se ainda está bloqueado no final, conta até o fim do ciclo
    if (bloqueioInicio !== null) {
      blockedDias += Math.round((fimCiclo - bloqueioInicio) / (1000 * 60 * 60 * 24))
    }
    if (blockedDias > 0) {
      blockedTotals.push(blockedDias)
    }
  }

  const blockedTimeDias = blockedTotals.length > 0
    ? Math.round(blockedTotals.reduce((s, v) => s + v, 0) / blockedTotals.length)
    : 0
  const mediaTotalDias = lifecycleTotals.length > 0
    ? Math.round(lifecycleTotals.reduce((s, v) => s + v, 0) / lifecycleTotals.length)
    : 0
  const blockedTimePct = mediaTotalDias > 0
    ? Math.round((blockedTimeDias / mediaTotalDias) * 100)
    : 0

  if (blockedTimeDias > 0) {
    insights.push(`Tempo bloqueado médio: ${blockedTimeDias}d (${blockedTimePct}% do ciclo de vida dos experimentos concluídos).`)
  }

  return {
    totalDias,
    fases,
    bottleneck,
    tempoExploracaoDias,
    tempoGeracaoValorDias,
    tempoEsperaTransicaoDias,
    tempoImplantacaoEscalaDias,
    blockedTimeDias,
    blockedTimePct,
    insights,
  }
}

/** Experimentação = Em andamento + Em validação, pelo nome normalizado ("Em validação" = "EM VALIDAÇÃO" = "In Progress"). */
const EXPERIMENTACAO_STATUS = new Set(['EM ANDAMENTO', 'IN PROGRESS', 'EM VALIDACAO'])
const emExperimentacao = (nome: string | null | undefined) => EXPERIMENTACAO_STATUS.has(normalizarStatus(nome))

/**
 * Calcula o cycle time médio de experimentação (board 2735).
 * Para cada Epic, analisa o changelog e encontra períodos em que o status era
 * "Em andamento" (id=3) ou "EM VALIDAÇÃO" (id=10204).
 * Calcula a diferença entre a data de entrada e saída desse status.
 */
function calculateCycleTimeExperimentacao(
  epicChangelogs: Record<string, ChangelogEntry[]>,
  epicsRaw: JiraIssue[]
): number {
  const CONCLUIDO_IDS = new Set(['10003', '10019'])
  const todosCycleTimes: number[] = []

  // Apenas Epics CONCLUÍDOS
  const epicsConcluidos = epicsRaw.filter(e => CONCLUIDO_IDS.has(e.fields.status.id))

  for (const epic of epicsConcluidos) {
    const changelog = epicChangelogs[epic.key]
    if (!changelog || changelog.length === 0) continue

    const sorted = [...changelog].sort(
      (a, b) => new Date(a.created).getTime() - new Date(b.created).getTime()
    )

    // Coletar períodos em experimentação como intervalos { inicio, fim }
    const periodos: { inicio: number; fim: number }[] = []
    let entrouEm: number | null = null

    for (const entry of sorted) {
      for (const item of entry.items) {
        if (item.field !== 'status') continue

        const entrou = emExperimentacao(item.toString)
        const saiu = emExperimentacao(item.fromString)

        if (entrou && !saiu) {
          entrouEm = new Date(entry.created).getTime()
        } else if (saiu && !entrou) {
          if (entrouEm !== null) {
            periodos.push({ inicio: entrouEm, fim: new Date(entry.created).getTime() })
            entrouEm = null
          }
        }
      }
    }

    // NÃO considerar período aberto — só Epics concluídos

    if (periodos.length === 0) continue

    // Subtrair dias bloqueados que caem dentro dos períodos de experimentação
    const bloqueios = getPeriodosBloqueio(epic.key, epicChangelogs)
    const epicCycleTime = subtrairBloqueios(periodos, bloqueios)

    if (epicCycleTime > 0) {
      todosCycleTimes.push(epicCycleTime)
    }
  }

  if (todosCycleTimes.length === 0) return 0
  return Math.round(todosCycleTimes.reduce((s, d) => s + d, 0) / todosCycleTimes.length)
}

/**
 * Versão detalhada do cycle time de experimentação.
 * Retorna um CycleTimeEstagio[] com média, mediana e quantidade de Epics
 * que passaram pelo status "Em andamento" / "EM VALIDAÇÃO" (board 2735).
 * Considera APENAS Epics CONCLUÍDOS (status 10003).
 * Quebra por porte (complexidade): P (Baixa), M (Média), G (Alta).
 */
function calculateCycleTimeExperimentacaoDetalhado(
  epicChangelogs: Record<string, ChangelogEntry[]>,
  epicsRaw: JiraIssue[]
): { ciclos: CycleTimeEstagio[]; geral: CycleTimeEstagio; mantidos: { key: string; dias: number; fim: number }[]; detalhe: ExperimentacaoDetalhe[]; diagnostico: CycleTimeDiagnostico } {
  const CONCLUIDO_IDS = new Set(['10003', '10019'])

  // Mapeia complexidade → label de porte
  // O Jira retorna diretamente "P", "M", "G" (valores abreviados)
  const PORTE_MAP: Record<string, string> = {
    'Baixa':  'P',
    'Média':  'M',
    'Alta':   'G',
    'P':      'P',
    'M':      'M',
    'G':      'G',
  }

  // Um registro por experimento concluído: tempo em experimentação sem bloqueio, tempo bloqueado e quando terminou.
  const registros: { key: string; nome: string; porte: string; dias: number; bloqueado: number; fim: number; andamento: number; validacao: number }[] = []

  // Lista de Epics sem porte (para diagnóstico)
  const semPorteList: { key: string; nome: string; cycleTimeDias: number }[] = []

  // Contadores de diagnóstico
  let semChangelog = 0
  let semPeriodo = 0
  let naoConcluidos = 0

  // Filtrar apenas Epics CONCLUÍDOS
  const epicsConcluidos = epicsRaw.filter(e => CONCLUIDO_IDS.has(e.fields.status.id))

  for (const epic of epicsConcluidos) {
    const changelog = epicChangelogs[epic.key]
    if (!changelog || changelog.length === 0) {
      semChangelog++
      continue
    }

    const sorted = [...changelog].sort(
      (a, b) => new Date(a.created).getTime() - new Date(b.created).getTime()
    )

    // Períodos em Em andamento e em Em validação, separados (o Epic está concluído: todos fechados).
    const periodosAndamento: { inicio: number; fim: number }[] = []
    const periodosValidacao: { inicio: number; fim: number }[] = []
    let coluna: 'andamento' | 'validacao' | null = null
    let entrouEm: number | null = null

    for (const entry of sorted) {
      for (const item of entry.items) {
        if (item.field !== 'status') continue
        const quando = new Date(entry.created).getTime()
        if (coluna && entrouEm !== null) (coluna === 'andamento' ? periodosAndamento : periodosValidacao).push({ inicio: entrouEm, fim: quando })
        const para = normalizarStatus(item.toString)
        coluna = emExperimentacao(item.toString) ? (para === 'EM VALIDACAO' ? 'validacao' : 'andamento') : null
        entrouEm = coluna ? quando : null
      }
    }
    const periodos = [...periodosAndamento, ...periodosValidacao]

    // NÃO considerar período aberto — só Epics concluídos, todos os períodos são fechados

    if (periodos.length === 0) {
      semPeriodo++
      continue
    }

    // Subtrair dias bloqueados
    const bloqueios = getPeriodosBloqueio(epic.key, epicChangelogs)
    const epicCycleTime = subtrairBloqueios(periodos, bloqueios)
    // Tempo total bloqueado (soma dos períodos de bloqueio que intersectam com os períodos em experimentação)
    const epicBlockedTime = calcularTempoBloqueado(periodos, bloqueios)

    if (epicCycleTime > 0) {
      // Determinar o porte pela complexidade do Epic
      // customfield_30358 (was 11664) pode vir como string "Baixa" ou objeto {value: "Baixa"}
      const raw = epic.fields.customfield_30358
      const complexidadeRaw: string = (typeof raw === 'object' && raw !== null && 'value' in raw)
        ? (raw as { value: string }).value
        : (typeof raw === 'string' ? raw : 'Sem porte')
      const porte = PORTE_MAP[complexidadeRaw] ?? 'Sem porte'

      if (porte === 'Sem porte') {
        semPorteList.push({
          key: epic.key,
          nome: epic.fields.summary,
          cycleTimeDias: epicCycleTime,
        })
      }

      registros.push({
        key: epic.key, nome: epic.fields.summary, porte, dias: epicCycleTime, bloqueado: epicBlockedTime, fim: Math.max(...periodos.map(p => p.fim)),
        andamento: Math.round(periodosAndamento.reduce((t, p) => t + (p.fim - p.inicio), 0) / 864e5),
        validacao: Math.round(periodosValidacao.reduce((t, p) => t + (p.fim - p.inicio), 0) / 864e5),
      })
    }
  }

  // Outliers (regra de Tukey, lib/metricas/regras.ts) sobre todos os concluídos: sai quem está muito fora da curva
  // (ex.: 200, 300, 400 dias). Uma regra só para a régua e para cada complexidade, para os números baterem entre si.
  const foraDaCurva = new Set(semOutliers(registros, r => r.dias).removidos.map(r => r.key))
  const mantidosPorPorte: Record<string, typeof registros> = {}
  const removidosPorPorte: Record<string, number> = {}
  for (const porte of new Set(registros.map(r => r.porte))) {
    const doPorte = registros.filter(r => r.porte === porte)
    mantidosPorPorte[porte] = doPorte.filter(r => !foraDaCurva.has(r.key))
    removidosPorPorte[porte] = doPorte.length - mantidosPorPorte[porte].length
  }
  const porteCycleTimes: Record<string, number[]> = Object.fromEntries(Object.entries(mantidosPorPorte).map(([k, l]) => [k, l.map(r => r.dias)]))
  const porteBlockedTimes: Record<string, number[]> = Object.fromEntries(Object.entries(mantidosPorPorte).map(([k, l]) => [k, l.map(r => r.bloqueado)]))

  // Ordem de exibição: P, M, G, depois "Sem porte"
  const ORDEM = ['P', 'M', 'G', 'Sem porte']
  const resultado: CycleTimeEstagio[] = []

  for (const porte of ORDEM) {
    const dias = porteCycleTimes[porte]
    if (!dias || dias.length === 0) continue

    const sorted = [...dias].sort((a, b) => a - b)
    const media = Math.round(sorted.reduce((s, d) => s + d, 0) / sorted.length)
    const mediana = sorted.length % 2 === 0
      ? Math.round((sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2)
      : sorted[Math.floor(sorted.length / 2)]

    // Blocked time médio para este porte
    const bloqueiosPorte = porteBlockedTimes[porte] ?? []
    const blockedTimeMedio = bloqueiosPorte.length > 0
      ? Math.round(bloqueiosPorte.reduce((s, d) => s + d, 0) / bloqueiosPorte.length)
      : 0

    resultado.push({
      estagio: `EM EXPERIMENTAÇÃO (${porte})`,
      label: `Porte ${porte}`,
      mediaDias: media,
      medianaDias: mediana,
      qtdIniciativas: sorted.length,
      blockedTimeDias: blockedTimeMedio,
      outliersRemovidos: removidosPorPorte[porte] ?? 0,
    })
  }

  const analisados = Object.values(porteCycleTimes).reduce((s, arr) => s + arr.length, 0)

  // Agregado geral (todos os Epics, sem quebra por porte) — visão antiga
  const todosDias = Object.values(porteCycleTimes).flat()
  const todosBloqueios = Object.values(porteBlockedTimes).flat()
  const sortedGeral = [...todosDias].sort((a, b) => a - b)
  const geral: CycleTimeEstagio = {
    estagio: 'EM EXPERIMENTAÇÃO',
    label: 'Geral',
    mediaDias: todosDias.length > 0 ? Math.round(sortedGeral.reduce((s, d) => s + d, 0) / sortedGeral.length) : 0,
    medianaDias: todosDias.length > 0
      ? (sortedGeral.length % 2 === 0
        ? Math.round((sortedGeral[sortedGeral.length / 2 - 1] + sortedGeral[sortedGeral.length / 2]) / 2)
        : sortedGeral[Math.floor(sortedGeral.length / 2)])
      : 0,
    qtdIniciativas: todosDias.length,
    blockedTimeDias: todosBloqueios.length > 0
      ? Math.round(todosBloqueios.reduce((s, d) => s + d, 0) / todosBloqueios.length)
      : 0,
    outliersRemovidos: Object.values(removidosPorPorte).reduce((s, n) => s + n, 0),
  }

  return {
    ciclos: resultado,
    geral,
    mantidos: Object.values(mantidosPorPorte).flat(),
    detalhe: registros
      .map(r => ({ key: r.key, nome: r.nome, porte: r.porte, andamento: r.andamento, validacao: r.validacao, bloqueado: r.bloqueado, dias: r.dias, fim: new Date(r.fim).toISOString(), outlier: foraDaCurva.has(r.key) }))
      .sort((a, b) => b.dias - a.dias),
    diagnostico: {
      totalEpics: epicsRaw.length,
      analisados,
      semChangelog,
      semPeriodo,
      naoConcluidos,
      semPorte: semPorteList,
    },
  }
}

/**
 * Períodos em que UM Epic ficou bloqueado, pelo histórico. Conta qualquer sinal de bloqueio que o app reconhece
 * (lib/bloqueio.ts): flag de impedimento, Motivo de Bloqueio, Tipo de Impedimento (pelo id ou pelo nome do campo) e
 * status de bloqueio ("Bloqueado", "Impedido"…). O Epic está bloqueado enquanto ao menos um sinal estiver ativo.
 * Retorna intervalos { inicio, fim } em timestamps (ms); o bloqueio ainda aberto conta até agora.
 */
export function getPeriodosBloqueio(
  epicKey: string,
  epicChangelogs: Record<string, ChangelogEntry[]>
): { inicio: number; fim: number }[] {
  const changelog = epicChangelogs[epicKey]
  if (!changelog || changelog.length === 0) return []

  const sorted = [...changelog].sort((a, b) => new Date(a.created).getTime() - new Date(b.created).getTime())
  const ativos = new Map<string, boolean>()
  const periodos: { inicio: number; fim: number }[] = []
  let desde: number | null = null

  for (const entry of sorted) {
    const data = new Date(entry.created).getTime()
    for (const item of entry.items) {
      if (item.field === 'status') {
        ativos.set('status', STATUS_DE_BLOQUEIO.test(normalizarStatus(item.toString)))
      } else if (IDS_CAMPOS_BLOQUEIO.has(item.fieldId) || ehCampoDeBloqueio(item.field ?? '')) {
        ativos.set(item.fieldId || item.field, valorDeBloqueioAtivo(item.toString))
      } else continue
    }
    const bloqueado = [...ativos.values()].some(Boolean)
    if (bloqueado && desde === null) desde = data
    else if (!bloqueado && desde !== null) { periodos.push({ inicio: desde, fim: data }); desde = null }
  }
  if (desde !== null) periodos.push({ inicio: desde, fim: Date.now() })
  return periodos
}

const IDS_CAMPOS_BLOQUEIO = new Set(CAMPOS_BLOQUEIO_PADRAO.map(c => c.id))
const STATUS_DE_BLOQUEIO = /BLOQUE|IMPED|BLOCKED|ON HOLD|PARALISAD|SUSPENS/
const SEM_BLOQUEIO = new Set(['', 'NAO', 'NO', 'FALSE', 'NENHUM', 'NENHUMA', 'NONE', 'NULL', 'N/A', 'NA', '-', '—', '0', 'SEM BLOQUEIO', 'SEM IMPEDIMENTO'])
const valorDeBloqueioAtivo = (v: string | null | undefined) => !SEM_BLOQUEIO.has(normalizarStatus(v))

/**
 * Dado um array de períodos (ex.: períodos em experimentação) e um array de
 * períodos de bloqueio, retorna o total de dias dos períodos subtraindo
 * a sobreposição com os bloqueios.
 */
export function subtrairBloqueios(
  periodos: { inicio: number; fim: number }[],
  bloqueios: { inicio: number; fim: number }[]
): number {
  const MS_POR_DIA = 1000 * 60 * 60 * 24
  let totalDias = 0

  for (const p of periodos) {
    let inicio = p.inicio
    const fim = p.fim

    // Para cada bloqueio que intersecta este período, "pular" o trecho bloqueado
    // Ordenar bloqueios por inicio para processar em ordem
    const relevantes = bloqueios
      .filter(b => b.inicio < fim && b.fim > inicio)
      .sort((a, b) => a.inicio - b.inicio)

    for (const b of relevantes) {
      // Parte não-bloqueada antes deste bloqueio
      if (inicio < b.inicio) {
        totalDias += (b.inicio - inicio) / MS_POR_DIA
      }
      // Avançar inicio para depois do bloqueio
      if (b.fim > inicio) {
        inicio = b.fim
      }
    }

    // Parte restante depois do último bloqueio
    if (inicio < fim) {
      totalDias += (fim - inicio) / MS_POR_DIA
    }
  }

  return Math.round(totalDias)
}

/**
 * Dado um array de períodos (ex.: períodos em experimentação) e um array de
 * períodos de bloqueio, retorna o total de dias BLOQUEADOS (soma da interseção).
 * Diferente de subtrairBloqueios, esta função retorna o tempo perdido com bloqueios.
 */
export function calcularTempoBloqueado(
  periodos: { inicio: number; fim: number }[],
  bloqueios: { inicio: number; fim: number }[]
): number {
  const MS_POR_DIA = 1000 * 60 * 60 * 24
  let totalDias = 0

  for (const p of periodos) {
    for (const b of bloqueios) {
      // Interseção entre o período e o bloqueio
      const overlapInicio = Math.max(p.inicio, b.inicio)
      const overlapFim = Math.min(p.fim, b.fim)
      if (overlapInicio < overlapFim) {
        totalDias += (overlapFim - overlapInicio) / MS_POR_DIA
      }
    }
  }

  return Math.round(totalDias)
}

/**
 * Calcula o blocked time médio dos Epics ATIVOS (não cancelados, não concluídos).
 * Analisa o changelog do campo customfield_13406 (Motivo de Bloqueio):
 * - [None/null] -> [qualquer valor] = bloqueio ATIVADO
 * - [qualquer valor] -> [None/vazio] = bloqueio REMOVIDO
 * - [motivo1] -> [motivo2] = troca de motivo (mantém bloqueado)
 *
 * Soma todos os períodos em que o Epic ficou bloqueado.
 * Se está bloqueado agora, conta do último bloqueio até hoje.
 * Retorna a MÉDIA de dias bloqueados entre os Epics ativos.
 */
function calculateBlockedTime(
  epicChangelogs: Record<string, ChangelogEntry[]>,
  epicsRaw: JiraIssue[]
): number {
  const STATUS_FINAIS = new Set(['10015', '10019', '13562'])
  const diasPorEpic: number[] = []

  for (const epic of epicsRaw) {
    if (STATUS_FINAIS.has(epic.fields.status.id) || nomeDeCancelado(epic.fields.status.name)) continue

    const periodos = getPeriodosBloqueio(epic.key, epicChangelogs)
    if (periodos.length === 0) continue

    const total = subtrairBloqueios(periodos, []) // sem subtração, só soma
    if (total > 0) diasPorEpic.push(total)
  }

  if (diasPorEpic.length === 0) return 0
  return Math.round(diasPorEpic.reduce((s, d) => s + d, 0) / diasPorEpic.length)
}

/**
 * Calcula o blocked time médio apenas dos Epics que estão EM EXPERIMENTAÇÃO
 * (status "Em andamento" id=3 ou "EM VALIDAÇÃO" id=10204).
 * Retorna a média de dias bloqueados desses Epics.
 */
function calculateBlockedTimeExperimentacao(
  epicChangelogs: Record<string, ChangelogEntry[]>,
  epicsRaw: JiraIssue[]
): number {
  const EXPERIMENTACAO_STATUS_IDS = new Set(['3', '10204'])
  const diasPorEpic: number[] = []

  for (const epic of epicsRaw) {
    // Só considera Epics que estão atualmente em experimentação
    if (!EXPERIMENTACAO_STATUS_IDS.has(epic.fields.status.id)) continue

    const periodos = getPeriodosBloqueio(epic.key, epicChangelogs)
    if (periodos.length === 0) continue

    const total = subtrairBloqueios(periodos, [])
    if (total > 0) diasPorEpic.push(total)
  }

  if (diasPorEpic.length === 0) return 0
  return Math.round(diasPorEpic.reduce((s, d) => s + d, 0) / diasPorEpic.length)
}

/**
 * Calcula o cycle time por etapa do board de ideação (2734).
 * Para cada Iniciativa, analisa o changelog e mede quanto tempo ficou em cada status.
 * Retorna um array ordenado pela ordem do pipeline.
 */
function calculateCycleTimeIdeacao(
  iniciativasRaw: JiraIssue[],
  iniciativaChangelogs: Record<string, ChangelogEntry[]>
): CycleTimeEstagio[] {
  const MS_POR_DIA = 1000 * 60 * 60 * 24

  // Mapeia nome do status (do changelog) → nome do estágio no pipeline
  const STATUS_NOME_PIPELINE: Record<string, string> = {
    'Backlog': 'BACKLOG',
    'BACKLOG': 'BACKLOG',
    'Em refinamento': 'EM REFINAMENTO',
    'EM REFINAMENTO': 'EM REFINAMENTO',
    'Pronto para Execução': 'PRONTO PARA EXECUÇÃO',
    'PRONTO PARA EXECUÇÃO': 'PRONTO PARA EXECUÇÃO',
    'Aguardando Piloto': 'AGUARDANDO PILOTO',
    'AGUARDANDO PILOTO': 'AGUARDANDO PILOTO',
    'Em experimentação': 'EM EXPERIMENTAÇÃO',
    'EM EXPERIMENTAÇÃO': 'EM EXPERIMENTAÇÃO',
    'Em piloto': 'EM PILOTO',
    'EM PILOTO': 'EM PILOTO',
    'Finalizado': 'FINALIZADO',
    'FINALIZADO': 'FINALIZADO',
    'Cancelado': 'CANCELADO',
    'CANCELADO': 'CANCELADO',
    'Done': 'FINALIZADO',  // "Done" aparece em algumas transições como nome de status
  }

  // Status ID 10504 = EM ESCALA (coluna "EM ESCALA" no board 2734, reusa nome "Finalizado")
  const EM_ESCALA_STATUS_ID = '10504'
  const FINALIZADO_STATUS_ID = '10019'

  /**
   * Resolve o estágio do pipeline a partir do nome do status e do contexto da iniciativa.
   * O status "Finalizado" é ambíguo: pode ser EM ESCALA (id=10504) ou FINALIZADO (id=10003).
   * Usamos o status atual da iniciativa para desambiguar.
   */
  // Nomes comparados sem caixa nem acento: o Jira mistura "Aguardando piloto", "Aguardando Piloto" e "AGUARDANDO PILOTO".
  const PIPELINE_NORMALIZADO: Record<string, string> = Object.fromEntries(
    Object.entries(STATUS_NOME_PIPELINE).map(([nome, estagio]) => [normalizarStatus(nome), estagio]))
  function resolveEstagio(nomeStatus: string, iniciativaStatusId: string): string | undefined {
    const n = normalizarStatus(nomeStatus)
    if (n === 'FINALIZADO' || n === 'DONE') {
      if (iniciativaStatusId === EM_ESCALA_STATUS_ID) return 'EM ESCALA'
      return 'FINALIZADO'
    }
    if (n === 'EM ESCALA') return 'EM ESCALA'
    return PIPELINE_NORMALIZADO[n]
  }

  // Ordem de exibição (pipeline order)
  const ESTAGIOS_ORDEM = [
    'BACKLOG', 'EM REFINAMENTO', 'PRONTO PARA EXECUÇÃO',
    'EM EXPERIMENTAÇÃO', 'AGUARDANDO PILOTO', 'EM PILOTO',
    'EM ESCALA', 'FINALIZADO',
  ]

  // Labels curtos
  const LABELS: Record<string, string> = {
    'BACKLOG': 'Backlog',
    'EM REFINAMENTO': 'Refinamento',
    'PRONTO PARA EXECUÇÃO': 'Pronto p/ Execução',
    'EM EXPERIMENTAÇÃO': 'Experimentação',
    'AGUARDANDO PILOTO': 'Ag. Piloto',
    'EM PILOTO': 'Piloto',
    'EM ESCALA': 'Escala',
    'FINALIZADO': 'Concluído',
  }

  // Acumulador: para cada estágio, array de dias que as iniciativas ficaram nele
  const estagioDias: Record<string, number[]> = {}
  for (const estagio of ESTAGIOS_ORDEM) {
    estagioDias[estagio] = []
  }

  for (const ini of iniciativasRaw) {
    const changelog = iniciativaChangelogs[ini.key]
    if (!changelog || changelog.length === 0) continue

    // Ordenar changelog por data (mais antigo primeiro)
    const sorted = [...changelog].sort(
      (a, b) => new Date(a.created).getTime() - new Date(b.created).getTime()
    )

    // Rastreia: para cada nome de status, quando a iniciativa entrou nele. O tempo de cada estágio é somado por
    // iniciativa (quem saiu e voltou conta uma vez, com o tempo total na coluna).
    const entradas: Record<string, number> = {} // nomeStatus → timestamp de entrada
    const iniciativaStatusId = ini.fields.status.id
    const diasNaIniciativa: Record<string, number> = {}
    const somar = (estagio: string | undefined, dias: number) => {
      if (estagio && estagioDias[estagio] && dias > 0) diasNaIniciativa[estagio] = (diasNaIniciativa[estagio] ?? 0) + dias
    }

    for (const entry of sorted) {
      for (const item of entry.items) {
        if (item.field !== 'status') continue

        const fromNome = item.fromString ?? ''
        const toNome = item.toString ?? ''
        const ts = new Date(entry.created).getTime()

        // Saiu de um status
        if (fromNome && entradas[fromNome] !== undefined) {
          somar(resolveEstagio(fromNome, iniciativaStatusId), Math.round((ts - entradas[fromNome]) / MS_POR_DIA))
          delete entradas[fromNome]
        }

        // Entrou em um status
        if (toNome) {
          entradas[toNome] = ts
        }
      }
    }

    // Para status onde a iniciativa ainda está (não saiu), conta até hoje
    const agora = Date.now()
    for (const [nomeStatus, entradaTs] of Object.entries(entradas)) {
      if (normalizarStatus(nomeStatus) === normalizarStatus(ini.fields.status.name)) {
        somar(resolveEstagio(nomeStatus, iniciativaStatusId), Math.round((agora - entradaTs) / MS_POR_DIA))
      }
    }
    for (const [estagio, dias] of Object.entries(diasNaIniciativa)) estagioDias[estagio].push(dias)
  }

  // Monta resultado
  return ESTAGIOS_ORDEM
    .filter(estagio => estagioDias[estagio].length > 0)
    .map(estagio => {
      const dias = estagioDias[estagio].sort((a, b) => a - b)
      const media = Math.round(dias.reduce((s, d) => s + d, 0) / dias.length)
      const mediana = dias.length % 2 === 0
        ? Math.round((dias[dias.length / 2 - 1] + dias[dias.length / 2]) / 2)
        : dias[Math.floor(dias.length / 2)]
      return {
        estagio,
        label: LABELS[estagio] ?? estagio,
        mediaDias: media,
        medianaDias: mediana,
        qtdIniciativas: dias.length,
      }
    })
}

export const META_LABELS: Record<string, string> = {
  'EBITDA':  'Eficiencia Operacional',
  'Receita': 'Receita',
  'NPS':     'Experiencia do Cliente',
}

export function formatBRL(value: number): string {
  if (value >= 1_000_000_000) return `R$ ${(value / 1_000_000_000).toFixed(1)}B`
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(0)}M`
  if (value >= 1_000) return `R$ ${(value / 1_000).toFixed(0)}K`
  return `R$ ${value.toFixed(0)}`
}

// ── Monitoramento Estratégico ──

const MESES_ABREV = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

/**
 * Retorna true se a data está dentro do período especificado.
 */
function dataEstaNoPeriodo(dataStr: string | null | undefined, periodo: PeriodoFiltro): boolean {
  if (!dataStr) return false
  const d = new Date(dataStr)
  if (isNaN(d.getTime())) return false

  const hoje = new Date()

  if (periodo.tipo === 'tudo') return true

  if (periodo.tipo === 'ultimos12') {
    const corte = new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1)
    return d >= corte
  }

  if (periodo.tipo === 'semestre') {
    const mesInicio = periodo.semestre === 1 ? 0 : 6
    const mesFim = periodo.semestre === 1 ? 5 : 11
    const inicio = new Date(periodo.ano, mesInicio, 1)
    const fim = new Date(periodo.ano, mesFim + 1, 0, 23, 59, 59)
    return d >= inicio && d <= fim
  }

  if (periodo.tipo === 'ano') return d.getFullYear() === periodo.ano

  return true
}

/**
 * Retorna os meses que compõem o período (para gráficos).
 */
function getMesesDoPeriodo(periodo: PeriodoFiltro): { mes: string; ano: number; mesIdx: number }[] {
  const hoje = new Date()
  const resultado: { mes: string; ano: number; mesIdx: number }[] = []

  if (periodo.tipo === 'tudo') {
    // De fev/2025 até o mês atual (antes disso não havia experimentos)
    const inicioAno = 2025
    const inicioMes = 1 // fevereiro (0-indexed)
    for (let ano = inicioAno; ano <= hoje.getFullYear(); ano++) {
      const minMes = ano === inicioAno ? inicioMes : 0
      const maxMes = ano === hoje.getFullYear() ? hoje.getMonth() : 11
      for (let m = minMes; m <= maxMes; m++) {
        resultado.push({ mes: MESES_ABREV[m], ano, mesIdx: m })
      }
    }
    return resultado
  }

  if (periodo.tipo === 'ultimos12') {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
      resultado.push({
        mes: MESES_ABREV[d.getMonth()],
        ano: d.getFullYear(),
        mesIdx: d.getMonth(),
      })
    }
    return resultado
  }

  if (periodo.tipo === 'semestre') {
    const inicio = periodo.semestre === 1 ? 0 : 6
    const fim = periodo.semestre === 1 ? 5 : 11
    for (let m = inicio; m <= fim; m++) {
      resultado.push({ mes: MESES_ABREV[m], ano: periodo.ano, mesIdx: m })
    }
    return resultado
  }

  // Ano cheio ("Todo 2025", "Todo 2026"): os doze meses do ano.
  if (periodo.tipo === 'ano') {
    for (let m = 0; m <= 11; m++) resultado.push({ mes: MESES_ABREV[m], ano: periodo.ano, mesIdx: m })
    return resultado
  }

  return resultado
}

/**
 * Constrói os dados para o dashboard de Monitoramento Estratégico a partir
 * dos mesmos dados reais usados pelo DashboardData.
 * @param periodo Filtro de período (ultimos12, semestre, tudo)
 */
/**
 * Constrói os dados para o dashboard de Monitoramento Estratégico a partir
 * dos mesmos dados reais usados pelo DashboardData.
 * @param periodo Filtro de período (ultimos12, semestre, tudo)
 * @param todosEpics Todos os Epics, sem o filtro de período por data de criação. O burnup precisa deles: um
 *   experimento criado antes do período e concluído dentro dele conta, e o acumulado parte do que já estava concluído.
 */
export function buildMonitoramentoData(data: DashboardData, periodo: PeriodoFiltro = { tipo: 'ultimos12' }, todosEpics: EpicDetail[] = data.allEpics): MonitoramentoData {
  const allEpics = data.allEpics

  // Filtrar epics pelo período (usando concluidoEm se disponível, senão criadoEm)
  const epicsNoPeriodo = periodo.tipo === 'tudo'
    ? allEpics
    : allEpics.filter(e => dataEstaNoPeriodo(e.dataNoPeriodo ?? e.concluidoEm ?? e.criadoEm, periodo))

  // ── Concluídos: a mesma regra do Semanal (lib/concluido.ts), pela data de conclusão (sem histórico, a de criação) ──
  const meses = getMesesDoPeriodo(periodo)
  const concluidos = todosEpics.filter(ehExperimentoConcluido)
  const dataConclusao = (e: EpicDetail) => e.dataNoPeriodo ?? e.concluidoEm ?? e.criadoEm
  const noMes = (e: EpicDetail, ano: number, mesIdx: number) => {
    const d = dataConclusao(e)
    if (!d) return false
    const dt = new Date(d)
    return dt.getFullYear() === ano && dt.getMonth() === mesIdx
  }
  const inicio = meses.length ? new Date(meses[0].ano, meses[0].mesIdx, 1).getTime() : 0
  // Já concluídos antes do primeiro mês do gráfico (ou sem data nenhuma): o ponto de partida do acumulado.
  const anteriores = concluidos.filter(e => { const d = dataConclusao(e); return !d || new Date(d).getTime() < inicio })
  const doPeriodo = concluidos.filter(e => meses.some(m => noMes(e, m.ano, m.mesIdx)))

  // ── KPIs ──
  const experimentosConcluidos = doPeriodo.length

  const totalPipeline = Object.values(data.pipeline).reduce((s, v) => s + v, 0)
  const taxaConversao = totalPipeline > 0 ? Math.round((experimentosConcluidos / totalPipeline) * 100) : 0

  const pipelineAtivo = data.totalEpicsAtivos

  const custoTotal = epicsNoPeriodo.reduce((s, e) => s + (e.custoEstimado ?? 0), 0)
  const beneficioNoPeriodo = epicsNoPeriodo.reduce((s, e) => s + (epicCancelado(e) ? 0 : e.beneficioQuantitativo ?? 0), 0)
  const roi = custoTotal > 0 ? beneficioNoPeriodo / custoTotal : null

  // ── Burnup: acumulado mês a mês dos concluídos. O último ponto é o total de concluídos até o fim do período, o
  // mesmo número do Semanal quando o período termina hoje. ──
  const realizado: { mes: string; ano: number; valor: number; epics: EpicDetail[] }[] = []
  const beneficioAcumulado: { mes: string; ano: number; valor: number }[] = []
  let acumulado = anteriores.length
  let acumuladoBeneficio = anteriores.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0)
  const todosEpicsConcluidos: EpicDetail[] = [...anteriores]
  for (const { mes, ano, mesIdx } of meses) {
    const epicsNoMes = concluidos.filter(e => noMes(e, ano, mesIdx))
    todosEpicsConcluidos.push(...epicsNoMes)
    acumulado += epicsNoMes.length
    realizado.push({ mes, ano, valor: acumulado, epics: [...todosEpicsConcluidos] })

    acumuladoBeneficio += epicsNoMes.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0)
    beneficioAcumulado.push({ mes, ano, valor: acumuladoBeneficio })
  }
  // Experimentos do período: a mesma conta do total do Funil e do Semanal (lib/concluido.ts, dataDoExperimento):
  // concluído pela conclusão, cancelado pelo cancelamento, em aberto pela criação. Acumula só dentro do período.
  const avaliadosMes = porMes(todosEpics, meses, dataDoExperimento)
  const avaliadosAnteriores = todosEpics.filter(e => { const d = dataDoExperimento(e); return !d || new Date(d).getTime() < inicio }).length
  const avaliados = avaliadosMes.map(m => ({ mes: m.mes, ano: m.ano, valor: m.acumulado, epics: avaliadosMes.filter(x => x.ano * 12 + x.mesIdx <= m.ano * 12 + m.mesIdx).flatMap(x => x.noMes) }))
  const burnup: SerieMensal = {
    realizado, beneficio: beneficioAcumulado, anteriores: anteriores.length, noPeriodo: doPeriodo.length,
    avaliados, avaliadosNoPeriodo: avaliadosMes.at(-1)?.acumulado ?? 0, avaliadosAnteriores,
  }

  // ── Benefício por Área (via domínio) ──
  const areaMap = new Map<string, number>()
  for (const e of epicsNoPeriodo) {
    const area = e.dominio ?? 'Não classificado'
    areaMap.set(area, (areaMap.get(area) ?? 0) + (e.beneficioQuantitativo ?? 0))
  }
  const totalBeneficio = Array.from(areaMap.values()).reduce((s, v) => s + v, 0)
  const beneficioPorArea: BeneficioPorArea[] = Array.from(areaMap.entries())
    .map(([area, valor]) => ({
      area,
      valor,
      percentual: totalBeneficio > 0 ? Math.round((valor / totalBeneficio) * 100) : 0,
    }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 8)

  // ── Funil da Experimentação ──
  const funil: FunilEtapa[] = buildFunil(data)

  // ── Conclusões mensais (quantidade + benefício) ──
  const conclusoesMensais: ConclusaoMensal[] = meses.map(({ mes, ano, mesIdx }) => {
    const epicsMes = concluidos.filter(e => noMes(e, ano, mesIdx))
    return {
      mes: periodo.tipo === 'tudo' ? `${mes}/${String(ano).slice(2)}` : mes,
      quantidade: epicsMes.length,
      beneficio: epicsMes.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0),
    }
  })

  // ── Maturidade do portfólio ──
  const maturidade: MaturidadeEstagio[] = buildMaturidade(data)

  // ── Insights ──
  const insights: InsightExecutivo[] = buildInsights(data, conclusoesMensais, beneficioPorArea)

  // ── Iniciativas por Lab ──
  const iniciativasFiltradas = periodo.tipo === 'tudo'
    ? data.iniciativas
    : data.iniciativas.filter(ini => dataEstaNoPeriodo(ini.criadoEm, periodo))
  const iniciativasPorLab: IniciativaLab[] = iniciativasFiltradas.map(ini => ({
    key: ini.key,
    nome: ini.nome,
    status: ini.status.name,
    timeResponsavel: ini.timeResponsavel,
    sponsor: ini.sponsor,
    criadoEm: ini.criadoEm,
  }))

  return {
    beneficioPotencial: beneficioNoPeriodo,
    experimentosConcluidos,
    taxaConversao,
    pipelineAtivo,
    custoTotal,
    roi,
    burnup,
    beneficioPorArea,
    funil,
    conclusoesMensais,
    maturidade,
    insights,
    iniciativasPorLab,
    cycleTimeExperimentacao: data.cycleTimeExperimentacao,
    cycleTimeExperimentacaoGeral: data.cycleTimeExperimentacaoGeral,
    leadTimeJornada: data.leadTimeJornada,
  }
}

function buildFunil(data: DashboardData): FunilEtapa[] {
  const p = data.pipeline
  const ideias = p.BACKLOG + p['EM REFINAMENTO']
  const emAvaliacao = p['PRONTO PARA EXECUÇÃO']
  const emExecucao = p['EM EXPERIMENTAÇÃO'] + p['AGUARDANDO PILOTO'] + p['EM PILOTO']
  const concluidos = p.FINALIZADO
  const escalados = p['EM ESCALA']

  const etapas: { etapa: string; qtd: number }[] = [
    { etapa: 'Ideias', qtd: ideias },
    { etapa: 'Em avaliação', qtd: emAvaliacao },
    { etapa: 'Em execução', qtd: emExecucao },
    { etapa: 'Concluídos', qtd: concluidos },
    { etapa: 'Escalados', qtd: escalados },
  ]

  return etapas.map((e, i) => {
    const proxima = etapas[i + 1]
    const taxa = proxima ? (e.qtd > 0 ? Math.round((proxima.qtd / e.qtd) * 100) : 0) : 0
    return { etapa: e.etapa, quantidade: e.qtd, taxaConversao: taxa }
  })
}

function buildMaturidade(data: DashboardData): MaturidadeEstagio[] {
  const p = data.pipeline
  // Discovery: backlog + refinamento
  // MVP: pronto para execução + experimentação
  // Piloto: aguardando piloto + em piloto
  // Escala: em escala + finalizado
  return [
    { estagio: 'Discovery', quantidade: p.BACKLOG + p['EM REFINAMENTO'], cor: '#94A3B8' },
    { estagio: 'MVP', quantidade: p['PRONTO PARA EXECUÇÃO'] + p['EM EXPERIMENTAÇÃO'], cor: '#60A5FA' },
    { estagio: 'Piloto', quantidade: p['AGUARDANDO PILOTO'] + p['EM PILOTO'], cor: '#F59E0B' },
    { estagio: 'Escala', quantidade: p['EM ESCALA'] + p.FINALIZADO, cor: '#10B981' },
  ]
}

function buildInsights(
  data: DashboardData,
  conclusoesMensais: ConclusaoMensal[],
  beneficioPorArea: BeneficioPorArea[]
): InsightExecutivo[] {
  const insights: InsightExecutivo[] = []

  // Mês com mais conclusões
  const mesTop = [...conclusoesMensais].sort((a, b) => b.quantidade - a.quantidade)[0]
  if (mesTop && mesTop.quantidade > 0) {
    insights.push({
      texto: `${mesTop.mes} concentrou o maior número de experimentos concluídos (${mesTop.quantidade}).`,
      tipo: 'positivo',
    })
  }

  // Área com maior benefício
  const areaTop = beneficioPorArea[0]
  if (areaTop && areaTop.valor > 0) {
    insights.push({
      texto: `${areaTop.area} representa o maior benefício financeiro (${formatBRL(areaTop.valor)}).`,
      tipo: 'positivo',
    })
  }

  // Pipeline ativo
  if (data.totalEpicsAtivos > 0) {
    insights.push({
      texto: `${data.totalEpicsAtivos} experimentos ativos no pipeline.`,
      tipo: 'neutro',
    })
  }

  // Cycle time
  if (data.cycleTimeExperimentacaoGeral?.mediaDias) {
    const ct = data.cycleTimeExperimentacaoGeral.mediaDias
    insights.push({
      texto: `Cycle time médio de experimentação: ${ct} dias.`,
      tipo: 'neutro',
    })
  }

  // Alerta: muitos bloqueados
  const bloqueados = data.allEpics.filter(e => !!e.motivoBloqueio).length
  if (bloqueados > 5) {
    insights.push({
      texto: `${bloqueados} experimentos estão bloqueados — requer atenção.`,
      tipo: 'alerta',
    })
  }

  // Se não tem custo, mencionar
  if (data.allEpics.filter(e => (e.custoEstimado ?? 0) > 0).length === 0) {
    insights.push({
      texto: 'Custos dos experimentos ainda não foram preenchidos. Atualize para calcular o ROI.',
      tipo: 'neutro',
    })
  }

  return insights.slice(0, 6)
}
