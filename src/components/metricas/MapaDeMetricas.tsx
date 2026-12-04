'use client'

// Mapa de Métricas: "Métricas" no centro (um anel com a composição real do portfólio), os grupos em volta e cada métrica
// numa ponta, com o valor, a série do ano e a variação. Clicar numa métrica abre a ficha a partir da ponta clicada: o
// número, o gráfico mês a mês ou a composição, a leitura, a fórmula, de que dados se compõe e onde aparece.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Database, Info, LayoutGrid, Sparkles, X } from 'lucide-react'
import { cx, focusRing } from '@/components/ui'
import { DESTAQUES, FORMULAS, GRUPOS, METRICAS, type GrupoId, type Metrica } from '@/lib/metricas/catalogo'
import type { ParteValor, PontoSerie, ValorMetrica } from '@/lib/metricas/valores'

const TINTA = '#16181D'
const APAGADO = '#6B6F78'
const LINHA_COR = '#E7E8EC'
const W = 1320
const LINHA = 54
const VAO = 26
const CARD_W = 268
const ESQUERDA: GrupoId[] = ['funil', 'tempo', 'exploracao']
const DIREITA: GrupoId[] = ['conversao', 'capacidade', 'valor', 'qualidade']
const COR = (g: GrupoId) => GRUPOS.find(x => x.id === g)!.cor
const FUNIL_CORES = ['#D9772B', '#E08A8A', '#C0282D', '#B9BBC3', '#6B0E0E']

type Valores = Record<string, ValorMetrica> | null

// ── Gráficos pequenos ─────────────────────────────────────────────────────────

function Sparkline({ serie, cor, w = 64, h = 20 }: { serie: PontoSerie[]; cor: string; w?: number; h?: number }) {
  const pts = serie.map((p, i) => ({ i, v: p.valor })).filter((p): p is { i: number; v: number } => p.v !== null)
  if (pts.length < 2) return null
  const max = Math.max(...pts.map(p => p.v)), min = Math.min(...pts.map(p => p.v))
  const x = (i: number) => (i / Math.max(1, serie.length - 1)) * w
  const y = (v: number) => h - 2 - ((v - min) / (max - min || 1)) * (h - 4)
  const d = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const ult = pts[pts.length - 1]
  return (
    <g>
      <path d={`${d} L${x(ult.i)},${h} L${x(pts[0].i)},${h} Z`} fill={cor} opacity={0.1} />
      <path d={d} fill="none" stroke={cor} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(ult.i)} cy={y(ult.v)} r={2.4} fill={cor} />
    </g>
  )
}

function BarraEmpilhada({ partes, cores, w = 64, h = 7 }: { partes: ParteValor[]; cores: string[]; w?: number; h?: number }) {
  const total = partes.reduce((s, p) => s + p.valor, 0)
  if (!total) return null
  let x = 0
  return (
    <g>
      {partes.map((p, k) => {
        const lw = (p.valor / total) * w
        const r = <rect key={p.rotulo} x={x} y={0} width={Math.max(0, lw - 1)} height={h} rx={1.5} fill={cores[k % cores.length]} />
        x += lw
        return r
      })}
    </g>
  )
}

function Medidor({ valor, cor, w = 64, h = 6 }: { valor: number; cor: string; w?: number; h?: number }) {
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} rx={h / 2} fill="#EEF0F3" />
      <rect x={0} y={0} width={Math.max(h, (Math.min(100, valor) / 100) * w)} height={h} rx={h / 2} fill={cor} />
    </g>
  )
}

const tons = (cor: string) => [cor, `${cor}B3`, `${cor}80`, `${cor}55`, `${cor}33`]

