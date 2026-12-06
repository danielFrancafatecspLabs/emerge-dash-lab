'use client'

// Indicadores · Visão do CDO: o portfólio de inovação em uma tela, para comitê. Quatro números, o funil da
// estratégia (Radar → Exploração → Experimentação → Piloto → Escala, com os gates), onde está o valor
// (direcionadores), quem conduz (áreas do CDO) e a saúde do portfólio. O detalhe só aparece no clique.

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { AlertTriangle, ArrowUpRight, ExternalLink, Telescope, TimerOff, TrendingUp, type LucideIcon } from 'lucide-react'
import { cx, focusRing } from '@/components/ui'
import { formatarValor } from '@/lib/portfolio/filtros'
import { DIRECIONADORES, ETAPAS, type EtapaId, type FunilInovacao as Funil, type ResumoDaEtapa } from '@/lib/indicadores/funil'
import type { MetaCategoria } from '@/lib/types'
import type { VisaoCdo } from '@/lib/indicadores/areas'

const CARTAO = 'rounded-[24px] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04),0_0_0_1px_rgba(28,25,23,0.06)]'
const n = (v: number) => v.toLocaleString('pt-BR')
const reais = (v: number) => (v ? formatarValor(v) : 'R$ —')
const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`)
const ORDEM: EtapaId[] = ['radar', 'exploracao', 'experimentacao', 'piloto', 'escala']
const NOME: Record<EtapaId, string> = { radar: 'Radar', exploracao: 'Exploração', experimentacao: 'Experimentação', piloto: 'Piloto', escala: 'Escala' }

function Titulo({ eyebrow, titulo, children }: { eyebrow: string; titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-beon-red">{eyebrow}</p>
        <h3 className="mt-0.5 text-[18px] font-extrabold tracking-tight text-beon-ink">{titulo}</h3>
      </div>
      {children}
    </div>
  )
}

// ── Números do comitê ─────────────────────────────────────────────────────────────────────────────────────────────

function Numeros({ f }: { f: Funil }) {
  const escala = f.etapas.find(e => e.id === 'escala')!
  const itens = [
    { valor: n(f.total.iniciativasAtivas), rotulo: 'iniciativas ativas', nota: `${n(f.total.experimentosAtivos)} experimentos em curso` },
    { valor: reais(f.total.beneficio), rotulo: 'de benefício potencial', nota: 'experimentos não cancelados' },
    { valor: n(f.total.diretorias), rotulo: 'diretorias atendidas', nota: `${n(f.total.sponsors)} sponsors` },
    { valor: n(escala.iniciativas), rotulo: 'soluções em escala', nota: escala.beneficio ? `${reais(escala.beneficio)} em operação` : 'gerando valor na operação' },
  ]
  return (
    <div className={cx(CARTAO, 'grid grid-cols-2 lg:grid-cols-4')}>
      {itens.map((i, k) => (
        <div key={i.rotulo} className={cx('px-6 py-6 sm:px-8', k > 0 && 'lg:border-l', k % 2 === 1 && 'border-l', k > 1 && 'border-t lg:border-t-0', 'border-beon-line/80')}>
          <p className={cx('text-[40px] font-extrabold leading-none tracking-[-0.03em] tabular-nums sm:text-[48px]', k === 0 ? 'text-beon-red' : 'text-beon-ink')}>{i.valor}</p>
          <p className="mt-2 text-[14px] font-semibold text-beon-ink">{i.rotulo}</p>
          <p className="mt-0.5 text-[12px] text-beon-muted">{i.nota}</p>
        </div>
      ))}
    </div>
  )
}

// ── O funil ───────────────────────────────────────────────────────────────────────────────────────────────────────

const W = 1000
const H = 210
/** Afunilamento fixo da forma (o número de cada etapa carrega o dado; a forma comunica a esteira). */
const TAPER = [1, 0.86, 0.73, 0.61, 0.5, 0.42]

function FunilVisual({ f, v, area, aberta, onEtapa }: { f: Funil; v: VisaoCdo; area: string; aberta: EtapaId | null; onEtapa: (id: EtapaId) => void }) {
  const etapas = ORDEM.map(id => f.etapas.find(e => e.id === id)!)
  const passo = W / etapas.length
  const gap = 5
  const gates = f.gates
  // Áreas por etapa (estratificação), só na visão de todas as áreas.
  const areasComDados = v.areas.filter(a => a.funil.total.iniciativasAtivas)
  return (
    <section className={cx(CARTAO, 'p-6 sm:p-8')} aria-labelledby="t-funil">
      <Titulo eyebrow="Esteira de inovação" titulo="Onde está cada iniciativa">
        <p className="text-[12px] text-beon-muted">Clique numa etapa para ver as iniciativas</p>
      </Titulo>

      <div className="relative mt-8">
        {/* Gates, nas passagens entre as etapas */}
        <div className="pointer-events-none absolute inset-x-0 -top-5 z-10 hidden sm:block">
          {gates.map(g => {
            const i = ORDEM.indexOf(ETAPAS.find(d => d.gate?.numero === g.numero)!.id)
            return (
              <span key={g.numero} className="absolute -translate-x-1/2 rounded-full bg-beon-ink px-2.5 py-1 text-[11px] font-bold text-white shadow-[0_6px_16px_-8px_rgba(28,25,23,0.8)]"
                style={{ left: `${((i + 1) / etapas.length) * 100}%` }} title={g.pergunta}>
                Gate {g.numero} · {pct(g.taxa)}
              </span>
            )
          })}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Funil de inovação por etapa">
          <defs>
            {etapas.map(e => {
              const cor = ETAPAS.find(d => d.id === e.id)!.cor
              return (
                <linearGradient key={e.id} id={`g-${e.id}`} x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0%" stopColor={cor} stopOpacity="0.92" />
                  <stop offset="100%" stopColor={cor} />
                </linearGradient>
              )
            })}
          </defs>
          {etapas.map((e, i) => {
            const x0 = i * passo + gap / 2
            const x1 = (i + 1) * passo - gap / 2
            const h0 = H * TAPER[i]
            const h1 = H * TAPER[i + 1]
            const y = (h: number) => (H - h) / 2
            const ativa = aberta === e.id
            return (
              <g key={e.id} className="cursor-pointer" onClick={() => onEtapa(e.id)} role="button" aria-label={`${NOME[e.id]}: ${e.iniciativas} iniciativas`}>
                <path d={`M${x0},${y(h0)} L${x1},${y(h1)} L${x1},${H - y(h1)} L${x0},${H - y(h0)} Z`} fill={`url(#g-${e.id})`}
                  opacity={aberta && !ativa ? 0.45 : 1} className="transition-opacity duration-200 hover:opacity-90" />
                <text x={(x0 + x1) / 2} y={H / 2 - 6} textAnchor="middle" dominantBaseline="middle" fill="#fff"
                  style={{ fontSize: 46, fontWeight: 800, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>{e.iniciativas}</text>
                <text x={(x0 + x1) / 2} y={H / 2 + 28} textAnchor="middle" dominantBaseline="middle" fill="#fff" fillOpacity="0.85"
                  style={{ fontSize: 13, fontWeight: 600 }}>{e.iniciativas === 1 ? 'iniciativa' : 'iniciativas'}</text>
              </g>
            )
          })}
        </svg>

        <div className="mt-4 grid grid-cols-5 gap-2">
          {etapas.map(e => {
            const def = ETAPAS.find(d => d.id === e.id)!
            const ativa = aberta === e.id
            return (
              <button key={e.id} type="button" onClick={() => onEtapa(e.id)} aria-pressed={ativa}
                className={cx('min-w-0 rounded-2xl px-2 py-2 text-center transition-colors', ativa ? 'bg-stone-100' : 'hover:bg-stone-50', focusRing)}>
                <span className="flex items-center justify-center gap-1.5 text-[13.5px] font-bold text-beon-ink">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: def.cor }} aria-hidden />{NOME[e.id]}
                </span>
                <span className="mt-0.5 block text-[15px] font-bold tabular-nums text-beon-ink">{reais(e.beneficio)}</span>
                <span className="block truncate text-[11px] text-beon-muted">{e.id === 'radar' ? 'Entradas' : def.dono}</span>
                {area === 'todas' && e.iniciativas > 0 && (
                  <span className="mx-auto mt-2 flex h-1.5 max-w-[150px] overflow-hidden rounded-full bg-stone-100" aria-hidden>
                    {areasComDados.map(a => {
                      const q = a.funil.etapas.find(x => x.id === e.id)!.iniciativas
                      return q ? <span key={a.id} style={{ width: `${(q / e.iniciativas) * 100}%`, background: a.cor }} /> : null
                    })}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {area === 'todas' && (
        <p className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-beon-line/70 pt-4 text-[11.5px] text-beon-muted">
          <span className="font-semibold text-beon-body">Áreas em cada etapa:</span>
          {areasComDados.map(a => <span key={a.id} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: a.cor }} />{a.nome}</span>)}
        </p>
      )}
    </section>
  )
}

