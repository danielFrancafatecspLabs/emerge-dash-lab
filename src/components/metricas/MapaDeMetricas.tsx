'use client'

// Mapa de Métricas: um mapa mental com "Métricas" no centro, os grupos em volta e cada métrica numa ponta. Clicar numa
// métrica abre a ficha dela a partir da ponta clicada: o que é, de que dados se compõe, como é calculada e onde aparece.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Database, Info, LayoutGrid, Sigma, X } from 'lucide-react'
import { cx, focusRing } from '@/components/ui'
import { GRUPOS, METRICAS, type GrupoId, type Metrica } from '@/lib/metricas/catalogo'
import type { ValorMetrica } from '@/lib/metricas/valores'

const W = 1240
const LINHA = 36
const VAO = 28
const ESQUERDA: GrupoId[] = ['funil', 'tempo', 'exploracao']
const DIREITA: GrupoId[] = ['conversao', 'capacidade', 'valor', 'qualidade']
const COR = (g: GrupoId) => GRUPOS.find(x => x.id === g)!.cor

interface Ponta { m: Metrica; x: number; y: number }
interface NoGrupo { id: GrupoId; x: number; y: number; lado: 'e' | 'd'; pontas: Ponta[] }

function layout() {
  const coluna = (ids: GrupoId[], lado: 'e' | 'd') => {
    let y = 0
    const nos: NoGrupo[] = ids.map(id => {
      const ms = METRICAS.filter(m => m.grupo === id)
      const topo = y
      const pontas = ms.map((m, k) => ({ m, x: lado === 'e' ? 230 : W - 230, y: topo + k * LINHA + LINHA / 2 }))
      y += ms.length * LINHA + VAO
      return { id, lado, x: lado === 'e' ? 430 : W - 430, y: topo + (ms.length * LINHA) / 2, pontas }
    })
    return { nos, altura: y - VAO }
  }
  const e = coluna(ESQUERDA, 'e'), d = coluna(DIREITA, 'd')
  const H = Math.max(e.altura, d.altura) + 60
  // Centraliza cada coluna na altura do mapa.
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
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={m.nome}>
      <button type="button" aria-label="Fechar" onClick={onFechar}
        className={cx('absolute inset-0 bg-stone-900/40 backdrop-blur-[2px] transition-opacity duration-300', aberto ? 'opacity-100' : 'opacity-0')} />
      <article
        className="relative max-h-[90vh] w-full max-w-[760px] overflow-y-auto rounded-3xl bg-white shadow-2xl"
        style={{
          transformOrigin: `${origem.x}px ${origem.y}px`,
          transform: aberto ? 'scale(1)' : 'scale(0.06)',
          opacity: aberto ? 1 : 0,
          transition: 'transform 420ms cubic-bezier(.16,1,.3,1), opacity 260ms ease-out',
        }}
      >
        <div className="h-2 rounded-t-3xl" style={{ background: cor }} />
        <header className="flex items-start gap-4 px-7 pt-6">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: cor }}>{grupo.nome}</p>
            <h2 className="mt-1 text-[26px] font-bold leading-tight tracking-tight text-beon-ink">{m.nome}</h2>
          </div>
          <button type="button" onClick={onFechar} className={cx('rounded-full p-2 text-beon-muted hover:bg-beon-soft hover:text-beon-ink', focusRing)} aria-label="Fechar">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>

        <div className="mx-7 mt-5 flex flex-wrap items-end gap-x-6 gap-y-2 rounded-2xl px-6 py-5" style={{ background: `${cor}12` }}>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-beon-muted">Hoje</p>
            <p className="mt-1 text-[38px] font-extrabold leading-none tracking-tight tabular-nums" style={{ color: cor }}>{valor?.valor ?? '—'}</p>
          </div>
          <p className="pb-1 text-[13px] text-beon-body">{valor?.legenda ?? (valor ? '' : 'Sem leitura do Jira no momento')}</p>
          {m.melhor && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-beon-ink">
              {m.melhor === 'maior' ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> : <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />}
              Quanto {m.melhor}, melhor
            </span>
          )}
        </div>

        <div className="grid gap-6 px-7 py-6">
          <section>
            <h3 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-beon-muted"><Info className="h-4 w-4" style={{ color: cor }} aria-hidden />O que é</h3>
            <p className="mt-2 text-[16px] leading-relaxed text-beon-ink">{m.oQueE}</p>
          </section>
          <section>
            <h3 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-beon-muted"><Database className="h-4 w-4" style={{ color: cor }} aria-hidden />Como se compõe</h3>
            <ul className="mt-2 grid gap-2">
              {m.composicao.map(c => (
                <li key={c} className="flex items-start gap-2.5 rounded-xl border border-beon-line px-3.5 py-2.5 text-[14px] text-beon-ink">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: cor }} />{c}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-beon-muted"><Sigma className="h-4 w-4" style={{ color: cor }} aria-hidden />Como é calculada</h3>
            <p className="mt-2 rounded-xl border-l-4 bg-stone-50 px-4 py-3 text-[15px] leading-relaxed text-beon-ink" style={{ borderColor: cor }}>{m.calculo}</p>
          </section>
          <section>
            <h3 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-beon-muted"><LayoutGrid className="h-4 w-4" style={{ color: cor }} aria-hidden />Onde aparece</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {m.ondeAparece.map(t => <span key={t} className="rounded-full bg-beon-soft px-3 py-1 text-[13px] font-medium text-beon-ink">{t}</span>)}
            </div>
          </section>
        </div>

        <footer className="flex items-center justify-between border-t border-beon-line px-7 py-3">
          <button type="button" onClick={() => onIr(-1)} className={cx('inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium text-beon-muted hover:bg-beon-soft hover:text-beon-ink', focusRing)}>
            <ChevronLeft className="h-4 w-4" aria-hidden />Anterior
          </button>
          <span className="text-[12px] text-beon-muted">{METRICAS.indexOf(m) + 1} de {METRICAS.length}</span>
          <button type="button" onClick={() => onIr(1)} className={cx('inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium text-beon-muted hover:bg-beon-soft hover:text-beon-ink', focusRing)}>
            Próxima<ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </footer>
      </article>
    </div>
  )
}