/** O gráfico pequeno de cada ponta: série, composição ou medidor, nessa ordem de preferência. */
function MiniGrafico({ v, cor, x, y, alinhar }: { v?: ValorMetrica; cor: string; x: number; y: number; alinhar: 'e' | 'd' }) {
  if (!v) return null
  const w = 64
  const tx = alinhar === 'e' ? x - w : x
  if (v.serie && v.serie.filter(p => p.valor !== null).length >= 2) return <g transform={`translate(${tx},${y - 10})`}><Sparkline serie={v.serie} cor={cor} /></g>
  if (v.partes && v.partes.length > 1) return <g transform={`translate(${tx},${y - 3})`}><BarraEmpilhada partes={v.partes} cores={tons(cor)} /></g>
  if (v.medidor !== undefined) return <g transform={`translate(${tx},${y - 3})`}><Medidor valor={v.medidor} cor={cor} /></g>
  return null
}

function Delta({ d, compacto }: { d?: ValorMetrica['delta']; compacto?: boolean }) {
  if (!d) return null
  const cor = d.melhorou === null ? APAGADO : d.melhorou ? '#1E8E3E' : '#C62828'
  const Icone = d.pct >= 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cx('inline-flex items-center gap-0.5 rounded-full font-semibold tabular-nums', compacto ? 'px-1.5 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[12.5px]')}
      style={{ color: cor, background: `${cor}14` }}>
      <Icone className={compacto ? 'h-3 w-3' : 'h-3.5 w-3.5'} aria-hidden />{Math.abs(d.pct)}%{!compacto && <span className="font-medium opacity-80">&nbsp;vs {d.base}</span>}
    </span>
  )
}

// ── Ficha (a métrica aberta) ───────────────────────────────────────────────────

