// Valores atuais do Mapa de Métricas, das mesmas contas das outras telas: o funil e as conversões vêm da Weekly/Semanal,
// os tempos e os concluídos do Comparativo (ano atual, contra o mesmo período do ano anterior), a exploração do painel
// da Exploração. Além do número, cada métrica pode trazer a série mês a mês, a variação e a composição.

import {
  MESES, MINIMO_PARA_COMPARAR, criarComparacao, principal, resumir, variacao, type ComparativoDados, type Indicador,
} from '../comparativo/resumo'
import { ehExperimentoConcluido, nomeDeCancelado } from '../concluido'
import type { PainelExploracao } from '../exploracao/painel'
import type { DashboardData, EpicDetail } from '../types'
import type { WeeklyData } from '../weekly'

export interface PontoSerie { rotulo: string; valor: number | null }
export interface ParteValor { rotulo: string; valor: number; texto?: string }

export interface ValorMetrica {
  valor: string
  /** Contexto curto do número (período, base, quebra). */
  legenda?: string
  /** Valor numérico, para ordenar e comparar. */
  numero?: number | null
  /** Mês a mês do ano atual (até o mês corrente). */
  serie?: PontoSerie[]
  /** Unidade da série, para o gráfico da ficha. */
  serieUnidade?: 'dias' | 'itens' | 'reais'
  /** Contra o mesmo período do ano anterior. */
  delta?: { pct: number; melhorou: boolean | null; base: string }
  /** Composição do número (fatias). */
  partes?: ParteValor[]
  /** Percentual de 0 a 100, para o medidor. */
  medidor?: number
  /** Uma frase de leitura do número, escrita a partir dos dados. */
  leitura?: string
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
const rotuloMes = (m: string) => m.charAt(0).toUpperCase() + m.slice(1)

/** Frase da variação: "12% menor que no mesmo período de 2025". */
function fraseDelta(d: ValorMetrica['delta']): string | null {
  if (!d) return null
  if (d.pct === 0) return `igual ao mesmo período de ${d.base}`
  return `${Math.abs(d.pct)}% ${d.pct > 0 ? 'acima' : 'abaixo'} do mesmo período de ${d.base}`
}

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
  const mesAtual = Number(hoje.slice(5, 7))
  const cmp = criarComparacao({ modo: 'anual', id: ano, base: 'ano-anterior', mesmoPeriodo: true, hoje })
  const v: Record<string, ValorMetrica> = {}

  /** Número do ano, série mês a mês e variação contra o mesmo período do ano anterior (regra do Comparativo). */
  const doAno = (id: string) => {
    const ind = comparativo.indicadores.find(i => i.id === id) as Indicador | undefined
    if (!ind) return null
    const r = resumir(ind, cmp.atual), rb = resumir(ind, cmp.base)
    const atual = principal(ind, r), antes = principal(ind, rb)
    const vr = r.n >= MINIMO_PARA_COMPARAR && rb.n >= MINIMO_PARA_COMPARAR ? variacao(ind, antes, atual) : null
    const serie = r.porParte.slice(0, mesAtual).map((valor, k) => ({ rotulo: rotuloMes(MESES[k]), valor }))
    return {
      ind, r, atual, n: r.n, serie,
      serieUnidade: ind.unidade,
      delta: vr ? { pct: vr.pct, melhorou: vr.melhorou, base: cmp.base.inicio.slice(0, 4) } : undefined,
    }
  }