// ── Onde está o valor ─────────────────────────────────────────────────────────────────────────────────────────────

function Valor({ f }: { f: Funil }) {
  const total = f.direcionadores.reduce((s, d) => s + d.beneficio, 0)
  return (
    <section className={cx(CARTAO, 'flex flex-col p-6 sm:p-7')}>
      <Titulo eyebrow="Direcionadores estratégicos" titulo="Onde está o valor" />
      <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-stone-100">
        {DIRECIONADORES.map(d => {
          const v = f.direcionadores.find(x => x.id === d.id)!.beneficio
          return <span key={d.id} style={{ width: `${total ? (v / total) * 100 : 0}%`, background: d.cor }} />
        })}
      </div>
      <div className="mt-5 grid flex-1 grid-cols-3 gap-4">
        {DIRECIONADORES.map(d => {
          const v = f.direcionadores.find(x => x.id === d.id)!
          return (
            <div key={d.id} className="min-w-0">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-beon-body"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: d.cor }} />{d.nome}</p>
              <p className="mt-1.5 text-[30px] font-extrabold leading-none tracking-[-0.02em] tabular-nums text-beon-ink">{pct(total ? v.beneficio / total : null)}</p>
              <p className="mt-1.5 text-[13px] font-semibold tabular-nums text-beon-ink">{reais(v.beneficio)}</p>
              <p className="text-[11.5px] text-beon-muted">{n(v.iniciativas)} iniciativas</p>
            </div>
          )
        })}
      </div>
      <div className="mt-6 border-t border-beon-line/70 pt-5">
        <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-beon-muted">Valor ao longo da esteira</p>
        <ul className="mt-3 space-y-2">
          {ORDEM.map(id => {
            const e = f.etapas.find(x => x.id === id)!
            const maior = Math.max(1, ...f.etapas.map(x => x.beneficio))
            const cor = ETAPAS.find(d => d.id === id)!.cor
            return (
              <li key={id} className="grid grid-cols-[110px_minmax(0,1fr)_84px] items-center gap-3 text-[12.5px]">
                <span className="font-medium text-beon-body">{NOME[id]}</span>
                <span className="h-2 overflow-hidden rounded-full bg-stone-100"><span className="block h-full rounded-full" style={{ width: `${(e.beneficio / maior) * 100}%`, background: cor }} /></span>
                <span className="text-right font-semibold tabular-nums text-beon-ink">{reais(e.beneficio)}</span>
              </li>
            )
          })}
        </ul>
      </div>
      {f.semDirecionador > 0 && <p className="mt-4 text-[11.5px] text-beon-muted">{n(f.semDirecionador)} iniciativas ainda sem direcionador definido (sem experimento classificado).</p>}
    </section>
  )
}