const formatar = (valor: number, unidade?: ValorMetrica['serieUnidade']) =>
  unidade === 'reais' ? (valor >= 1e6 ? `${(valor / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : `${Math.round(valor / 1e3)} mil`) : valor.toLocaleString('pt-BR')

function BarrasDoAno({ serie, cor, unidade }: { serie: PontoSerie[]; cor: string; unidade?: ValorMetrica['serieUnidade'] }) {
  const max = Math.max(1, ...serie.map(p => p.valor ?? 0))
  const ultimo = serie.reduce((k, p, i) => (p.valor !== null ? i : k), -1)
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-beon-muted">Mês a mês{unidade === 'dias' ? ' · mediana em dias' : unidade === 'reais' ? ' · R$' : ''}</p>
      <div className="mt-3 flex h-[148px] items-end gap-1.5">
        {serie.map((p, i) => (
          <div key={p.rotulo} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10.5px] font-semibold tabular-nums" style={{ color: i === ultimo ? cor : APAGADO }}>{p.valor === null ? '' : formatar(p.valor, unidade)}</span>
            <div className="w-full rounded-t-md" style={{ height: `${p.valor === null ? 2 : Math.max(3, (p.valor / max) * 112)}px`, background: p.valor === null ? LINHA_COR : cor, opacity: i === ultimo ? 1 : 0.38 }} />
            <span className="text-[10.5px] text-beon-muted">{p.rotulo}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Composicao({ partes, cor }: { partes: ParteValor[]; cor: string }) {
  const max = Math.max(1, ...partes.map(p => p.valor))
  const total = partes.reduce((s, p) => s + p.valor, 0)
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-beon-muted">Composição</p>
      <ul className="mt-3 space-y-2.5">
        {partes.map((p, k) => (
          <li key={p.rotulo}>
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="truncate text-beon-ink">{p.rotulo}</span>
              <span className="shrink-0 font-semibold tabular-nums text-beon-ink">{p.texto ?? p.valor.toLocaleString('pt-BR')}
                {!p.texto && total > 0 && <span className="ml-1.5 font-normal text-beon-muted">{Math.round((p.valor / total) * 100)}%</span>}</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-[#EEF0F3]">
              <div className="h-2 rounded-full" style={{ width: `${Math.max(2, (p.valor / max) * 100)}%`, background: tons(cor)[Math.min(k, 4)] }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function MedidorGrande({ valor, cor }: { valor: number; cor: string }) {
  const r = 58, c = 2 * Math.PI * r
  return (
    <div className="flex h-full flex-col items-center justify-center">
      <svg width={150} height={150} viewBox="0 0 150 150" aria-hidden>
        <circle cx={75} cy={75} r={r} fill="none" stroke="#EEF0F3" strokeWidth={14} />
        <circle cx={75} cy={75} r={r} fill="none" stroke={cor} strokeWidth={14} strokeLinecap="round"
          strokeDasharray={`${(Math.min(100, valor) / 100) * c} ${c}`} transform="rotate(-90 75 75)" />
        <text x={75} y={82} textAnchor="middle" fontSize={26} fontWeight={800} fill={TINTA}>{valor}%</text>
      </svg>
    </div>
  )
}

function Ficha({ m, valor, origem, onFechar, onIr }: {
  m: Metrica; valor?: ValorMetrica; origem: { x: number; y: number }; onFechar: () => void; onIr: (passo: number) => void
}) {
  const [aberto, setAberto] = useState(false)
  useEffect(() => {
    setAberto(false)
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setAberto(true)))
    return () => cancelAnimationFrame(id)
  }, [m.id])
  const grupo = GRUPOS.find(g => g.id === m.grupo)!
  const cor = grupo.cor
  const temSerie = !!valor?.serie && valor.serie.filter(p => p.valor !== null).length >= 2
  const grafico = temSerie ? <BarrasDoAno serie={valor!.serie!} cor={cor} unidade={valor!.serieUnidade} />
    : valor?.partes && valor.partes.length > 1 ? <Composicao partes={valor.partes} cor={cor} />
      : valor?.medidor !== undefined ? <MedidorGrande valor={valor.medidor} cor={cor} /> : null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={m.nome}>
      <button type="button" aria-label="Fechar" onClick={onFechar}
        className={cx('absolute inset-0 bg-[#0E1014]/55 backdrop-blur-[3px] transition-opacity duration-300', aberto ? 'opacity-100' : 'opacity-0')} />
      <article className="relative max-h-[92vh] w-full max-w-[900px] overflow-y-auto rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(10,12,20,0.45)]"
        style={{
          transformOrigin: `${origem.x}px ${origem.y}px`, transform: aberto ? 'scale(1)' : 'scale(0.05)', opacity: aberto ? 1 : 0,
          transition: 'transform 480ms cubic-bezier(.16,1,.3,1), opacity 260ms ease-out',
        }}>
        {/* Cabeçalho com o número */}
        <div className="relative overflow-hidden px-8 pb-6 pt-7" style={{ background: `linear-gradient(135deg, ${cor}14 0%, #ffffff 70%)` }}>
          <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: cor }} />
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: cor }}>
                <span className="h-2 w-2 rounded-full" style={{ background: cor }} />{grupo.nome}
                <span className="font-medium normal-case tracking-normal text-beon-muted">· {grupo.pergunta}</span>
              </p>
              <h2 className="mt-1.5 text-[28px] font-bold leading-tight tracking-tight" style={{ color: TINTA }}>{m.nome}</h2>
            </div>
            <button type="button" onClick={onFechar} className={cx('rounded-full p-2 text-beon-muted hover:bg-white hover:text-beon-ink', focusRing)} aria-label="Fechar">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-[1fr_1.15fr]">
            <div className="flex flex-col justify-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-beon-muted">Hoje</p>
              <p className="mt-1 text-[52px] font-extrabold leading-[1.02] tracking-tight tabular-nums" style={{ color: cor }}>{valor?.valor ?? '—'}</p>
              <p className="mt-1.5 text-[13.5px] text-beon-body">{valor?.legenda ?? 'Sem leitura do Jira no momento'}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Delta d={valor?.delta} />
                {m.melhor && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-beon-line bg-white px-2.5 py-1 text-[12px] font-semibold text-beon-ink">
                    {m.melhor === 'maior' ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> : <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />}
                    Quanto {m.melhor}, melhor
                  </span>
                )}
              </div>
            </div>
            {grafico && <div className="rounded-2xl border border-beon-line bg-white/80 p-4">{grafico}</div>}
          </div>
        </div>

        {valor?.leitura && (
          <p className="mx-8 mt-5 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-[14.5px] leading-relaxed" style={{ background: `${cor}0F`, color: TINTA }}>
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: cor }} aria-hidden /><span><b className="font-semibold">Leitura: </b>{valor.leitura}</span>
          </p>
        )}

        <div className="grid gap-6 px-8 py-6 md:grid-cols-2">
          <section className="md:col-span-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-beon-muted">Fórmula</h3>
            <p className="mt-2 rounded-2xl px-5 py-4 font-mono text-[15px] leading-relaxed text-white" style={{ background: TINTA }}>
              <span style={{ color: cor === '#6B0E0E' ? '#F1A7A0' : cor }}>{m.curto}</span> <span className="text-white/50">=</span> {FORMULAS[m.id] ?? m.calculo}
            </p>
          </section>
          <section>
            <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-beon-muted"><Info className="h-4 w-4" style={{ color: cor }} aria-hidden />O que é</h3>
            <p className="mt-2 text-[15px] leading-relaxed" style={{ color: TINTA }}>{m.oQueE}</p>
            <h3 className="mt-5 text-[11px] font-bold uppercase tracking-[0.16em] text-beon-muted">Como é calculada</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-beon-body">{m.calculo}</p>
          </section>
          <section>
            <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-beon-muted"><Database className="h-4 w-4" style={{ color: cor }} aria-hidden />Como se compõe</h3>
            <ul className="mt-2 space-y-2">
              {m.composicao.map(c => (
                <li key={c} className="flex items-start gap-2.5 rounded-xl border border-beon-line px-3.5 py-2.5 text-[13.5px]" style={{ color: TINTA }}>
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: cor }} />{c}
                </li>
              ))}
            </ul>
            <h3 className="mt-5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-beon-muted"><LayoutGrid className="h-4 w-4" style={{ color: cor }} aria-hidden />Onde aparece</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {m.ondeAparece.map(t => <span key={t} className="rounded-full bg-[#F3F4F6] px-3 py-1 text-[12.5px] font-medium" style={{ color: TINTA }}>{t}</span>)}
            </div>
          </section>
        </div>

        <footer className="flex items-center justify-between border-t border-beon-line px-8 py-3">
          <button type="button" onClick={() => onIr(-1)} className={cx('inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium text-beon-muted hover:bg-beon-soft hover:text-beon-ink', focusRing)}>
            <ChevronLeft className="h-4 w-4" aria-hidden />Anterior
          </button>
          <span className="text-[12px] tabular-nums text-beon-muted">{METRICAS.indexOf(m) + 1} / {METRICAS.length} · use ← → e Esc</span>
          <button type="button" onClick={() => onIr(1)} className={cx('inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium text-beon-muted hover:bg-beon-soft hover:text-beon-ink', focusRing)}>
            Próxima<ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </footer>
      </article>
    </div>
  )
}