  // ── Funil ──
  const sit = (s: string) => comparativo.experimentos.filter(e => e.situacao === s).length
  const total = weekly.experimentosAprovados
  const qt = { exploracao: sit('exploracao'), andamento: sit('andamento'), validadas: sit('validada'), refutadas: sit('refutada'), cancelados: sit('cancelada') }
  // Entrada de experimentos no portfólio, mês a mês do ano.
  const criadosNoMes = Array.from({ length: mesAtual }, (_, k) => {
    const mm = `${ano}-${String(k + 1).padStart(2, '0')}`
    return { rotulo: rotuloMes(MESES[k]), valor: comparativo.experimentos.filter(e => e.criadoEm?.startsWith(mm)).length }
  })
  const partesFunil: ParteValor[] = [
    { rotulo: 'Exploração', valor: qt.exploracao }, { rotulo: 'Andamento', valor: qt.andamento },
    { rotulo: 'Validadas', valor: qt.validadas }, { rotulo: 'Refutadas', valor: qt.refutadas }, { rotulo: 'Cancelados', valor: qt.cancelados },
  ]
  v.total = {
    valor: num(total), numero: total, legenda: 'experimentos abertos até hoje', partes: partesFunil,
    serie: criadosNoMes, serieUnidade: 'itens',
    leitura: `${criadosNoMes.reduce((s, p) => s + (p.valor ?? 0), 0)} experimentos entraram no portfólio em ${ano}; ${pct(qt.validadas + qt.refutadas, total)}% do total já foi concluído.`,
  }
  const avaliadosAno = criadosNoMes.reduce((s, p) => s + (p.valor ?? 0), 0)
  v.avaliados = {
    valor: num(avaliadosAno), numero: avaliadosAno, legenda: `criados em ${ano}`, serie: criadosNoMes, serieUnidade: 'itens',
    leitura: `${avaliadosAno} experimentos entraram no portfólio em ${ano}.`,
  }
  const fatia = (id: keyof typeof qt, nome: string) => ({
    valor: num(qt[id]), numero: qt[id], legenda: `${pct(qt[id], total)}% do portfólio`, medidor: pct(qt[id], total),
    leitura: `${nome}: ${qt[id]} de ${total} experimentos (${pct(qt[id], total)}% do portfólio).`,
  })
  v.exploracao = fatia('exploracao', 'Em exploração')
  v.andamento = fatia('andamento', 'Em andamento')
  for (const [id, ind] of [['validadas', 'validadas'], ['refutadas', 'refutadas'], ['cancelados', 'cancelados']] as const) {
    const a = doAno(ind)
    v[id] = { ...fatia(id, ({ validadas: 'Hipóteses validadas', refutadas: 'Hipóteses refutadas', cancelados: 'Cancelados' } as const)[id]), serie: a?.serie, serieUnidade: 'itens', delta: a?.delta }
    if (a) v[id].leitura = `${v[id].leitura} Em ${ano}: ${a.n}${a.delta ? `, ${fraseDelta(a.delta)}` : ''}.`
  }

  // ── Tempos ──
  const tempos: [string, string][] = [
    ['leadExploracao', 'Lead time da Exploração'], ['leadExperimentacao', 'Lead time da Experimentação'],
    ['cycleExperimentacao', 'Cycle time da Experimentação'], ['aguardandoPiloto', 'Aguardando piloto'], ['piloto', 'Piloto'],
  ]
  for (const [id, nome] of tempos) {
    const a = doAno(id)
    const d = dias(a?.atual)
    if (!a || !d) continue
    v[id] = {
      valor: d, numero: a.atual, legenda: `mediana em ${ano} · ${a.n} ${a.n === 1 ? 'item' : 'itens'}`,
      serie: a.serie, serieUnidade: 'dias', delta: a.delta,
      leitura: `${nome}: mediana de ${d} em ${ano}, sobre ${a.n} ${a.n === 1 ? 'item' : 'itens'}${a.delta ? ` — ${fraseDelta(a.delta)}` : ''}.`,
    }
  }
  const lead = doAno('leadExperimentacao')
  if (lead?.r.bloqueado) {
    const b = lead.r.bloqueado
    v.tempoBloqueado = {
      valor: `${b.pct}%`, numero: b.pct, medidor: b.pct, legenda: `do lead time da experimentação em ${ano}`,
      leitura: `Em ${ano}, ${b.pct}% do tempo de execução foi bloqueio: em média ${b.media} dias por experimento concluído.`,
    }
  } else if (data.leadTimeJornada?.blockedTimePct) {
    v.tempoBloqueado = { valor: `${data.leadTimeJornada.blockedTimePct}%`, numero: data.leadTimeJornada.blockedTimePct, medidor: data.leadTimeJornada.blockedTimePct, legenda: 'do tempo dos experimentos concluídos' }
  }
  const porte = (letra: string) => data.cycleTimeExperimentacao?.find(c => c.label.includes(letra))
  const portes = ([['Baixa', 'P'], ['Média', 'M'], ['Alta', 'G']] as const)
    .map(([nome, l]) => ({ rotulo: nome, valor: porte(l)?.medianaDias ?? 0, texto: `${porte(l)?.medianaDias ?? '—'} dias` }))
    .filter(p => p.valor > 0)
  if (portes.length) {
    const lento = [...portes].sort((a, b) => b.valor - a.valor)[0]
    v.cyclePorComplexidade = {
      valor: portes.map(p => p.valor).join(' · '), legenda: `dias (mediana) · ${portes.map(p => p.rotulo).join(' · ')}`, partes: portes,
      leitura: `${lento.rotulo} complexidade é a mais longa: mediana de ${lento.valor} dias.`,
    }
  }
  const jornada = data.leadTimeJornada
  if (jornada?.totalDias) {
    v.leadJornada = {
      valor: dias(jornada.totalDias)!, numero: jornada.totalDias, legenda: jornada.bottleneck?.fase ? `gargalo: ${jornada.bottleneck.fase} (${jornada.bottleneck.pct}%)` : undefined,
      partes: jornada.fases.filter(f => f.dias > 0).map(f => ({ rotulo: f.fase, valor: f.dias, texto: `${f.dias} dias` })),
      leitura: jornada.bottleneck?.fase ? `${jornada.bottleneck.fase} é o gargalo da jornada: ${jornada.bottleneck.dias} dias, ${jornada.bottleneck.pct}% do total.` : undefined,
    }
  }

