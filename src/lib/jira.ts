import https from 'https'
import { JiraIssue, JiraBoardConfiguration } from './types'
import { CAMPOS_BLOQUEIO_PADRAO, ehCampoDeBloqueio, textoDoValor } from './bloqueio'
import { comCache, invalidarCache, salvoEm, situacaoDoCache } from './cache-dados'

// Board IDs (use env vars if present, otherwise fall back to the correct defaults)
export const IDEACAO_BOARD_ID = Number(process.env.JIRA_BOARD_IDEACAO_ID ?? 2734)
export const EXPERIMENTACAO_BOARD_ID = Number(process.env.JIRA_BOARD_INICIATIVAS_ID ?? 2735)

/**
 * Wrapper em torno de fetch() que usa o https module como fallback.
 * Necessário porque o fetch nativo do Node.js 22 falha em algumas
 * redes corporativas com proxy ou SSL inspeccionado.
 */
function jiraFetch(url: string, headers: HeadersInit, signal?: AbortSignal): Promise<Response> {
  // Tentativa 1: fetch nativo. Se falhar (rede corporativa), cairá no catch e tentará com https. Um timeout (signal
  // abortado) não cai no fallback. Sempre `no-store`: o cache dos dados é o de fetchDashboardRaw (cache-dados.ts); o
  // cache de fetch do Next.js, fora de uma requisição (atualização em segundo plano), devolveria respostas antigas.
  return fetch(url, { headers, signal, cache: 'no-store' }).catch(err => {
    if (signal?.aborted) throw err
    return jiraFetchHttps(url, headers)
  })
}

/**
 * Fallback que usa https.get + Buffer para montar uma Response falsa.
 */
function jiraFetchHttps(url: string, headers: HeadersInit): Promise<Response> {
  const urlObj = new URL(url)
  const opts: https.RequestOptions = {
    hostname: urlObj.hostname,
    path: urlObj.pathname + urlObj.search,
    headers: headers as Record<string, string>,
    rejectUnauthorized: false,
  }
  return new Promise((resolve, reject) => {
    https.get(opts, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (chunk: Buffer) => chunks.push(chunk))
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf-8')
        // Monta um objeto Response falso que satisfaz a interface esperada
        const response = {
          ok: res.statusCode !== undefined && res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode ?? 0,
          statusText: res.statusMessage ?? '',
          headers: new Headers(res.headers as Record<string, string>),
          json: () => Promise.resolve(JSON.parse(body)),
          text: () => Promise.resolve(body),
        } as Response
        resolve(response)
      })
    }).on('error', reject)
  })
}

const FIELDS_INICIATIVA = [
  'summary', 'status', 'issuetype', 'created', 'updated', 'description',
  'customfield_30216', // Benefício Quantitativo (R$) (was customfield_13242)
  'customfield_30394', // Sponsor (was customfield_11662)
  'customfield_30357', // Time Responsável (Lab) (was customfield_16911)
  'customfield_31438', // Lab Responsável (option select, NOVO)
  'customfield_11987', // Domínio (was customfield_16400)
  'customfield_11991', // PROP DOMINIO 01
  'customfield_30014', // Domínio (was customfield_11661)
  'customfield_30021', // Domínio (option select) — NOVO
  'customfield_21499', // Diretoria (was customfield_10904)
  'customfield_32432', // Meta Estratégica (option: 50 - Margem / 70 - NPS / 70 - Receita)
  'customfield_33646', // Diretoria (option select) — aba Exploração
  'customfield_32820', // Saída (por que saiu: Experimento, outras esteiras, cancelamento) — aba Exploração
  'assignee',          // Responsável (a aba Exploração considera as iniciativas da responsável da exploração)
  'archiveddate',      // Preenchido quando a issue foi arquivada (fica fora de todas as contas)
  'issuelinks',        // Iniciativas conectadas (vínculos entre iniciativas, no deck Semanal)
].join(',')