// ── Faixa de destaques ─────────────────────────────────────────────────────────

function Destaques({ valores, abrir }: { valores: Valores; abrir: (id: string, e: React.MouseEvent) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {DESTAQUES.map(id => {
        const m = METRICAS.find(x => x.id === id)!
        const v = valores?.[id]
        const cor = COR(m.grupo)
        return (
          <button key={id} type="button" onClick={e => abrir(id, e)}
            className={cx('group relative overflow-hidden rounded-2xl border border-beon-line bg-white px-4 pb-3.5 pt-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-14px_rgba(20,20,30,0.35)]', focusRing)}>
            <span className="absolute inset-y-0 left-0 w-1" style={{ background: cor }} />
            <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.14em] text-beon-muted" title={m.nome}>{m.curto}</p>
            <div className="mt-1.5 flex items-end justify-between gap-2">
              <p className="text-[28px] font-extrabold leading-none tracking-tight tabular-nums" style={{ color: TINTA }}>{v?.valor ?? '—'}</p>
              <svg width={72} height={26} className="shrink-0" aria-hidden>
                {v?.serie ? <g transform="translate(4,3)"><Sparkline serie={v.serie} cor={cor} w={64} h={20} /></g>
                  : v?.partes ? <g transform="translate(4,10)"><BarraEmpilhada partes={v.partes} cores={m.id === 'total' ? FUNIL_CORES : tons(cor)} /></g>
                    : v?.medidor !== undefined ? <g transform="translate(4,10)"><Medidor valor={v.medidor} cor={cor} /></g> : null}
              </svg>
            </div>
            <div className="mt-2 flex min-h-5 items-center justify-between gap-2">
              <p className="truncate text-[11.5px] text-beon-muted">{v?.legenda ?? ''}</p>
              <Delta d={v?.delta} compacto />
            </div>
          </button>
        )
      })}
    </div>
  )
}