  // ── Exploração ──
  v.oportunidades = {
    valor: num(painel.total), numero: painel.total, legenda: `${painel.comBeneficio} com benefício mapeado`,
    partes: [{ rotulo: 'Em estruturação', valor: painel.emEstruturacao }, { rotulo: 'Direcionadas', valor: painel.direcionadas }],
    leitura: painel.porArea[0] ? `${painel.porArea[0].nome} concentra ${painel.porArea[0].quantidade} das ${painel.total} oportunidades.` : undefined,
  }
  v.emEstruturacao = { valor: num(painel.emEstruturacao), numero: painel.emEstruturacao, legenda: 'iniciativas antes do Gate 1', partes: painel.etapas.map(e => ({ rotulo: `${e.n}. ${e.nome}`, valor: e.quantidade })) }
  v.direcionadas = { valor: num(painel.direcionadas), numero: painel.direcionadas, legenda: 'aguardando o início da execução', partes: painel.porLab.map(l => ({ rotulo: l.nome, valor: l.quantidade })) }

  // ── Conversão ──
  const concluidosTotal = qt.validadas + qt.refutadas
  v.taxaValidacao = {
    valor: `${pct(qt.validadas, concluidosTotal)}%`, numero: pct(qt.validadas, concluidosTotal), medidor: pct(qt.validadas, concluidosTotal),
    legenda: `${qt.validadas} de ${concluidosTotal} concluídos`, partes: [{ rotulo: 'Validadas', valor: qt.validadas }, { rotulo: 'Refutadas', valor: qt.refutadas }],
    leitura: `De cada 10 experimentos concluídos, ${Math.round(pct(qt.validadas, concluidosTotal) / 10)} confirmam a hipótese.`,
  }
  v.conversaoPiloto = { valor: `${weekly.conversaoPiloto}%`, numero: weekly.conversaoPiloto, medidor: weekly.conversaoPiloto, legenda: `${weekly.conversaoPilotoNumerador} experimentos chegaram a piloto` }
  v.conversaoEscala = { valor: `${weekly.conversaoEscala}%`, numero: weekly.conversaoEscala, medidor: weekly.conversaoEscala, legenda: `${weekly.conversaoEscalaNumerador} em escala` }
  v.taxaCancelamento = { valor: `${pct(qt.cancelados, total)}%`, numero: pct(qt.cancelados, total), medidor: pct(qt.cancelados, total), legenda: `${qt.cancelados} de ${total} experimentos` }
  const motivos = weekly.motivosCancelamento ?? []
  if (motivos[0]) {
    const base = motivos.reduce((s, m) => s + m.count, 0) || 1
    v.motivoCancelamento = {
      valor: motivos[0].motivo, legenda: `${motivos[0].count} cancelados (${pct(motivos[0].count, base)}%)`,
      partes: motivos.slice(0, 5).map(m => ({ rotulo: m.motivo, valor: m.count })),
      leitura: `${motivos[0].motivo} responde por ${pct(motivos[0].count, base)}% dos cancelamentos com motivo registrado.`,
    }
  }