export default function MapaDeMetricas({ valores, lidoEm }: { valores: Record<string, ValorMetrica> | null; lidoEm: string | null }) {
  const { H, nos } = useMemo(layout, [])
  const [foco, setFoco] = useState<GrupoId | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const [aberta, setAberta] = useState<{ id: string; origem: { x: number; y: number } } | null>(null)
  const cx0 = W / 2, cy0 = H / 2

  const abrir = (id: string, ev: React.MouseEvent | React.KeyboardEvent) => {
    const r = (ev.currentTarget as Element).getBoundingClientRect()
    // A origem da animação fica no ponto clicado, relativa ao centro da tela (onde a ficha abre).
    setAberta({ id, origem: { x: r.left + r.width / 2 - window.innerWidth / 2 + 380, y: r.top + r.height / 2 - window.innerHeight / 2 + 300 } })
  }
  const ir = useCallback((passo: number) => {
    setAberta(a => {
      if (!a) return a
      const i = METRICAS.findIndex(m => m.id === a.id)
      return { id: METRICAS[(i + passo + METRICAS.length) % METRICAS.length].id, origem: { x: 380, y: 300 } }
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

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-5 sm:px-6">
      <div className="rounded-3xl border border-beon-line bg-white px-5 pb-4 pt-6 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.18em] text-beon-red">BEON LABS · EXPERIMENTAÇÃO</p>
            <h2 className="mt-1 text-[28px] font-bold tracking-tight text-beon-ink">Mapa de Métricas</h2>
            <p className="mt-1 max-w-[680px] text-[14px] text-beon-body">
              Todas as métricas que acompanham os experimentos: o que medem, de que dados se compõem e como são calculadas. Clique numa ponta para abrir a métrica.
            </p>
          </div>
          <p className="text-[12px] text-beon-muted">
            {valores ? `Valores da leitura do Jira${lidoEm ? ` de ${lidoEm}` : ''}` : 'Jira indisponível: o mapa mostra as definições, sem os valores'}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Destacar um grupo">
          {GRUPOS.map(g => (
            <button key={g.id} type="button" onClick={() => setFoco(f => (f === g.id ? null : g.id))} aria-pressed={foco === g.id}
              className={cx('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition-colors', focusRing,
                foco === g.id ? 'text-white' : 'border-beon-line bg-white text-beon-ink hover:bg-beon-soft')}
              style={foco === g.id ? { background: g.cor, borderColor: g.cor } : undefined}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: foco === g.id ? '#fff' : g.cor }} />
              {g.nome}
              <span className={cx('tabular-nums', foco === g.id ? 'text-white/80' : 'text-beon-muted')}>{METRICAS.filter(m => m.grupo === g.id).length}</span>
            </button>
          ))}
        </div>

        <div className="mt-2 overflow-x-auto">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full min-w-[980px]" role="img" aria-label="Mapa das métricas de experimentação">
            <defs>
              <radialGradient id="centroMapa" cx="35%" cy="30%" r="80%">
                <stop offset="0%" stopColor="#E8473B" />
                <stop offset="100%" stopColor="#A3150A" />
              </radialGradient>
            </defs>

            {/* Ligações: centro → grupo → métrica */}
            {nos.map(n => {
              const borda = n.lado === 'e' ? n.x + 88 : n.x - 88
              return (
                <g key={`l-${n.id}`} opacity={apagado(n.id) ? 0.15 : 1} style={{ transition: 'opacity 200ms' }}>
                  <path d={curva(n.lado === 'e' ? cx0 - 92 : cx0 + 92, cy0, borda, n.y)} fill="none" stroke={COR(n.id)} strokeOpacity={0.45} strokeWidth={2.5} />
                  {n.pontas.map(p => (
                    <path key={p.m.id} d={curva(n.lado === 'e' ? n.x - 88 : n.x + 88, n.y, p.x, p.y)} fill="none" stroke={COR(n.id)}
                      strokeOpacity={sobre === p.m.id ? 0.9 : 0.3} strokeWidth={sobre === p.m.id ? 2.2 : 1.4} />
                  ))}
                </g>
              )
            })}

            {/* Centro */}
            <circle cx={cx0} cy={cy0} r={100} fill="#FBE3E3" />
            <circle cx={cx0} cy={cy0} r={86} fill="url(#centroMapa)" />
            <text x={cx0} y={cy0 - 4} textAnchor="middle" fontSize={26} fontWeight={800} fill="#fff">Métricas</text>
            <text x={cx0} y={cy0 + 22} textAnchor="middle" fontSize={12.5} fill="#FDE3E0">{METRICAS.length} métricas · {GRUPOS.length} grupos</text>

            {/* Grupos */}
            {nos.map(n => {
              const g = GRUPOS.find(x => x.id === n.id)!
              return (
                <g key={`g-${n.id}`} opacity={apagado(n.id) ? 0.25 : 1} style={{ cursor: 'pointer', transition: 'opacity 200ms' }}
                  onClick={() => setFoco(f => (f === n.id ? null : n.id))}>
                  <rect x={n.x - 88} y={n.y - 22} width={176} height={44} rx={22} fill={g.cor} />
                  <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="#fff">{g.nome}</text>
                </g>
              )
            })}

            {/* Pontas: uma por métrica */}
            {nos.flatMap(n => n.pontas.map(p => {
              const esq = n.lado === 'e'
              const v = valores?.[p.m.id]
              const ativo = sobre === p.m.id
              return (
                <g key={p.m.id} tabIndex={0} role="button" aria-label={`${p.m.nome}${v ? `: ${v.valor}` : ''}`}
                  opacity={apagado(n.id) ? 0.2 : 1} style={{ cursor: 'pointer', outline: 'none', transition: 'opacity 200ms' }}
                  onMouseEnter={() => setSobre(p.m.id)} onMouseLeave={() => setSobre(null)} onFocus={() => setSobre(p.m.id)} onBlur={() => setSobre(null)}
                  onClick={e => abrir(p.m.id, e)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(p.m.id, e) } }}>
                  <rect x={esq ? 4 : p.x - 14} y={p.y - LINHA / 2 + 2} width={esq ? p.x + 10 : W - p.x + 10} height={LINHA - 4} rx={10}
                    fill={ativo ? `${COR(n.id)}14` : 'transparent'} />
                  <circle cx={p.x} cy={p.y} r={ativo ? 8 : 6} fill="#fff" stroke={COR(n.id)} strokeWidth={ativo ? 3.5 : 2.5} />
                  <text x={esq ? p.x - 16 : p.x + 16} y={p.y - 2} textAnchor={esq ? 'end' : 'start'} fontSize={13} fontWeight={ativo ? 700 : 600} fill="#1C1B1B">{p.m.curto}</text>
                  <text x={esq ? p.x - 16 : p.x + 16} y={p.y + 12} textAnchor={esq ? 'end' : 'start'} fontSize={11.5} fill={COR(n.id)} fontWeight={600}>
                    {v ? (v.valor.length > 30 ? `${v.valor.slice(0, 29)}…` : v.valor) : '—'}
                  </text>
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