const FIELDS_EPIC = [
  'summary', 'status', 'issuetype', 'parent', 'description', 'priority', 'created',
  'updated', // permite reaproveitar changelog e comentário de quem não mudou (atualização incremental)
  'statuscategorychangedate', // data da conclusão/cancelamento quando o histórico não vem (período estável)
  'customfield_30014', // Domínio (Empresarial / PME / outros) (was customfield_11661)
  'customfield_13406', // Motivo de Bloqueio
  'customfield_10021', // Flagged (Impediment)
  'customfield_30437', // Tipo de Impedimento
  'customfield_30394', // Sponsor (was customfield_11662)
  'customfield_30340', // BO (was customfield_11663)
  'customfield_30358', // Complexidade (was customfield_11664)
  'customfield_30357', // Time Responsável (Lab) (was customfield_16911)
  'customfield_31438', // Lab Responsável (option select, NOVO)
  'customfield_30216', // Benefício Quantitativo (was customfield_13242)
  'customfield_30222', // Benefício Qualitativo (was customfield_13243)
  'customfield_11987', // Domínio (was customfield_16400)
  'customfield_11991', // PROP DOMINIO 01
  'customfield_30021', // Domínio (option select) — NOVO
  'customfield_30402', // Custo Estimado (was customfield_13571)
  'customfield_30453', // Custo Realizado (was customfield_11668)
  'customfield_30445', // Segmento (was customfield_11378)
  'customfield_30110', // Portfólio (was customfield_15919)
  'customfield_21499', // Diretoria (was customfield_10904)
  'customfield_32432', // Meta Estratégica (option: 50 - Margem / 70 - NPS / 70 - Receita)
  'customfield_33647', // Hipótese (option: Validada / Refutada): a fonte das hipóteses (lib/hipoteses.ts)
  'duedate',             // Data limite
  'attachment',          // Anexos
  'archiveddate',        // Preenchido quando a issue foi arquivada (fica fora de todas as contas)
].join(',')

function getHeaders(): HeadersInit {
  const email = process.env.JIRA_EMAIL
  const token = process.env.JIRA_API_TOKEN
  if (!email || !token) throw new Error('JIRA_EMAIL e JIRA_API_TOKEN são obrigatórios')
  const credentials = Buffer.from(`${email}:${token}`).toString('base64')
  return {
    Authorization: `Basic ${credentials}`,
    Accept: 'application/json',
  }
}

/**
 * Valida a estrutura básica de uma resposta da API Jira.
 * Previne que dados malformados propaguem erros obscuros.
 */
function validateJiraResponse(data: unknown, context: string): void {
  if (!data || typeof data !== 'object') {
    throw new Error(`Resposta inválida da API Jira (${context}): resposta não é um objeto`)
  }
  const obj = data as Record<string, unknown>
  // Apenas respostas de listas de issues têm campo "total"
  if (context.includes('issues') && typeof obj.total !== 'number') {
    throw new Error(`Resposta inválida da API Jira (${context}): campo "total" ausente`)
  }
}

async function getBoardConfiguration(boardId: number): Promise<JiraBoardConfiguration> {
  const base = process.env.JIRA_BASE_URL
  if (!base) throw new Error('JIRA_BASE_URL é obrigatório')

  const url = `${base}/rest/agile/1.0/board/${boardId}/configuration`
  const res = await jiraFetch(url, getHeaders())

  if (!res.ok) {
    throw new Error(`Jira API erro ${res.status} — board ${boardId} configuration`)
  }

  const data = await res.json()
  validateJiraResponse(data, `board ${boardId} configuration`)
  return data
}

// Resolve em runtime, pelo NOME, os campos cujo customfield_ID varia por instância ou mudou na migração:
// a "Tecnologia" e os campos de bloqueio/impedimento ("Flagged", "Motivo de Bloqueio", "Tipo de
// Impedimento"…). Usa /rest/api/3/field (todos os campos, com nome e id). Cacheado no módulo.
interface CamposDinamicos {
  tecnologia: string | null
  entrada: string | null
  /** Campo "Saída" do épico: o motivo da saída (cancelamento) do experimento. */
  saida: string | null
  bloqueio: { id: string; nome: string }[]
  /** De onde vieram os campos de bloqueio (para o diagnóstico). */
  origem: 'jira' | 'padrao'
}
let cachedCampos: CamposDinamicos | undefined