// ── Mapa ───────────────────────────────────────────────────────────────────────

interface Ponta { m: Metrica; x: number; y: number }
interface NoGrupo { id: GrupoId; x: number; y: number; lado: 'e' | 'd'; pontas: Ponta[] }

function layout() {
  const coluna = (ids: GrupoId[], lado: 'e' | 'd') => {
    let y = 0
    const nos: NoGrupo[] = ids.map(id => {
      const ms = METRICAS.filter(m => m.grupo === id)
      const topo = y
      const pontas = ms.map((m, k) => ({ m, x: lado === 'e' ? 20 + CARD_W : W - 20 - CARD_W, y: topo + k * LINHA + LINHA / 2 }))
      y += ms.length * LINHA + VAO
      return { id, lado, x: lado === 'e' ? 440 : W - 440, y: topo + (ms.length * LINHA) / 2, pontas }
    })
    return { nos, altura: y - VAO }
  }
  const e = coluna(ESQUERDA, 'e'), d = coluna(DIREITA, 'd')
  const H = Math.max(e.altura, d.altura) + 40
  const ajustar = (c: { nos: NoGrupo[]; altura: number }) => {
    const dy = (H - c.altura) / 2
    return c.nos.map(n => ({ ...n, y: n.y + dy, pontas: n.pontas.map(p => ({ ...p, y: p.y + dy })) }))
  }
  return { H, nos: [...ajustar(e), ...ajustar(d)] }
}

