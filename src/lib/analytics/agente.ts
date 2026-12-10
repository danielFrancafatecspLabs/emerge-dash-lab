import fs from 'fs'
import path from 'path'
import { dashboardRawAtualizadoEm, fetchDashboardRaw } from '@/lib/jira'
import { buildDashboardData } from '@/lib/mappers'
import { metasJaClassificadas } from '@/lib/portfolio-classifier'
import { classifySegmentos } from '@/lib/segmento-classifier'
import { montarPortfolio } from '@/lib/portfolio/dados'
import { buildWeeklyData, statusIdsDeExploracao } from '@/lib/weekly'
import { buildSemanalData } from '@/lib/semanal'
import { diretorioDoCache } from '@/lib/cache-dados'
import { experimentosDoSemanal, montarComparativo } from '@/lib/comparativo/montar'
import { verificarConsistencia, type RelatorioConsistencia } from './consistencia'
import { avancarFotos, compararFotos, tirarFoto, type Foto } from './movimento'
import { talvezGerarLeitura } from './leitura-ia-servidor'

/**
 * Executa o Auditor de Analytics no servidor: monta cada visão a partir da leitura do Jira, exatamente como as telas
 * montam, confere a consistência entre elas e guarda o último relatório. Não chama a IA (usa as metas já
 * classificadas) e não lê o Jira de novo: usa a leitura do dia.
 */

const arquivo = () => path.join(diretorioDoCache(), 'analytics-consistencia.json')
const arquivoDasFotos = () => path.join(diretorioDoCache(), 'analytics-fotos.json')

/** Guarda a foto desta leitura do Jira e devolve o que mudou desde a leitura anterior (null na primeira). */
function movimentoDesdeAAnterior(nova: Foto) {
  let guardado: { atual: Foto; anterior: Foto | null } | null = null
  try { guardado = JSON.parse(fs.readFileSync(arquivoDasFotos(), 'utf-8')) } catch { /* primeira leitura */ }
  const fotos = avancarFotos(guardado?.atual ? guardado : null, nova)
  if (fotos !== guardado) {
    try {
      fs.mkdirSync(diretorioDoCache(), { recursive: true })
      fs.writeFileSync(arquivoDasFotos(), JSON.stringify(fotos), 'utf-8')
    } catch (err) {
      console.warn('[auditor] foto da leitura não gravada:', String(err))
    }
  }
  return fotos.anterior ? compararFotos(fotos.anterior, fotos.atual) : undefined
}
const INTERVALO_MS = 10 * 60 * 1000
const G = globalThis as typeof globalThis & { __beonAnalyticsEm?: number; __beonAnalyticsRodando?: Promise<RelatorioConsistencia> | null }

export async function rodarAgenteAnalitico(): Promise<RelatorioConsistencia> {
  const raw = await fetchDashboardRaw()
  const entradas = raw.epics.map(e => ({ key: e.key, summary: e.fields.summary, dominio: e.fields.customfield_11987?.value ?? null }))
  const segmentos = await classifySegmentos(entradas)
  // Como a Estratégia e o Portfólio montam:
  const data = buildDashboardData(raw.iniciativas, raw.epics, metasJaClassificadas(), segmentos, raw.board2734Config, raw.epicChangelogs, raw.iniciativaChangelogs)
  // Como o Semanal monta:
  const dataSemanal = buildDashboardData(raw.iniciativas, raw.epics, {}, {}, raw.board2734Config, raw.epicChangelogs, raw.iniciativaChangelogs)
  const weekly = buildWeeklyData(dataSemanal, raw.epicChangelogs, raw.board2735Config)
  // Como o Comparativo monta:
  const dataComp = buildDashboardData(raw.iniciativas, raw.epics, {}, {}, raw.board2734Config, raw.epicChangelogs, raw.iniciativaChangelogs)
  const comparativo = montarComparativo({ ...raw, experimentos: experimentosDoSemanal(dataComp, buildWeeklyData(dataComp, raw.epicChangelogs, raw.board2735Config)) })
  const relatorio = verificarConsistencia({
    comparativo,
    arquivadas: raw.arquivadas ?? [],
    data,
    dataSemanal,
    weekly,
    semanal: buildSemanalData(dataSemanal, weekly, raw.epicChangelogs),
    portfolio: montarPortfolio(data, { iniciativa: raw.board2734Config, experimento: raw.board2735Config }, null),
    exploracaoIds: statusIdsDeExploracao(raw.board2735Config),
    board2734Config: raw.board2734Config,
    board2735Config: raw.board2735Config,
  })

  relatorio.jiraUrl = process.env.JIRA_BASE_URL?.replace(/\/+$/, '') ?? null
  relatorio.movimento = movimentoDesdeAAnterior(tirarFoto(data, (dashboardRawAtualizadoEm() ?? new Date()).toISOString()))

  for (const v of relatorio.verificacoes.filter(x => !x.ok)) {
    console.warn(`[auditor] Divergência em "${v.titulo}": ${Object.entries(v.valores).map(([k, n]) => `${k}=${n}`).join(', ')}${v.diagnostico?.causa ? ` · ${v.diagnostico.causa}` : ''}`)
  }
  if (!relatorio.divergencias) console.log(`[auditor] ${relatorio.verificacoes.length} verificações, todas batem.`)
  // A leitura da IA: uma vez por dia, depois da primeira auditoria do dia, em segundo plano.
  talvezGerarLeitura(relatorio)
  try {
    fs.mkdirSync(diretorioDoCache(), { recursive: true })
    fs.writeFileSync(arquivo(), JSON.stringify(relatorio, null, 2), 'utf-8')
  } catch (err) {
    console.warn('[auditor] relatório não gravado:', String(err))
  }
  return relatorio
}

/** O último relatório guardado (ou null). */
export function ultimoRelatorio(): RelatorioConsistencia | null {
  try {
    return JSON.parse(fs.readFileSync(arquivo(), 'utf-8')) as RelatorioConsistencia
  } catch {
    return null
  }
}

/** Roda em segundo plano, no máximo a cada 10 minutos, sem segurar quem chamou. Falhas não afetam as telas. */
export function talvezRodarAgenteAnalitico(agora = Date.now()): void {
  if (G.__beonAnalyticsRodando || agora - (G.__beonAnalyticsEm ?? 0) < INTERVALO_MS) return
  G.__beonAnalyticsEm = agora
  G.__beonAnalyticsRodando = rodarAgenteAnalitico()
  G.__beonAnalyticsRodando
    .catch(err => console.warn('[auditor] agente não rodou:', String(err)))
    .finally(() => { G.__beonAnalyticsRodando = null })
}

/** O relatório mais recente: o da rodada em andamento, o guardado, ou uma rodada nova (`forcar` audita de novo já). */
export async function relatorioAtual(forcar = false): Promise<RelatorioConsistencia> {
  if (G.__beonAnalyticsRodando) return G.__beonAnalyticsRodando
  const guardado = forcar ? null : ultimoRelatorio()
  // Vale o guardado se é recente E veio depois da última leitura do Jira (senão confere dados que já mudaram).
  const leituraDoJira = Number(dashboardRawAtualizadoEm() ?? 0)
  if (guardado && Date.now() - Date.parse(guardado.geradoEm) < INTERVALO_MS && Date.parse(guardado.geradoEm) >= leituraDoJira) return guardado
  G.__beonAnalyticsEm = Date.now()
  G.__beonAnalyticsRodando = rodarAgenteAnalitico()
  try { return await G.__beonAnalyticsRodando } finally { G.__beonAnalyticsRodando = null }
}