export async function resolverCamposDinamicos(): Promise<CamposDinamicos> {
  if (cachedCampos) return cachedCampos
  const padrao: CamposDinamicos = { tecnologia: null, entrada: null, saida: null, bloqueio: CAMPOS_BLOQUEIO_PADRAO, origem: 'padrao' }
  const base = process.env.JIRA_BASE_URL
  if (!base) return padrao
  try {
    const res = await jiraFetch(`${base}/rest/api/3/field`, getHeaders())
    if (!res.ok) {
      console.warn(`[jira] /rest/api/3/field respondeu ${res.status}: usando os ids conhecidos dos campos de bloqueio.`)
      return padrao
    }
    const fields: Array<{ id: string; name: string }> = await res.json()
    const tecnologia = fields.find(f => f.name?.trim().toLowerCase() === 'tecnologia')?.id ?? null
    if (!tecnologia) console.warn('[jira] Campo "Tecnologia" não encontrado via /rest/api/3/field — cor por tecnologia ficará vazia.')
    const entrada = fields.find(f => f.name?.trim().toLowerCase() === 'entrada')?.id ?? null
    if (!entrada) console.warn('[jira] Campo "Entrada" não encontrado via /rest/api/3/field — a coluna de entrada ficará vazia.')
    const saida = campoSaida(fields)
    if (!saida) console.warn('[jira] Campo "Saída" não encontrado via /rest/api/3/field: os motivos de cancelamento usam o Motivo de Bloqueio.')
    const porNome = fields.filter(f => f.id && f.name && ehCampoDeBloqueio(f.name)).map(f => ({ id: f.id, nome: f.name.trim() }))
    const ids = new Set(porNome.map(f => f.id))
    const bloqueio = [...porNome, ...CAMPOS_BLOQUEIO_PADRAO.filter(c => !ids.has(c.id))]
    cachedCampos = { tecnologia, entrada, saida, bloqueio, origem: 'jira' }
  } catch (err) {
    console.warn('[jira] Falha ao listar os campos do Jira:', err)
    return padrao
  }
  return cachedCampos
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** O campo "Saída" (motivo de saída do experimento): o de nome exato, ou o primeiro que começa com "Saída". */
export function campoSaida(fields: Array<{ id: string; name: string }>): string | null {
  const nomes = fields.filter(f => f.id && f.name).map(f => ({ id: f.id, n: semAcento(f.name) }))
  return (nomes.find(f => f.n === 'saida') ?? nomes.find(f => /^saida\b/.test(f.n)))?.id ?? null
}

/** Campos pedidos à API para detectar bloqueio: os de bloqueio resolvidos, etiquetas e vínculos. */
export function camposParaBloqueio(c: CamposDinamicos): string[] {
  return [...c.bloqueio.map(b => b.id), 'labels', 'issuelinks']
}

/** Copia para `fields.bloqueioCampos` os campos de bloqueio preenchidos (com o nome), para o mapper. */
export function anexarCamposDeBloqueio(issues: JiraIssue[], c: CamposDinamicos): JiraIssue[] {
  return issues.map(issue => {
    const f = issue.fields as unknown as Record<string, unknown>
    const bloqueioCampos = c.bloqueio
      .map(b => ({ ...b, valor: textoDoValor(f[b.id]) }))
      .filter(b => b.valor)
    return { ...issue, fields: { ...issue.fields, bloqueioCampos } }
  })
}

export async function getAllBoardIssues(boardId: number, fields: string): Promise<JiraIssue[]> {
  const base = process.env.JIRA_BASE_URL
  if (!base) throw new Error('JIRA_BASE_URL é obrigatório')

  const all: JiraIssue[] = []
  const maxResults = 50
  let startAt = 0
  let total = Infinity
  let emptyPageCount = 0

  while (startAt < total) {
    const url =
      `${base}/rest/agile/1.0/board/${boardId}/issue` +
      `?maxResults=${maxResults}&startAt=${startAt}&fields=${fields}`

    const res = await jiraFetch(url, getHeaders())

    if (!res.ok) {
      throw new Error(`Jira API erro ${res.status} — board ${boardId} startAt ${startAt}`)
    }

    const data = await res.json()
    validateJiraResponse(data, `board ${boardId} issues`)

    total = data.total ?? 0
    const issues: JiraIssue[] = data.issues ?? []
    all.push(...issues)
    startAt += issues.length

    // Proteção contra loop infinito
    if (issues.length === 0) {
      emptyPageCount++
      if (emptyPageCount >= 3) break // 3 páginas vazias consecutivas = algo errado
    } else {
      emptyPageCount = 0
    }
  }

  return all
}

/**
 * Iniciativas-mãe que os experimentos apontam mas que o board de Ideação não devolve.
 *
 * O board só lista issues cujo status está mapeado numa coluna. Quando o Jira ganha um status novo
 * (ex.: "Concluido" 13766, "Em Prospecção" 14396, "Estruturação e Consolidação" 16512) e ninguém o
 * coloca numa coluna, a iniciativa some do board — e o experimento dela fica "órfão" no app, perdendo
 * etapa, domínio e meta herdados. Aqui buscamos essas chaves direto no Jira para completar o quadro.
 */
export async function buscarIniciativasForaDoBoard(chaves: string[], fields: string): Promise<JiraIssue[]> {
  const base = process.env.JIRA_BASE_URL
  if (!base) throw new Error('JIRA_BASE_URL é obrigatório')
  const unicas = [...new Set(chaves.filter(Boolean))]
  if (unicas.length === 0) return []

  const all: JiraIssue[] = []
  // A busca por JQL aceita listas longas, mas quebramos em lotes para não estourar a URL.
  for (let i = 0; i < unicas.length; i += 40) {
    const lote = unicas.slice(i, i + 40)
    const jql = `key in (${lote.join(',')})`
    let nextPageToken: string | undefined
    do {
      const params = new URLSearchParams({ jql, fields, maxResults: '50' })
      if (nextPageToken) params.set('nextPageToken', nextPageToken)
      const res = await jiraFetch(`${base}/rest/api/3/search/jql?${params.toString()}`, getHeaders())
      if (!res.ok) {
        // Falha aqui não derruba o dashboard: os experimentos seguem como "mãe fora do board".
        console.warn(`[jira] busca das iniciativas-mãe fora do board falhou (${res.status})`)
        break
      }
      const data = await res.json()
      all.push(...((data.issues ?? []) as JiraIssue[]))
      nextPageToken = data.nextPageToken
    } while (nextPageToken)
  }
  return all
}

/**
 * Chaves que a busca do Jira (JQL) devolve para o filtro do board. Issue arquivada não aparece em busca nenhuma do Jira,
 * então quem está no board mas não está aqui foi arquivado. Devolve null se a busca falhar: aí nada é descartado.
 */
async function chavesNaBuscaDoFiltro(filterId: number | string): Promise<Set<string> | null> {
  const base = process.env.JIRA_BASE_URL
  if (!base) return null
  const chaves = new Set<string>()
  let token: string | undefined
  try {
    for (let pagina = 0; pagina < 40; pagina++) {
      const url = `${base}/rest/api/3/search/jql?jql=${encodeURIComponent(`filter = ${filterId}`)}&fields=key&maxResults=1000` +
        (token ? `&nextPageToken=${encodeURIComponent(token)}` : '')
      const res = await jiraFetch(url, getHeaders())
      if (!res.ok) return null
      const data = await res.json() as { issues?: { key?: string }[]; nextPageToken?: string; isLast?: boolean }
      for (const i of data.issues ?? []) if (i.key) chaves.add(i.key)
      token = data.nextPageToken
      if (data.isLast || !token) return chaves
    }
    return chaves
  } catch {
    return null
  }
}

/**
 * Tira as issues arquivadas no Jira, sempre (arquivada não entra em conta nenhuma):
 * - as que trazem `archiveddate`;
 * - as que estão no board mas a busca do Jira (que nunca devolve arquivadas) não acha;
 * - se a busca falhar ou discordar demais do board (filtro diferente, sem permissão), as arquivadas da leitura
 *   anterior continuam fora. Assim uma arquivada nunca volta para a conta numa leitura e sai na outra.
 */
export function semArquivadas(issues: JiraIssue[], naBusca: Set<string> | null, arquivadasAntes: Iterable<string> = []): { issues: JiraIssue[]; arquivadas: string[] } {
  const marcadas = (i: JiraIssue) => !!(i.fields as unknown as { archiveddate?: unknown })?.archiveddate
  const buscaConfiavel = !!naBusca && naBusca.size > 0 && issues.filter(i => naBusca.has(i.key)).length >= issues.length * 0.8
  const antes = new Set(arquivadasAntes)
  const arquivada = (i: JiraIssue) => marcadas(i) || (buscaConfiavel ? !naBusca!.has(i.key) : antes.has(i.key))
  return { issues: issues.filter(i => !arquivada(i)), arquivadas: issues.filter(arquivada).map(i => i.key) }
}

export interface DashboardRaw {
  iniciativas: JiraIssue[]
  epics: JiraIssue[]
  board2734Config: JiraBoardConfiguration
  board2735Config: JiraBoardConfiguration
  epicChangelogs: Record<string, ChangelogEntry[]>
  iniciativaChangelogs: Record<string, ChangelogEntry[]>
  /** Issues arquivadas no Jira, que ficaram fora de todas as contas. */
  arquivadas?: string[]
}

const CHAVE_CACHE_DASHBOARD = 'jira-dashboard'

const FUSO = 'America/Sao_Paulo'
const diaEm = (t: number) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t)