const curva = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2
  return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`
}

function Rosca({ cx, cy, partes }: { cx: number; cy: number; partes: ParteValor[] | undefined }) {
  const r = 104, esp = 14
  const total = partes?.reduce((s, p) => s + p.valor, 0) ?? 0
  if (!partes || !total) return <circle cx={cx} cy={cy} r={r} fill="none" stroke="#EEF0F3" strokeWidth={esp} />
  const c = 2 * Math.PI * r, vao = 3
  let acc = 0
  return (
    <g transform={`rotate(-90 ${cx} ${cy})`}>
      {partes.map((p, k) => {
        const len = (p.valor / total) * c
        const el = <circle key={p.rotulo} cx={cx} cy={cy} r={r} fill="none" stroke={FUNIL_CORES[k]} strokeWidth={esp}
          strokeDasharray={`${Math.max(0, len - vao)} ${c}`} strokeDashoffset={-acc}><title>{`${p.rotulo}: ${p.valor}`}</title></circle>
        acc += len
        return el
      })}
    </g>
  )
}

export default function MapaDeMetricas({ valores, lidoEm }: { valores: Valores; lidoEm: string | null }) {
  const { H, nos } = useMemo(layout, [])
  const [foco, setFoco] = useState<GrupoId | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const [aberta, setAberta] = useState<{ id: string; origem: { x: number; y: number } } | null>(null)
  const cx0 = W / 2, cy0 = H / 2

  const abrir = (id: string, ev: React.MouseEvent | React.KeyboardEvent) => {
    const r = (ev.currentTarget as Element).getBoundingClientRect()
    // Origem da animação no ponto clicado, relativa ao canto da ficha (que abre centralizada, com 900 px de largura).
    const largura = Math.min(900, window.innerWidth - 32)
    setAberta({ id, origem: { x: r.left + r.width / 2 - (window.innerWidth - largura) / 2, y: r.top + r.height / 2 - window.innerHeight * 0.08 } })
  }
  const ir = useCallback((passo: number) => {
    setAberta(a => {
      if (!a) return a
      const i = METRICAS.findIndex(m => m.id === a.id)
      return { id: METRICAS[(i + passo + METRICAS.length) % METRICAS.length].id, origem: { x: 450, y: 320 } }
    })
  }, [])
  useEffect(() => {
    if (!aberta) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberta(null)
      if (e.key === 'ArrowRight') ir(1)
      if (e.key === 'ArrowLeft') ir(-1)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aberta, ir])

  const apagado = (g: GrupoId) => foco !== null && foco !== g
  const metricaAberta = aberta ? METRICAS.find(m => m.id === aberta.id)! : null
  const funil = valores?.total?.partes
  const comValor = valores ? METRICAS.filter(m => valores[m.id]).length : 0

  return (
    <div className="mx-auto w-full max-w-[1480px] px-4 py-5 sm:px-6">
      <div className="relative overflow-hidden rounded-[28px] border border-beon-line bg-white">
        {/* Grade de pontos: o "papel" do mapa */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.55]" style={{ backgroundImage: 'radial-gradient(#E3E5EA 1px, transparent 1px)', backgroundSize: '22px 22px' }} />

        <div className="relative px-6 pb-2 pt-7 sm:px-9">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold tracking-[0.2em] text-beon-red">BEON LABS · INTELIGÊNCIA DE EXPERIMENTAÇÃO</p>
              <h2 className="mt-1.5 text-[34px] font-bold leading-none tracking-tight" style={{ color: TINTA }}>Mapa de Métricas</h2>
              <p className="mt-2.5 max-w-[640px] text-[14px] leading-relaxed text-beon-body">
                Cada métrica que acompanha os experimentos, com o valor de hoje, a tendência do ano e a regra do cálculo. Clique numa métrica para abrir.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-beon-line bg-white px-3.5 py-1.5 text-[12px] text-beon-body">
              <span className={cx('h-2 w-2 rounded-full', valores ? 'bg-[#1E8E3E]' : 'bg-stone-400')} />
              {valores ? <>Jira · {lidoEm} · <b className="font-semibold text-beon-ink">{comValor}/{METRICAS.length}</b> métricas com valor</> : 'Jira indisponível: mostrando as definições'}
            </div>
          </div>

          <div className="mt-6"><Destaques valores={valores} abrir={abrir} /></div>

          <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Destacar uma dimensão">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.14em] text-beon-muted">Dimensões</span>
            {GRUPOS.map(g => (
              <button key={g.id} type="button" onClick={() => setFoco(f => (f === g.id ? null : g.id))} aria-pressed={foco === g.id}
                className={cx('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition-colors', focusRing,
                  foco === g.id ? 'text-white' : 'border-beon-line bg-white text-beon-ink hover:bg-beon-soft')}
                style={foco === g.id ? { background: g.cor, borderColor: g.cor } : undefined}>
                <span className="h-2 w-2 rounded-full" style={{ background: foco === g.id ? '#fff' : g.cor }} />
                {g.nome}
                <span className={cx('tabular-nums', foco === g.id ? 'text-white/80' : 'text-beon-muted')}>{METRICAS.filter(m => m.grupo === g.id).length}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="relative overflow-x-auto px-2 pb-6">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full min-w-[1040px]" role="img" aria-label="Mapa das métricas de experimentação">
            <defs>
              <radialGradient id="mapaCentro" cx="38%" cy="32%" r="78%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#F7F3F2" />
              </radialGradient>
              <filter id="mapaSombra" x="-20%" y="-20%" width="140%" height="160%">
                <feDropShadow dx="0" dy="3" stdDeviation="5" floodColor="#141820" floodOpacity="0.08" />
              </filter>
              {GRUPOS.map(g => (
                <linearGradient key={g.id} id={`lig-${g.id}`} x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stopColor="#C0282D" stopOpacity={0.55} />
                  <stop offset="100%" stopColor={g.cor} stopOpacity={0.75} />
                </linearGradient>
              ))}
            </defs>

            {/* Anéis de fundo */}
            {[150, 250, 360].map(r => <circle key={r} cx={cx0} cy={cy0} r={r} fill="none" stroke="#E7E8EC" strokeDasharray="2 6" />)}

            {/* Ligações */}
            {nos.map(n => {
              const esq = n.lado === 'e'
              return (
                <g key={`l-${n.id}`} opacity={apagado(n.id) ? 0.12 : 1} style={{ transition: 'opacity 220ms' }}>
                  <path d={curva(esq ? n.x + 86 : n.x - 86, n.y, esq ? cx0 - 122 : cx0 + 122, cy0)} fill="none" stroke={`url(#lig-${n.id})`} strokeWidth={3} strokeLinecap="round"
                    transform={esq ? undefined : `translate(0,0)`} />
                  {n.pontas.map(p => (
                    <path key={p.m.id} d={curva(esq ? n.x - 86 : n.x + 86, n.y, p.x, p.y)} fill="none" stroke={COR(n.id)}
                      strokeOpacity={sobre === p.m.id ? 0.95 : 0.28} strokeWidth={sobre === p.m.id ? 2 : 1.2} />
                  ))}
                </g>
              )
            })}

            {/* Centro: o portfólio */}
            <circle cx={cx0} cy={cy0} r={124} fill="url(#mapaCentro)" filter="url(#mapaSombra)" />
            <Rosca cx={cx0} cy={cy0} partes={funil} />
            <text x={cx0} y={cy0 - 38} textAnchor="middle" fontSize={11.5} fontWeight={800} letterSpacing={3} fill="#C0282D">MÉTRICAS</text>
            <text x={cx0} y={cy0 + 12} textAnchor="middle" fontSize={46} fontWeight={800} fill={TINTA}>{valores?.total?.valor ?? METRICAS.length}</text>
            <text x={cx0} y={cy0 + 34} textAnchor="middle" fontSize={12.5} fill={APAGADO}>{valores?.total ? 'experimentos no portfólio' : 'métricas'}</text>
            <text x={cx0} y={cy0 + 54} textAnchor="middle" fontSize={11} fill={APAGADO}>{METRICAS.length} métricas · {GRUPOS.length} dimensões</text>
            {funil && (
              <g transform={`translate(${cx0 - 104},${cy0 + 152})`}>
                {funil.map((p, k) => (
                  <g key={p.rotulo} transform={`translate(${(k % 2) * 118},${Math.floor(k / 2) * 19})`}>
                    <circle cx={5} cy={-4} r={4.5} fill={FUNIL_CORES[k]} />
                    <text x={14} y={0} fontSize={11.5} fill={APAGADO}>{p.rotulo} <tspan fontWeight={700} fill={TINTA}>{p.valor}</tspan></text>
                  </g>
                ))}
              </g>
            )}

            {/* Dimensões */}
            {nos.map(n => {
              const g = GRUPOS.find(x => x.id === n.id)!
              const qtd = METRICAS.filter(m => m.grupo === n.id).length
              return (
                <g key={`g-${n.id}`} opacity={apagado(n.id) ? 0.25 : 1} style={{ cursor: 'pointer', transition: 'opacity 220ms' }}
                  onClick={() => setFoco(f => (f === n.id ? null : n.id))}>
                  <rect x={n.x - 86} y={n.y - 21} width={172} height={42} rx={21} fill="#fff" stroke={g.cor} strokeWidth={1.6} filter="url(#mapaSombra)" />
                  <circle cx={n.x - 64} cy={n.y} r={11} fill={g.cor} />
                  <text x={n.x - 64} y={n.y + 4} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff">{qtd}</text>
                  <text x={n.x - 46} y={n.y + 4.5} fontSize={13.5} fontWeight={700} fill={TINTA}>{g.nome.length > 15 ? g.nome.replace(' e resultado', '') : g.nome}</text>
                </g>
              )
            })}

            {/* Métricas */}
            {nos.flatMap(n => n.pontas.map(p => {
              const esq = n.lado === 'e'
              const v = valores?.[p.m.id]
              const ativo = sobre === p.m.id
              const cor = COR(n.id)
              const x0 = esq ? p.x - CARD_W : p.x
              const limite = v && (v.serie || v.partes || v.medidor !== undefined) ? 17 : 26
              const valorTxt = v ? (v.valor.length > limite ? `${v.valor.slice(0, limite - 1).trimEnd()}…` : v.valor) : '—'
              return (
                <g key={p.m.id} tabIndex={0} role="button" aria-label={`${p.m.nome}${v ? `: ${v.valor}` : ''}`}
                  opacity={apagado(n.id) ? 0.18 : 1} style={{ cursor: 'pointer', outline: 'none', transition: 'opacity 220ms' }}
                  onMouseEnter={() => setSobre(p.m.id)} onMouseLeave={() => setSobre(null)} onFocus={() => setSobre(p.m.id)} onBlur={() => setSobre(null)}
                  onClick={e => abrir(p.m.id, e)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(p.m.id, e) } }}>
                  <rect x={x0} y={p.y - LINHA / 2 + 4} width={CARD_W} height={LINHA - 8} rx={12} fill="#fff"
                    stroke={ativo ? cor : '#ECEDF0'} strokeWidth={ativo ? 1.6 : 1} filter={ativo ? 'url(#mapaSombra)' : undefined} />
                  <rect x={esq ? x0 : x0 + CARD_W - 3} y={p.y - LINHA / 2 + 10} width={3} height={LINHA - 20} rx={1.5} fill={cor} />
                  <text x={esq ? x0 + 14 : x0 + 16} y={p.y - 3} fontSize={11.5} fontWeight={600} fill={APAGADO}>{p.m.curto}</text>
                  <text x={esq ? x0 + 14 : x0 + 16} y={p.y + 15} fontSize={16} fontWeight={800} fill={TINTA}>{valorTxt}</text>
                  {v?.delta && (
                    <text x={esq ? x0 + CARD_W - 86 : x0 + CARD_W - 76} y={p.y + 15} textAnchor="end" fontSize={11} fontWeight={700}
                      fill={v.delta.melhorou === null ? APAGADO : v.delta.melhorou ? '#1E8E3E' : '#C62828'}>
                      {v.delta.pct >= 0 ? '▲' : '▼'}{Math.abs(v.delta.pct)}%
                    </text>
                  )}
                  <MiniGrafico v={v} cor={cor} x={esq ? x0 + CARD_W - 14 : x0 + CARD_W - 74} y={p.y + 2} alinhar={esq ? 'e' : 'd'} />
                  <circle cx={p.x} cy={p.y} r={ativo ? 5.5 : 4} fill={cor} stroke="#fff" strokeWidth={2} />
                </g>
              )
            }))}
          </svg>
        </div>
      </div>

      {metricaAberta && aberta && (
        <Ficha m={metricaAberta} valor={valores?.[metricaAberta.id]} origem={aberta.origem} onFechar={() => setAberta(null)} onIr={ir} />
      )}
    </div>
  )
}
