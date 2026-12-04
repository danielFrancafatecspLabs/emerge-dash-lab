// Valores atuais do Mapa de Métricas, das mesmas contas das outras telas: o funil e as conversões vêm da Weekly/Semanal,
// os tempos e os concluídos do Comparativo (ano atual), a exploração do painel da Exploração.

import { janelaDe, principal, resumir, type ComparativoDados } from '../comparativo/resumo'
import { ehExperimentoConcluido, nomeDeCancelado } from '../concluido'
import type { PainelExploracao } from '../exploracao/painel'
import type { DashboardData, EpicDetail } from '../types'
import type { WeeklyData } from '../weekly'

export interface ValorMetrica {
  valor: string
  /** Contexto curto do número (período, base, quebra). */
  legenda?: string
}

const num = (n: number) => n.toLocaleString('pt-BR')
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
const dias = (n: number | null | undefined) => (n === null || n === undefined ? null : `${num(Math.round(n))} dias`)
const umaCasa = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function reais(v: number): string {
  if (v >= 1_000_000) return `R$ ${umaCasa(v / 1_000_000)} mi`
  if (v >= 1_000) return `R$ ${num(Math.round(v / 1_000))} mil`
  return `R$ ${num(Math.round(v))}`
}

/** Baixa, Média ou Alta, pelo valor do campo Complexidade (aceita P, M, G). */
export function porteDe(c: string | null | undefined): 'Baixa' | 'Média' | 'Alta' | null {
  const n = (c ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
  if (n === 'p' || n.startsWith('baixa')) return 'Baixa'
  if (n === 'm' || n.startsWith('media')) return 'Média'
  if (n === 'g' || n.startsWith('alta')) return 'Alta'
  return null
}

const cancelado = (e: EpicDetail) => nomeDeCancelado(e.status?.name) || e.status?.id === '10015'

export function valoresDasMetricas(o: {
  data: DashboardData
  weekly: WeeklyData
  comparativo: ComparativoDados
  painel: PainelExploracao
  hoje?: string
}): Record<string, ValorMetrica> {
  const { data, weekly, comparativo, painel } = o
  const hoje = o.hoje ?? comparativo.hoje
  const ano = hoje.slice(0, 4)
  const janela = janelaDe(ano)
  const v: Record<string, ValorMetrica> = {}

  // Funil
  const sit = (s: string) => comparativo.experimentos.filter(e => e.situacao === s).length
  const total = weekly.experimentosAprovados
  const validadas = sit('validada'), refutadas = sit('refutada'), cancelados = sit('cancelada')
  v.total = { valor: num(total), legenda: 'experimentos abertos até hoje' }
  v.exploracao = { valor: num(sit('exploracao')), legenda: `${pct(sit('exploracao'), total)}% do portfólio` }
  v.andamento = { valor: num(sit('andamento')), legenda: `${pct(sit('andamento'), total)}% do portfólio` }
  v.validadas = { valor: num(validadas), legenda: `${pct(validadas, total)}% do portfólio` }
  v.refutadas = { valor: num(refutadas), legenda: `${pct(refutadas, total)}% do portfólio` }
  v.cancelados = { valor: num(cancelados), legenda: `${pct(cancelados, total)}% do portfólio` }

  // Tempos e concluídos do ano (mesma conta do Comparativo)
  const ind = (id: string) => comparativo.indicadores.find(i => i.id === id)
  const doAno = (id: string) => {
    const i = ind(id)
    if (!i) return null
    const r = resumir(i, janela)
    return { valor: principal(i, r), n: r.n, r }
  }
  for (const id of ['leadExploracao', 'leadExperimentacao', 'cycleExperimentacao', 'aguardandoPiloto', 'piloto']) {
    const x = doAno(id)
    const d = dias(x?.valor)
    if (x && d) v[id] = { valor: d, legenda: `mediana em ${ano} · ${x.n} ${x.n === 1 ? 'item' : 'itens'}` }
  }
  const lead = doAno('leadExperimentacao')
  if (lead?.r.bloqueado) v.tempoBloqueado = { valor: `${lead.r.bloqueado.pct}%`, legenda: `do lead time da experimentação em ${ano}` }
  else if (data.leadTimeJornada?.blockedTimePct) v.tempoBloqueado = { valor: `${data.leadTimeJornada.blockedTimePct}%`, legenda: 'do tempo dos experimentos concluídos' }

  const porte = (letra: string) => data.cycleTimeExperimentacao?.find(c => c.label.includes(letra))
  const portes = [['Baixa', 'P'], ['Média', 'M'], ['Alta', 'G']]
    .map(([nome, l]) => [nome, porte(l)?.medianaDias] as const).filter(([, d]) => d)
  if (portes.length) v.cyclePorComplexidade = { valor: portes.map(([, d]) => `${d}`).join(' · ') + ' dias', legenda: portes.map(([n]) => n).join(' · ') + ' (mediana)' }
  if (data.leadTimeJornada?.totalDias) {
    const g = data.leadTimeJornada.bottleneck
    v.leadJornada = { valor: dias(data.leadTimeJornada.totalDias)!, legenda: g?.fase ? `gargalo: ${g.fase} (${g.pct}%)` : undefined }
  }

  // Exploração
  v.oportunidades = { valor: num(painel.total), legenda: `${painel.comBeneficio} com benefício mapeado` }
  v.emEstruturacao = { valor: num(painel.emEstruturacao), legenda: 'iniciativas antes do Gate 1' }
  v.direcionadas = { valor: num(painel.direcionadas), legenda: 'aguardando o início da execução' }

  // Conversão
  v.taxaValidacao = { valor: `${pct(validadas, validadas + refutadas)}%`, legenda: `${validadas} de ${validadas + refutadas} concluídos` }
  v.conversaoPiloto = { valor: `${weekly.conversaoPiloto}%`, legenda: `${weekly.conversaoPilotoNumerador} em piloto ou escala` }
  v.conversaoEscala = { valor: `${weekly.conversaoEscala}%`, legenda: `${weekly.conversaoEscalaNumerador} em escala` }
  v.taxaCancelamento = { valor: `${pct(cancelados, total)}%`, legenda: `${cancelados} de ${total} experimentos` }
  const motivo = weekly.motivosCancelamento?.[0]
  if (motivo) v.motivoCancelamento = { valor: motivo.motivo, legenda: `${motivo.count} cancelados (${pct(motivo.count, cancelados || motivo.count)}%)` }

  // Capacidade
  const concl = doAno('concluidos')
  if (concl) {
    const meses = Number(hoje.slice(5, 7))
    v.concluidos = { valor: num(concl.n), legenda: `em ${ano}` }
    v.vazao = { valor: umaCasa(concl.n / Math.max(1, meses)), legenda: `por mês em ${ano} (${concl.n} em ${meses} ${meses === 1 ? 'mês' : 'meses'})` }
  }
  const concluidos = data.allEpics.filter(ehExperimentoConcluido)
  const porComplexidade = ['Baixa', 'Média', 'Alta'].map(p => concluidos.filter(e => porteDe(e.complexidade) === p).length)
  v.concluidosPorComplexidade = {
    valor: porComplexidade.join(' · '),
    legenda: `Baixa · Média · Alta (${concluidos.length - porComplexidade.reduce((s, n) => s + n, 0)} sem complexidade)`,
  }

  // Valor
  v.beneficio = { valor: reais(weekly.beneficioConsiderado), legenda: 'exploração, andamento e validadas' }
  const beneficioValidadas = ind('beneficio')?.conciliacao
  if (beneficioValidadas) v.beneficioValidadas = { valor: reais(beneficioValidadas.total), legenda: `${beneficioValidadas.n} hipóteses validadas` }
  const ativos = data.allEpics.filter(e => !cancelado(e))
  const comCusto = ativos.filter(e => e.custoEstimado && e.custoEstimado > 0)
  const custo = comCusto.reduce((s, e) => s + (e.custoEstimado ?? 0), 0)
  v.custo = { valor: reais(custo), legenda: `${comCusto.length} experimentos com custo preenchido` }
  const beneficioComCusto = comCusto.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0)
  if (custo > 0) v.roi = { valor: `${umaCasa(beneficioComCusto / custo)}x`, legenda: `sobre ${comCusto.length} experimentos com custo` }

  // Qualidade do dado
  v.semBeneficio = { valor: `${weekly.semBeneficio.pct}%`, legenda: `${weekly.semBeneficio.count} de ${weekly.semBeneficio.base} experimentos` }
  v.semSponsor = { valor: `${weekly.semSponsor.pct}%`, legenda: `${weekly.semSponsor.count} de ${weekly.semSponsor.base} experimentos` }
  const semComplexidade = ativos.filter(e => !porteDe(e.complexidade)).length
  v.semComplexidade = { valor: `${pct(semComplexidade, ativos.length)}%`, legenda: `${semComplexidade} de ${ativos.length} experimentos` }

  return v
}