/** O valor foi lido do Jira hoje (no horário de Brasília). */
export const lidoHoje = (salvoEm: number, agora = Date.now()) => diaEm(salvoEm) === diaEm(agora)

/**
 * Política de leitura do Jira: UMA vez por dia. Os dados ficam guardados (memória e disco) e valem o dia inteiro; no
 * primeiro acesso de um novo dia, quem chega vê na hora os dados de ontem enquanto o Jira é lido em segundo plano, e a
 * partir daí todo mundo recebe os de hoje. Se o Jira falhar, a última leitura continua valendo (por até 30 dias) e só
 * se tenta de novo depois de 2 horas, para não insistir num Jira fora do ar. Ao todo, ~30 leituras por mês.
 */
export const POLITICA_DO_JIRA = {
  fresco: (salvoEm: number, agora: number) => lidoHoje(salvoEm, agora),
  maximoObsoletoMs: 30 * 86_400_000,
  esperaAposFalhaMs: 2 * 3600_000,
} as const

/**
 * Dados brutos do Jira usados por todas as visões (Estratégia, Portfólio, Comparativo, Semanal, OKRs, Priorização, a
 * Comunidade…), lidos uma vez por dia (ver POLITICA_DO_JIRA). A leitura é incremental: changelog e comentário só das
 * issues que mudaram desde a leitura anterior.
 */