  // ── Capacidade ──
  const concl = doAno('concluidos')
  if (concl) {
    v.concluidos = { valor: num(concl.n), numero: concl.n, legenda: `em ${ano}`, serie: concl.serie, serieUnidade: 'itens', delta: concl.delta }
    const vazao = concl.n / Math.max(1, mesAtual)
    v.vazao = {
      valor: umaCasa(vazao), numero: vazao, legenda: `por mês em ${ano}`, serie: concl.serie, serieUnidade: 'itens', delta: concl.delta,
      leitura: `${concl.n} experimentos concluídos em ${mesAtual} ${mesAtual === 1 ? 'mês' : 'meses'}: ${umaCasa(vazao)} por mês${concl.delta ? `, ${fraseDelta(concl.delta)}` : ''}.`,
    }
  }
  const concluidos = data.allEpics.filter(ehExperimentoConcluido)
  const porComplexidade = (['Baixa', 'Média', 'Alta'] as const).map(p => ({ rotulo: p, valor: concluidos.filter(e => porteDe(e.complexidade) === p).length }))
  const semPorte = concluidos.length - porComplexidade.reduce((s, p) => s + p.valor, 0)
  v.concluidosPorComplexidade = {
    valor: porComplexidade.map(p => p.valor).join(' · '), legenda: `Baixa · Média · Alta${semPorte ? ` (${semPorte} sem complexidade)` : ''}`, partes: porComplexidade,
    leitura: `${[...porComplexidade].sort((a, b) => b.valor - a.valor)[0].rotulo} complexidade é a maior parte das entregas.`,
  }

  // ── Valor ──
  const beneficioInd = doAno('beneficio')
  v.beneficio = {
    valor: reais(weekly.beneficioConsiderado), numero: weekly.beneficioConsiderado, legenda: 'exploração, andamento e validadas',
    serie: beneficioInd?.serie, serieUnidade: 'reais',
  }
  const conciliacao = comparativo.indicadores.find(i => i.id === 'beneficio')?.conciliacao
  if (conciliacao) v.beneficioValidadas = { valor: reais(conciliacao.total), numero: conciliacao.total, legenda: `${conciliacao.n} hipóteses validadas`, medidor: pct(conciliacao.total, weekly.beneficioConsiderado) }
  const ativos = data.allEpics.filter(e => !cancelado(e))
  const comCusto = ativos.filter(e => e.custoEstimado && e.custoEstimado > 0)
  const custo = comCusto.reduce((s, e) => s + (e.custoEstimado ?? 0), 0)
  v.custo = { valor: reais(custo), numero: custo, legenda: `${comCusto.length} experimentos com custo preenchido`, medidor: pct(comCusto.length, ativos.length) }
  const beneficioComCusto = comCusto.reduce((s, e) => s + (e.beneficioQuantitativo ?? 0), 0)
  if (custo > 0) {
    v.roi = {
      valor: `${umaCasa(beneficioComCusto / custo)}x`, numero: beneficioComCusto / custo, legenda: `sobre ${comCusto.length} experimentos com custo`,
      leitura: `Cada R$ 1 de custo estimado traz R$ ${umaCasa(beneficioComCusto / custo)} de benefício potencial.`,
    }
  }

  // ── Qualidade do dado ──
  v.semBeneficio = { valor: `${weekly.semBeneficio.pct}%`, numero: weekly.semBeneficio.pct, medidor: weekly.semBeneficio.pct, legenda: `${weekly.semBeneficio.count} de ${weekly.semBeneficio.base} experimentos` }
  v.semSponsor = { valor: `${weekly.semSponsor.pct}%`, numero: weekly.semSponsor.pct, medidor: weekly.semSponsor.pct, legenda: `${weekly.semSponsor.count} de ${weekly.semSponsor.base} experimentos` }
  const semComplexidade = ativos.filter(e => !porteDe(e.complexidade)).length
  v.semComplexidade = { valor: `${pct(semComplexidade, ativos.length)}%`, numero: pct(semComplexidade, ativos.length), medidor: pct(semComplexidade, ativos.length), legenda: `${semComplexidade} de ${ativos.length} experimentos` }

  return v
}