// ── Quem conduz ───────────────────────────────────────────────────────────────────────────────────────────────────

function QuemConduz({ v, area, onArea }: { v: VisaoCdo; area: string; onArea: (id: string) => void }) {
  const maior = Math.max(1, ...v.areas.map(a => a.funil.total.iniciativasAtivas))
  const total = v.geral.total.iniciativasAtivas || 1
  const linhas = v.areas.filter(a => a.cdo || a.funil.total.iniciativasAtivas)
  return (
    <section className={cx(CARTAO, 'p-6 sm:p-7')}>
      <Titulo eyebrow="Áreas do CDO" titulo="Quem conduz o portfólio" />
      <ul className="mt-4 space-y-1">
        {linhas.map(a => {
          const q = a.funil.total.iniciativasAtivas
          const ativa = area === a.id
          return (
            <li key={a.id}>
              <button type="button" onClick={() => onArea(ativa ? 'todas' : a.id)} disabled={!q} aria-pressed={ativa}
                className={cx('grid w-full grid-cols-[minmax(0,140px)_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors', focusRing,
                  ativa ? 'bg-stone-100' : 'enabled:hover:bg-stone-50')}>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: q ? a.cor : '#D6D3D1' }} />
                  <span className={cx('truncate text-[13px] font-semibold', q ? 'text-beon-ink' : 'text-beon-muted')}>{a.nome}</span>
                </span>
                {q ? (
                  <span className="h-2.5 overflow-hidden rounded-full bg-stone-100"><span className="block h-full rounded-full" style={{ width: `${(q / maior) * 100}%`, background: a.cor }} /></span>
                ) : <span className="text-[11.5px] italic text-beon-muted">sem registro no Jira</span>}
                <span className="w-[170px] whitespace-nowrap text-right text-[12.5px] tabular-nums">
                  {q ? <><b className="font-bold text-beon-ink">{n(q)}</b><span className="text-beon-muted"> · {Math.round((q / total) * 100)}% · {reais(a.funil.total.beneficio)}</span></> : <span className="text-beon-muted">—</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ── Saúde do portfólio ────────────────────────────────────────────────────────────────────────────────────────────

function Saude({ f, sinais }: { f: Funil; sinais: { total: number; ultimos90: number } | null }) {
  const g = f.governanca
  const itens: { icone: LucideIcon; valor: string; rotulo: string; nota: string; alerta?: boolean }[] = [
    { icone: TrendingUp, valor: g.retornoPorReal ? `${g.retornoPorReal.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×` : '—', rotulo: 'retorno potencial', nota: `benefício sobre ${reais(g.custoEstimado)} de custo estimado` },
    { icone: AlertTriangle, valor: n(g.bloqueadas), rotulo: 'iniciativas com bloqueio', nota: g.beneficioEmRisco ? `${reais(g.beneficioEmRisco)} em risco` : 'nenhum valor em risco', alerta: g.bloqueadas > 0 },
    { icone: TimerOff, valor: n(g.paradasHaMaisDe90), rotulo: 'sem movimento há +90 dias', nota: `${pct(f.total.iniciativasAtivas ? g.atualizadasNoMes / f.total.iniciativasAtivas : null)} atualizadas no último mês`, alerta: g.paradasHaMaisDe90 > 0 },
    { icone: Telescope, valor: sinais ? n(sinais.total) : '—', rotulo: 'sinais de futuro em observação', nota: sinais ? `${n(sinais.ultimos90)} nos últimos 90 dias` : 'Strategic Foresight' },
  ]
  return (
    <section className={cx(CARTAO, 'p-6 sm:p-7')}>
      <Titulo eyebrow="Governança" titulo="Saúde do portfólio">
        <Link href="/ft" className={cx('inline-flex items-center gap-1 text-[12px] font-semibold text-beon-red hover:underline', focusRing)}>Catálogo de Sinais<ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></Link>
      </Titulo>
      <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        {itens.map(i => (
          <div key={i.rotulo} className="flex items-start gap-3">
            <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', i.alerta ? 'bg-amber-50 text-amber-700' : 'bg-stone-100 text-beon-ink')}><i.icone className="h-[18px] w-[18px]" aria-hidden /></span>
            <span className="min-w-0">
              <span className="block text-[26px] font-extrabold leading-none tracking-[-0.02em] tabular-nums text-beon-ink">{i.valor}</span>
              <span className="mt-1 block text-[12.5px] font-semibold text-beon-body">{i.rotulo}</span>
              <span className="block text-[11.5px] text-beon-muted">{i.nota}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

// ── Lista (no clique) ─────────────────────────────────────────────────────────────────────────────────────────────

function ListaDaEtapa({ e, jiraUrl }: { e: ResumoDaEtapa; jiraUrl: string | null }) {
  const def = ETAPAS.find(d => d.id === e.id)!
  const nomeDir = (id: MetaCategoria | null) => DIRECIONADORES.find(d => d.id === id)
  return (
    <section className={cx(CARTAO, 'overflow-hidden')} aria-label={`Iniciativas em ${def.nome}`}>
      <header className="flex flex-wrap items-center gap-3 border-b border-beon-line px-5 py-3.5">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: def.cor }} />
        <p className="text-[14px] font-bold text-beon-ink">{def.nome} <span className="font-medium text-beon-muted">· {n(e.iniciativas)} iniciativas · {e.beneficio ? reais(e.beneficio) : 'R$ —'}</span></p>
        <p className="ml-auto text-[12px] text-beon-muted">{def.objetivo}</p>
      </header>
      {e.itens.length === 0 ? <p className="px-5 py-6 text-center text-[13px] text-beon-muted">Nenhuma iniciativa nesta etapa agora.</p> : (
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full min-w-[860px] text-left text-[12.5px]">
            <thead className="sticky top-0 bg-white text-[10.5px] font-bold uppercase tracking-[0.06em] text-beon-muted">
              <tr className="border-b border-beon-line">
                <th className="px-5 py-2.5">Iniciativa</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Direcionador</th>
                <th className="px-3 py-2.5">Área</th><th className="px-3 py-2.5">Sponsor</th><th className="px-3 py-2.5">Diretoria</th>
                <th className="px-3 py-2.5 text-right">Exp.</th><th className="px-5 py-2.5 text-right">Benefício</th>
              </tr>
            </thead>
            <tbody>
              {e.itens.map(i => {
                const d = nomeDir(i.direcionador)
                return (
                  <tr key={i.key} className="border-b border-beon-line/60 last:border-0 hover:bg-stone-50">
                    <td className="max-w-[320px] px-5 py-2.5">
                      <span className="flex items-center gap-2">
                        {jiraUrl ? (
                          <a href={`${jiraUrl}/browse/${i.key}`} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-semibold tabular-nums text-beon-muted hover:text-beon-red">{i.key}<ExternalLink className="h-3 w-3" aria-hidden /></a>
                        ) : <span className="shrink-0 text-[11.5px] font-semibold tabular-nums text-beon-muted">{i.key}</span>}
                        <span className="truncate font-semibold text-beon-ink" title={i.nome}>{i.nome}</span>
                        {i.bloqueado && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-label="Com bloqueio" />}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-beon-body">{i.status}</td>
                    <td className="px-3 py-2.5">{d ? <span className="inline-flex items-center gap-1.5 font-medium text-beon-body"><span className="h-2 w-2 rounded-full" style={{ background: d.cor }} />{d.nome}</span> : <span className="text-beon-muted">—</span>}</td>
                    <td className="px-3 py-2.5 text-beon-body">{i.area ?? '—'}</td>
                    <td className="px-3 py-2.5 text-beon-body">{i.sponsor ?? '—'}</td>
                    <td className="max-w-[180px] truncate px-3 py-2.5 text-beon-body">{i.diretoria ?? '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-beon-body">{i.experimentos}</td>
                    <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-beon-ink">{i.beneficio ? reais(i.beneficio) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

// ── Página ───────────────────────────────────────────────────────────────────────────────────────────────────────

export default function FunilInovacao({ visao, sinais, lidoEm, jiraUrl }: {
  visao: VisaoCdo
  sinais: { total: number; ultimos90: number } | null
  lidoEm: string
  jiraUrl: string | null
}) {
  const [area, setArea] = useState('todas')
  const [aberta, setAberta] = useState<EtapaId | null>(null)
  const areaAtual = visao.areas.find(a => a.id === area) ?? null
  const f: Funil = areaAtual?.funil ?? visao.geral
  const escolherArea = (id: string) => { setArea(id); setAberta(null) }
  const opcoes = [{ id: 'todas', nome: 'Todas as áreas', cor: '' }, ...visao.areas.filter(a => a.funil.total.iniciativasAtivas)]

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-5 px-4 py-7 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-beon-red">Visão do CDO · {lidoEm}</p>
          <h2 className="mt-1 text-[30px] font-extrabold leading-tight tracking-tight text-beon-ink sm:text-[36px]">
            Portfólio de Inovação{areaAtual ? <span className="text-beon-muted"> · {areaAtual.nome}</span> : null}<span className="text-beon-red">.</span>
          </h2>
        </div>
        <label className="flex items-center gap-2 text-[12.5px] font-medium text-beon-muted">
          Área
          <select value={area} onChange={e => escolherArea(e.target.value)}
            className={cx('h-10 rounded-full border-0 bg-white pl-4 pr-9 text-[13.5px] font-semibold text-beon-ink shadow-[0_0_0_1px_rgba(28,25,23,0.1)]', focusRing)}>
            {opcoes.map(o => <option key={o.id} value={o.id}>{o.nome}</option>)}
          </select>
        </label>
      </header>

      <Numeros f={f} />
      <FunilVisual f={f} v={visao} area={area} aberta={aberta} onEtapa={id => setAberta(a => (a === id ? null : id))} />
      {aberta && <ListaDaEtapa e={f.etapas.find(e => e.id === aberta)!} jiraUrl={jiraUrl} />}

      <div className="grid gap-5 lg:grid-cols-2">
        <Valor f={f} />
        <QuemConduz v={visao} area={area} onArea={escolherArea} />
      </div>
      <Saude f={f} sinais={sinais} />

      <p className="px-1 text-[11px] leading-relaxed text-beon-muted">
        Fonte: Jira (board de Ideação e de Experimentação). Etapa pelo status da iniciativa; área pelo Lab Responsável; direcionador pela meta dos experimentos.
        Gates: das iniciativas que chegaram à etapa, quantas já passaram. Canceladas ({n(f.canceladas)}) ficam fora do funil.
      </p>
    </div>
  )
}