export function fetchDashboardRaw(): Promise<DashboardRaw> {
  return comCache(CHAVE_CACHE_DASHBOARD, buscarDashboardRaw, POLITICA_DO_JIRA).then(anotarColunasDoBoard)
}

/**
 * Anota em cada issue a coluna do board onde o status dela está (status.coluna), pela configuração live do board:
 * épicos no board de Experimentação, iniciativas no de Ideação. As regras de fase (lib/metricas/regras.ts e
 * lib/hipoteses.ts) usam a coluna como fonte da verdade: um status que o time coloca numa coluna conta nela, mesmo com
 * outro nome ou id.
 */
export function anotarColunasDoBoard(raw: DashboardRaw): DashboardRaw {
  anotar(raw.epics, raw.board2735Config)        // experimentos: board de Experimentação
  anotar(raw.iniciativas, raw.board2734Config)  // iniciativas: board de Ideação (Aguardando piloto, Em piloto, Em escala)
  return raw
}

function anotar(issues: JiraIssue[], config: JiraBoardConfiguration | undefined) {
  const coluna = new Map<string, string>()
  for (const col of config?.columnConfig?.columns ?? []) {
    for (const st of col?.statuses ?? []) if (st?.id && col?.name) coluna.set(st.id, String(col.name).trim())
  }
  if (!coluna.size) return
  for (const i of issues) {
    const st = i.fields?.status
    const c = st?.id ? coluna.get(st.id) : undefined
    if (st && c) st.coluna = c
  }
}

/** "Atualizar do Jira agora" (admins): o próximo pedido lê o Jira, mesmo que a leitura de hoje já tenha acontecido. */
export const invalidarDashboardRaw = () => invalidarCache(CHAVE_CACHE_DASHBOARD)

/** Quando os dados em cache foram lidos do Jira. */
export const dashboardRawAtualizadoEm = () => salvoEm(CHAVE_CACHE_DASHBOARD)

/** Situação da leitura do Jira: quando foi lida, se está lendo agora e se a última tentativa falhou. */
export const situacaoDoJira = () => situacaoDoCache(CHAVE_CACHE_DASHBOARD)

/** Executa `tarefa` para cada item com no máximo `limite` em paralelo (sem esperar o mais lento de cada lote). */
async function emParalelo<T>(itens: T[], limite: number, tarefa: (item: T) => Promise<void>) {
  let proximo = 0
  const trabalhador = async () => {
    while (proximo < itens.length) await tarefa(itens[proximo++])
  }
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador))
}

/** A issue não mudou desde a leitura anterior (mesmo `updated`), então o changelog e o comentário dela também não. */
function semMudanca(issue: JiraIssue, anteriores: Map<string, JiraIssue>): JiraIssue | undefined {
  const antes = anteriores.get(issue.key)
  const atual = issue.fields?.updated
  return antes && atual && antes.fields?.updated === atual ? antes : undefined
}

async function buscarDashboardRaw(anterior?: DashboardRaw): Promise<DashboardRaw> {
  const campos = await resolverCamposDinamicos()
  const tecnologiaFieldId = campos.tecnologia
  const entradaFieldId = campos.entrada
  const fieldsIniciativaComEntrada = [...new Set([
    ...FIELDS_INICIATIVA.split(','), ...(entradaFieldId ? [entradaFieldId] : []),
  ])].join(',')
  const fieldsEpicComEntrada = [...new Set([
    ...FIELDS_EPIC.split(','),
    ...(tecnologiaFieldId ? [tecnologiaFieldId] : []),
    ...(entradaFieldId ? [entradaFieldId] : []),
    ...(campos.saida ? [campos.saida] : []),
    ...camposParaBloqueio(campos),
  ])].join(',')

  const [iniciativasDoBoard, epicsDoBoard, board2734Config, board2735Config] = await Promise.all([
    getAllBoardIssues(IDEACAO_BOARD_ID, fieldsIniciativaComEntrada),
    getAllBoardIssues(EXPERIMENTACAO_BOARD_ID, fieldsEpicComEntrada),
    getBoardConfiguration(IDEACAO_BOARD_ID),
    getBoardConfiguration(EXPERIMENTACAO_BOARD_ID),
  ])

  // Arquivadas no Jira saem de tudo (portfólio, cancelados, benefício…).
  const [buscaIni, buscaExp] = await Promise.all([
    board2734Config.filter?.id ? chavesNaBuscaDoFiltro(board2734Config.filter.id) : Promise.resolve(null),
    board2735Config.filter?.id ? chavesNaBuscaDoFiltro(board2735Config.filter.id) : Promise.resolve(null),
  ])
  const arquivadasAntes = anterior?.arquivadas ?? []
  const ini = semArquivadas(iniciativasDoBoard, buscaIni, arquivadasAntes)
  const exp = semArquivadas(epicsDoBoard, buscaExp, arquivadasAntes)
  const iniciativas = ini.issues
  const epicsRaw = exp.issues
  const arquivadas = [...ini.arquivadas, ...exp.arquivadas]
  if (arquivadas.length) console.info(`[jira] ${arquivadas.length} issue(s) arquivada(s) fora das contas: ${arquivadas.join(', ')}`)

  // Iniciativas-mãe que o board não devolve (status sem coluna no board): busca direto no Jira para
  // que o experimento não fique órfão e continue herdando etapa, domínio e meta estratégica.
  const chavesDoBoard = new Set(iniciativas.map(i => i.key))
  const maesAusentes = [...new Set(
    epicsRaw.map(e => e.fields.parent?.key).filter((k): k is string => !!k && !chavesDoBoard.has(k)),
  )]
  if (maesAusentes.length) {
    // Arquivada também fica de fora aqui (o campo archiveddate vem junto).
    const extras = (await buscarIniciativasForaDoBoard(maesAusentes, fieldsIniciativaComEntrada))
      .filter(i => !(i.fields as unknown as { archiveddate?: unknown })?.archiveddate)
    if (extras.length) {
      console.info(`[jira] ${extras.length} iniciativa(s)-mãe fora do board recuperada(s): ${extras.map(i => i.key).join(', ')}`)
      iniciativas.push(...extras)
    }
  }

  // Normaliza o valor do campo "Tecnologia" (customfield_ID resolvido acima)
  // para uma chave fixa `tecnologia` — assim o resto do código não precisa
  // conhecer o ID dinâmico do campo.
  // O campo "Saída" vira `saida` (texto), como a Tecnologia.
  const epics: JiraIssue[] = anexarCamposDeBloqueio(epicsRaw.map(e => {
    const f = e.fields as unknown as Record<string, unknown>
    return {
      ...e,
      fields: {
        ...e.fields,
        ...(tecnologiaFieldId ? { tecnologia: (f[tecnologiaFieldId] as JiraIssue['fields']['tecnologia']) ?? null } : {}),
        ...(campos.saida ? { saida: textoDoValor(f[campos.saida]) || null } : {}),
      },
    }
  }), campos)

  // Normaliza o campo Entrada das Iniciativas e Epics para uma propriedade fixa antes do mapper.
  const iniciativasNormalizadas = entradaFieldId
    ? iniciativas.map(i => ({ ...i, fields: { ...i.fields, entrada: (i.fields as any)[entradaFieldId] ?? null } }))
    : iniciativas

  const epicsNormalizados = entradaFieldId
    ? epics.map(e => ({ ...e, fields: { ...e.fields, entrada: (e.fields as any)[entradaFieldId] ?? null } }))
    : epics

  // Buscar último comentário (texto plano) apenas para Epics em refinamento/andamento/validação
  async function getIssueLastComment(issueKey: string): Promise<string | null> {
    const base = process.env.JIRA_BASE_URL
    if (!base) throw new Error('JIRA_BASE_URL é obrigatório')
    const url = `${base}/rest/api/3/issue/${issueKey}/comment?maxResults=200`
    const res = await jiraFetch(url, getHeaders())
    // Falha não aborta o dashboard: o epic segue sem comentário (ver o catch abaixo).
    if (!res.ok) throw new Error(`comentários ${issueKey}: Jira respondeu ${res.status}`)
    const data = await res.json()
    const comments = data.comments ?? []
    if (comments.length === 0) return null

    const last = comments[comments.length - 1]
    const body = last.body
    if (!body) return null

    // body pode vir em ADF (objeto) ou string — extrair texto plano
    function adfToText(node: any): string {
      if (!node) return ''
      if (typeof node === 'string') return node
      if (Array.isArray(node)) return node.map(adfToText).join('')
      if (node.type === 'text') return node.text ?? ''
      if (node.content) return adfToText(node.content)
      return ''
    }

    // Alguns comentários vêm como array/ADF, outros como objeto com content
    if (typeof body === 'string') return body.trim()
    if (Array.isArray(body)) return adfToText(body).trim() || null
    if (body.content) return adfToText(body.content).trim() || null
    return String(body).trim()
  }

  // Status IDs de Epic para os quais buscamos o último comentário (a situação atual no deck Semanal): Backlog,
  // Em refinamento, Em andamento e Em validação — inclui aliases legados/migrados vistos no board 2735.
  const EPIC_STATUS_NEEDS_COMMENT = new Set(['10004', '10139', '14538', '3', '10204', '11201'])
  // Iniciativas em Aguardando piloto, Em piloto e Em escala: o comentário é a situação atual / observação do deck.
  const INICIATIVA_STATUS_NEEDS_COMMENT = new Set(['13045', '14468', '12847', '14459', '13562'])
  const iniciativaPrecisaDeComentario = (s?: { id?: string; name?: string }) =>
    INICIATIVA_STATUS_NEEDS_COMMENT.has(s?.id ?? '') || /aguard|piloto|escala|finaliz/i.test(s?.name ?? '')

  /** Último comentário de cada issue que precisa dele; reaproveita o da leitura anterior quando a issue não mudou. */
  async function comComentarios(issues: JiraIssue[], anteriores: JiraIssue[], precisa: (i: JiraIssue) => boolean): Promise<JiraIssue[]> {
    const porChave = new Map(anteriores.map(i => [i.key, i]))
    const saida = issues.map(i => ({ ...i }))
    await emParalelo(saida.filter(precisa), 8, async copy => {
      const antes = semMudanca(copy, porChave)
      if (antes && antes.fields && 'lastComment' in antes.fields) {
        copy.fields = { ...copy.fields, lastComment: antes.fields.lastComment }
        return
      }
      try {
        copy.fields = { ...copy.fields, lastComment: await getIssueLastComment(copy.key) }
      } catch {
        // Silencioso: a issue segue sem comentário nesta leitura, sem `lastComment`, para ser buscada de novo na próxima.
      }
    })
    return saida
  }

  const [epicsWithComments, iniciativasWithComments] = await Promise.all([
    comComentarios(epicsNormalizados, anterior?.epics ?? [], e => EPIC_STATUS_NEEDS_COMMENT.has(e.fields?.status?.id ?? '')),
    comComentarios(iniciativasNormalizadas, anterior?.iniciativas ?? [], i => iniciativaPrecisaDeComentario(i.fields?.status)),
  ])

  // Changelogs de TODOS os Epics (cycle time de experimentação, data de conclusão) e de TODAS as Iniciativas (cycle
  // time por etapa). Só busca os de issues novas ou alteradas desde a leitura anterior; os demais são reaproveitados.
  const CONCORRENCIA = 8
  const CHANGELOG_TIMEOUT_MS = 8000

  async function fetchChangelogs(issues: JiraIssue[], anteriores: JiraIssue[], logsAnteriores: Record<string, ChangelogEntry[]>) {
    const result: Record<string, ChangelogEntry[]> = {}
    const porChave = new Map(anteriores.map(i => [i.key, i]))
    const faltando = issues.filter(i => {
      const reaproveitavel = semMudanca(i, porChave) && logsAnteriores[i.key]
      if (reaproveitavel) result[i.key] = reaproveitavel
      return !reaproveitavel
    })
    const falharam: JiraIssue[] = []
    await emParalelo(faltando, CONCORRENCIA, async issue => {
      try { result[issue.key] = await getIssueChangelog(issue.key, CHANGELOG_TIMEOUT_MS) } catch { falharam.push(issue) }
    })
    // Quem falhou (tempo esgotado, limite do Jira) tenta de novo, um de cada vez e com mais tempo. Se ainda falhar,
    // fica com o histórico da leitura anterior: sem ele, a data de conclusão some e o experimento muda de período,
    // e o número muda de um dia para o outro sem nada mudar no Jira.
    for (const issue of falharam) {
      try { result[issue.key] = await getIssueChangelog(issue.key, CHANGELOG_TIMEOUT_MS * 2) } catch {
        if (logsAnteriores[issue.key]) result[issue.key] = logsAnteriores[issue.key]
      }
    }
    const semHistorico = falharam.filter(i => !result[i.key]).map(i => i.key)
    if (semHistorico.length) console.warn(`[jira] sem histórico nesta leitura: ${semHistorico.join(', ')}`)
    return { result, buscados: faltando.length }
  }

  const [epicLogs, iniciativaLogs] = await Promise.all([
    fetchChangelogs(epicsNormalizados, (anterior?.epics ?? []).map(e => e), anterior?.epicChangelogs ?? {}),
    fetchChangelogs(iniciativasNormalizadas, anterior?.iniciativas ?? [], anterior?.iniciativaChangelogs ?? {}),
  ])
  const epicChangelogs = epicLogs.result
  const iniciativaChangelogs = iniciativaLogs.result
  console.log(`[jira] changelogs buscados: ${epicLogs.buscados}/${epics.length} epics, ${iniciativaLogs.buscados}/${iniciativas.length} iniciativas`)

  return { iniciativas: iniciativasWithComments, epics: epicsWithComments, board2734Config, board2735Config, epicChangelogs, iniciativaChangelogs, arquivadas }
}

export interface ChangelogEntry {
  created: string
  items: { field: string; fieldId: string; fromString: string | null; toString: string | null }[]
}

export async function getIssueChangelog(issueKey: string, timeoutMs = 8000): Promise<ChangelogEntry[]> {
  const base = process.env.JIRA_BASE_URL
  if (!base) throw new Error('JIRA_BASE_URL é obrigatório')

  const all: ChangelogEntry[] = []
  const maxResults = 100
  let startAt = 0
  let total = Infinity
  let tentativas = 0

  while (startAt < total) {
    const url = `${base}/rest/api/3/issue/${issueKey}/changelog?maxResults=${maxResults}&startAt=${startAt}`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    let res: Response
    try {
      res = await jiraFetch(url, getHeaders(), controller.signal)
    } catch (err) {
      // Timeout ou erro de rede: uma nova tentativa; depois disso o histórico conta como indisponível.
      if (++tentativas > 2) throw new Error(`changelog ${issueKey}: ${String(err)}`)
      continue
    } finally {
      clearTimeout(timer)
    }

    // Limite de requisições (429) ou instabilidade (5xx): espera e tenta de novo, em vez de devolver o histórico vazio.
    if (res.status === 429 || res.status >= 500) {
      if (++tentativas > 3) throw new Error(`changelog ${issueKey}: Jira respondeu ${res.status}`)
      const espera = Number(res.headers.get('retry-after'))
      await new Promise(r => setTimeout(r, Math.min(10_000, (espera > 0 ? espera * 1000 : 1000 * 2 ** (tentativas - 1)))))
      continue
    }
    if (!res.ok) throw new Error(`changelog ${issueKey}: Jira respondeu ${res.status}`)

    const data = await res.json()
    total = data.total ?? 0
    const values: ChangelogEntry[] = data.values ?? []
    all.push(...values)
    startAt += values.length
    if (values.length === 0) break
  }

  return all
}
