'use client'

// Indicadores · Visão do CDO: o portfólio de inovação em uma página (cabe numa tela, para comitê), com drill-down em
// tudo: cada número, etapa, gate, direcionador, área e sinal de saúde abre o painel com as iniciativas por trás dele.

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, ArrowUpRight, ExternalLink, Search, Telescope, TimerOff, X, type LucideIcon } from 'lucide-react'
import { cx, focusRing } from '@/components/ui'
import { formatarValor } from '@/lib/portfolio/filtros'
import { DIRECIONADORES, ETAPAS, type EtapaId, type FunilInovacao as Funil, type ItemDoFunil } from '@/lib/indicadores/funil'
import type { AreaDoFunil, VisaoCdo } from '@/lib/indicadores/areas'
import type { MetaCategoria } from '@/lib/types'

const CARTAO = 'rounded-[22px] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04),0_0_0_1px_rgba(28,25,23,0.06)]'
const n = (v: number) => v.toLocaleString('pt-BR')
const reais = (v: number) => (v ? formatarValor(v) : 'R$ —')
const pct = (v: number | null) => (v === null || !Number.isFinite(v) ? '—' : `${Math.round(v * 100)}%`)
const ORDEM: EtapaId[] = ['radar', 'exploracao', 'experimentacao', 'piloto', 'escala']
const NOME: Record<EtapaId, string> = { radar: 'Radar', exploracao: 'Exploração', experimentacao: 'Experimentação', piloto: 'Piloto', escala: 'Escala' }
const COR_ETAPA = Object.fromEntries(ETAPAS.map(e => [e.id, e.cor])) as Record<EtapaId, string>
const dir = (id: MetaCategoria | null) => DIRECIONADORES.find(d => d.id === id) ?? null

/** O que o painel de drill-down mostra. */
interface Drill {
  eyebrow: string
  titulo: string
  descricao?: string
  itens: ItemDoFunil[]
  agrupar?: 'diretoria' | 'etapa'
  acao?: { rotulo: string; onClick: () => void }
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-beon-red">{children}</p>
}

/** Cabeçalho de card: rótulo, título e uma ação discreta à direita. */
function Topo({ eyebrow, titulo, children }: { eyebrow: string; titulo: string; children?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h3 className="mt-0.5 truncate text-[15.5px] font-extrabold tracking-tight text-beon-ink">{titulo}</h3>
      </div>
      {children}
    </div>
  )
}

const clicavel = cx('group relative text-left transition-colors', focusRing)
const Seta = () => <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-beon-muted opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />

// ── Números ───────────────────────────────────────────────────────────────────────────────────────────────────────

function Numeros({ f, todos, abrir }: { f: Funil; todos: ItemDoFunil[]; abrir: (d: Drill) => void }) {
  const escala = f.etapas.find(e => e.id === 'escala')!
  const g = f.governanca
  const kpis = [
    {
      valor: n(f.total.iniciativasAtivas), rotulo: 'Iniciativas ativas', nota: `${n(f.total.experimentosAtivos)} experimentos em curso`, destaque: true,
      drill: { eyebrow: 'Portfólio', titulo: 'Iniciativas ativas', descricao: 'Todas as iniciativas no funil, por etapa.', itens: todos, agrupar: 'etapa' as const },
    },
    {
      valor: reais(f.total.beneficio), rotulo: 'Benefício potencial', nota: 'experimentos não cancelados',
      drill: { eyebrow: 'Portfólio', titulo: 'Benefício potencial', descricao: 'Iniciativas da maior para a menor em benefício.', itens: todos.filter(i => i.beneficio > 0) },
    },
    {
      valor: n(f.total.diretorias), rotulo: 'Diretorias atendidas', nota: `${n(f.total.sponsors)} sponsors`,
      drill: { eyebrow: 'Portfólio', titulo: 'Diretorias atendidas', descricao: 'Iniciativas agrupadas pela diretoria atendida.', itens: todos, agrupar: 'diretoria' as const },
    },
    {
      valor: n(escala.iniciativas), rotulo: 'Soluções em escala', nota: escala.beneficio ? `${reais(escala.beneficio)} em operação` : 'gerando valor na operação',
      drill: { eyebrow: 'Escala', titulo: 'Soluções em escala', descricao: 'Iniciativas em Escala ou Finalizadas.', itens: escala.itens },
    },
    {
      valor: g.retornoPorReal ? `${g.retornoPorReal.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×` : '—', rotulo: 'Retorno potencial', nota: `sobre ${reais(g.custoEstimado)} de custo estimado`,
      drill: { eyebrow: 'Governança', titulo: 'Retorno potencial', descricao: 'Iniciativas com custo estimado e benefício preenchidos.', itens: todos.filter(i => i.custo > 0 && i.beneficio > 0) },
    },
  ]
  return (
    <div className={cx(CARTAO, 'grid grid-cols-2 overflow-hidden md:grid-cols-5')}>
      {kpis.map((k, i) => (
        <button key={k.rotulo} type="button" onClick={() => abrir(k.drill)}
          className={cx(clicavel, 'px-5 py-4 hover:bg-stone-50', i > 0 && 'md:border-l md:border-beon-line/70', i % 2 === 1 && 'max-md:border-l max-md:border-beon-line/70', i > 1 && 'max-md:border-t max-md:border-beon-line/70')}>
          <span className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-beon-muted">{k.rotulo}</span><Seta />
          </span>
          <span className={cx('mt-1.5 block text-[32px] font-extrabold leading-none tracking-[-0.03em] tabular-nums', k.destaque ? 'text-beon-red' : 'text-beon-ink')}>{k.valor}</span>
          <span className="mt-1.5 block truncate text-[11.5px] text-beon-muted">{k.nota}</span>
        </button>
      ))}
    </div>
  )
}

// ── Funil ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const W = 1000
const H = 178
const TAPER = [1, 0.86, 0.73, 0.61, 0.5, 0.42]

function Esteira({ f, v, area, abrir }: { f: Funil; v: VisaoCdo; area: string; abrir: (d: Drill) => void }) {
  const etapas = ORDEM.map(id => f.etapas.find(e => e.id === id)!)
  const passo = W / etapas.length
  const areas = v.areas.filter(a => a.funil.total.iniciativasAtivas)
  const drillEtapa = (id: EtapaId) => {
    const e = f.etapas.find(x => x.id === id)!
    const def = ETAPAS.find(d => d.id === id)!
    abrir({ eyebrow: `Etapa · ${def.dono}`, titulo: NOME[id], descricao: def.objetivo, itens: e.itens })
  }
  return (
    <section className={cx(CARTAO, 'flex flex-col justify-between p-5')}>
      <Topo eyebrow="Esteira de inovação" titulo="Onde está cada iniciativa">
        <span className="hidden text-[11px] text-beon-muted sm:block">Clique numa etapa ou num gate</span>
      </Topo>

      <div className="relative mt-7">
        {/* Gates nas passagens */}
        {f.gates.map(g => {
          const idx = ORDEM.indexOf(ETAPAS.find(d => d.gate?.numero === g.numero)!.id)
          const antes = f.etapas.find(e => e.id === ORDEM[idx])!
          const depois = ORDEM.slice(idx + 1).flatMap(id => f.etapas.find(e => e.id === id)!.itens)
          return (
            <button key={g.numero} type="button" title={g.pergunta}
              onClick={() => abrir({
                eyebrow: `Gate ${g.numero}`, titulo: g.pergunta,
                descricao: `${n(g.passaram)} de ${n(g.chegaram)} iniciativas já passaram. Abaixo, as ${n(antes.iniciativas)} que aguardam a decisão em ${NOME[antes.id]} e as que já passaram.`,
                itens: [...antes.itens, ...depois], agrupar: 'etapa',
              })}
              className={cx('absolute -top-6 z-10 -translate-x-1/2 rounded-full bg-beon-ink px-2.5 py-1 text-[10.5px] font-bold text-white shadow-[0_6px_14px_-6px_rgba(28,25,23,0.8)] transition-transform hover:scale-105', focusRing)}
              style={{ left: `${((idx + 1) / etapas.length) * 100}%` }}>
              G{g.numero} · {pct(g.taxa)}
            </button>
          )
        })}

        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Funil de inovação por etapa">
          <defs>
            {etapas.map(e => (
              <linearGradient key={e.id} id={`fg-${e.id}`} x1="0" x2="1" y1="0" y2="1">
                <stop offset="0%" stopColor={COR_ETAPA[e.id]} stopOpacity="0.9" />
                <stop offset="100%" stopColor={COR_ETAPA[e.id]} />
              </linearGradient>
            ))}
          </defs>
          {etapas.map((e, i) => {
            const x0 = i * passo + 2.5
            const x1 = (i + 1) * passo - 2.5
            const h0 = H * TAPER[i]
            const h1 = H * TAPER[i + 1]
            const y = (h: number) => (H - h) / 2
            return (
              <g key={e.id} className="cursor-pointer [&:hover>path]:opacity-90" onClick={() => drillEtapa(e.id)}>
                <path d={`M${x0},${y(h0)} L${x1},${y(h1)} L${x1},${H - y(h1)} L${x0},${H - y(h0)} Z`} fill={`url(#fg-${e.id})`} className="transition-opacity" />
                <text x={(x0 + x1) / 2} y={H / 2 - 5} textAnchor="middle" dominantBaseline="middle" fill="#fff"
                  style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>{e.iniciativas}</text>
                <text x={(x0 + x1) / 2} y={H / 2 + 24} textAnchor="middle" dominantBaseline="middle" fill="#fff" fillOpacity="0.85" style={{ fontSize: 12, fontWeight: 600 }}>
                  {e.iniciativas === 1 ? 'iniciativa' : 'iniciativas'}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {etapas.map(e => (
          <button key={e.id} type="button" onClick={() => drillEtapa(e.id)} className={cx(clicavel, 'min-w-0 rounded-xl px-1.5 py-1.5 text-center hover:bg-stone-50')}>
            <span className="flex items-center justify-center gap-1.5 text-[12.5px] font-bold text-beon-ink">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: COR_ETAPA[e.id] }} aria-hidden />{NOME[e.id]}
            </span>
            <span className="block text-[13.5px] font-bold tabular-nums text-beon-ink">{reais(e.beneficio)}</span>
            {area === 'todas' && e.iniciativas > 0 ? (
              <span className="mx-auto mt-1.5 flex h-1 max-w-[120px] overflow-hidden rounded-full bg-stone-100" aria-hidden>
                {areas.map(a => {
                  const q = a.funil.etapas.find(x => x.id === e.id)!.iniciativas
                  return q ? <span key={a.id} style={{ width: `${(q / e.iniciativas) * 100}%`, background: a.cor }} /> : null
                })}
              </span>
            ) : <span className="block text-[10.5px] text-beon-muted">{ETAPAS.find(d => d.id === e.id)!.dono}</span>}
          </button>
        ))}
      </div>
    </section>
  )
}

// ── Quem conduz ───────────────────────────────────────────────────────────────────────────────────────────────────

function QuemConduz({ v, area, onArea, abrir }: { v: VisaoCdo; area: string; onArea: (id: string) => void; abrir: (d: Drill) => void }) {
  const maior = Math.max(1, ...v.areas.map(a => a.funil.total.iniciativasAtivas))
  const total = v.geral.total.iniciativasAtivas || 1
  const linhas = v.areas.filter(a => a.cdo || a.funil.total.iniciativasAtivas)
  const drillArea = (a: AreaDoFunil) => abrir({
    eyebrow: 'Área do CDO', titulo: a.nome,
    descricao: `${n(a.funil.total.iniciativasAtivas)} iniciativas ativas · ${reais(a.funil.total.beneficio)} de benefício potencial${a.valoresNoJira.length ? ` · no Jira: ${a.valoresNoJira.join(', ')}` : ''}.`,
    itens: a.funil.etapas.flatMap(e => e.itens), agrupar: 'etapa',
    acao: area === a.id ? { rotulo: 'Ver todas as áreas', onClick: () => onArea('todas') } : { rotulo: `Filtrar a página por ${a.nome}`, onClick: () => onArea(a.id) },
  })
  return (
    <section className={cx(CARTAO, 'flex flex-col p-5')}>
      <Topo eyebrow="Áreas do CDO" titulo="Quem conduz o portfólio" />
      <ul className="mt-3 flex-1 space-y-0.5">
        {linhas.map(a => {
          const q = a.funil.total.iniciativasAtivas
          return (
            <li key={a.id}>
              <button type="button" onClick={() => drillArea(a)} disabled={!q}
                className={cx(clicavel, 'grid w-full grid-cols-[minmax(0,1fr)_64px_auto] items-center gap-3 rounded-xl px-2 py-[7px]',
                  area === a.id ? 'bg-stone-100' : 'enabled:hover:bg-stone-50')}>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: q ? a.cor : '#D6D3D1' }} />
                  <span className={cx('truncate text-[12.5px] font-semibold', q ? 'text-beon-ink' : 'text-beon-muted')}>{a.nome}</span>
                </span>
                {q ? <span className="h-1.5 overflow-hidden rounded-full bg-stone-100"><span className="block h-full rounded-full" style={{ width: `${(q / maior) * 100}%`, background: a.cor }} /></span>
                  : <span className="text-[10.5px] italic text-beon-muted">sem registro</span>}
                <span className="w-[112px] whitespace-nowrap text-right text-[12px] tabular-nums">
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

// ── Onde está o valor ─────────────────────────────────────────────────────────────────────────────────────────────

function Rosca({ partes, total }: { partes: { cor: string; valor: number }[]; total: string }) {
  const R = 46, C = 2 * Math.PI * R
  const soma = partes.reduce((s, p) => s + p.valor, 0) || 1
  let acumulado = 0
  return (
    <svg viewBox="0 0 120 120" className="h-[124px] w-[124px] shrink-0" aria-hidden>
      <circle cx="60" cy="60" r={R} fill="none" stroke="#F5F5F4" strokeWidth="13" />
      {partes.map((p, i) => {
        const fatia = (p.valor / soma) * C
        const el = <circle key={i} cx="60" cy="60" r={R} fill="none" stroke={p.cor} strokeWidth="13" strokeDasharray={`${Math.max(0, fatia - 2)} ${C}`} strokeDashoffset={-acumulado} transform="rotate(-90 60 60)" />
        acumulado += fatia
        return el
      })}
      <text x="60" y="58" textAnchor="middle" className="fill-beon-ink" style={{ fontSize: 12.5, fontWeight: 800 }}>{total}</text>
      <text x="60" y="72" textAnchor="middle" className="fill-beon-muted" style={{ fontSize: 8.5 }}>classificado</text>
    </svg>
  )
}

function Valor({ f, todos, abrir }: { f: Funil; todos: ItemDoFunil[]; abrir: (d: Drill) => void }) {
  const total = f.direcionadores.reduce((s, d) => s + d.beneficio, 0)
  return (
    <section className={cx(CARTAO, 'flex flex-col p-5')}>
      <Topo eyebrow="Direcionadores estratégicos" titulo="Onde está o valor" />
      <div className="mt-3 flex flex-1 items-center gap-5">
        <Rosca total={reais(total)} partes={DIRECIONADORES.map(d => ({ cor: d.cor, valor: f.direcionadores.find(x => x.id === d.id)!.beneficio }))} />
        <ul className="min-w-0 max-w-[440px] flex-1 space-y-0.5">
          {DIRECIONADORES.map(d => {
            const v = f.direcionadores.find(x => x.id === d.id)!
            return (
              <li key={d.id}>
                <button type="button" disabled={!v.iniciativas}
                  onClick={() => abrir({ eyebrow: 'Direcionador estratégico', titulo: d.nome, descricao: d.descricao, itens: todos.filter(i => i.direcionador === d.id), agrupar: 'etapa' })}
                  className={cx(clicavel, 'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2 enabled:hover:bg-stone-50')}>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-beon-ink"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: d.cor }} />{d.nome}</span>
                    <span className="block pl-3.5 text-[11px] text-beon-muted">{n(v.iniciativas)} iniciativas · {reais(v.beneficio)}</span>
                  </span>
                  <span className="text-[22px] font-extrabold leading-none tabular-nums text-beon-ink">{pct(total ? v.beneficio / total : null)}</span>
                </button>
              </li>
            )
          })}
          {f.semDirecionador > 0 && (
            <li>
              <button type="button" onClick={() => abrir({ eyebrow: 'Direcionador estratégico', titulo: 'Sem direcionador definido', descricao: 'Iniciativas ainda sem experimento classificado em Receita, NPS ou EBITDA.', itens: todos.filter(i => !i.direcionador), agrupar: 'etapa' })}
                className={cx(clicavel, 'w-full rounded-xl px-2 py-1 text-[11px] text-beon-muted hover:bg-stone-50')}>
                + {n(f.semDirecionador)} iniciativas sem direcionador definido
              </button>
            </li>
          )}
        </ul>
      </div>
    </section>
  )
}

// ── Saúde ─────────────────────────────────────────────────────────────────────────────────────────────────────────

function Saude({ f, todos, sinais, abrir }: { f: Funil; todos: ItemDoFunil[]; sinais: { total: number; ultimos90: number } | null; abrir: (d: Drill) => void }) {
  const g = f.governanca
  const exploracao = f.etapas.find(e => e.id === 'exploracao')!
  const tiles: { icone: LucideIcon; valor: string; rotulo: string; nota: string; alerta?: boolean; onClick?: () => void; href?: string }[] = [
    {
      icone: AlertTriangle, valor: n(g.bloqueadas), rotulo: 'Com bloqueio', nota: g.beneficioEmRisco ? `${reais(g.beneficioEmRisco)} em risco` : 'nenhum valor em risco', alerta: g.bloqueadas > 0,
      onClick: () => abrir({ eyebrow: 'Saúde do portfólio', titulo: 'Iniciativas com bloqueio', descricao: 'Algum experimento ativo está bloqueado no Jira.', itens: todos.filter(i => i.bloqueado), agrupar: 'etapa' }),
    },
    {
      icone: TimerOff, valor: n(g.paradasHaMaisDe90), rotulo: 'Sem movimento +90 dias', nota: `${pct(f.total.iniciativasAtivas ? g.atualizadasNoMes / f.total.iniciativasAtivas : null)} atualizadas no mês`, alerta: g.paradasHaMaisDe90 > 0,
      onClick: () => abrir({ eyebrow: 'Saúde do portfólio', titulo: 'Sem movimento há mais de 90 dias', descricao: 'Fora da Escala e sem atualização no Jira há mais de 90 dias.', itens: todos.filter(i => i.parado), agrupar: 'etapa' }),
    },
    {
      icone: ArrowUpRight, valor: n(exploracao.iniciativas), rotulo: 'Aguardando o Gate 1', nota: 'em exploração, a decidir se experimentam',
      onClick: () => abrir({ eyebrow: 'Gate 1', titulo: 'Aguardando a decisão de experimentar', descricao: 'Iniciativas em Exploração (Em refinamento e Pronto para execução).', itens: exploracao.itens }),
    },
    { icone: Telescope, valor: sinais ? n(sinais.total) : '—', rotulo: 'Sinais de futuro', nota: sinais ? `${n(sinais.ultimos90)} nos últimos 90 dias` : 'Strategic Foresight', href: '/ft' },
  ]
  return (
    <section className={cx(CARTAO, 'flex flex-col p-5')}>
      <Topo eyebrow="Governança" titulo="Saúde do portfólio" />
      <div className="mt-3 grid flex-1 grid-cols-2 gap-2">
        {tiles.map(t => {
          const corpo = (
            <>
              <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', t.alerta ? 'bg-amber-50 text-amber-700' : 'bg-stone-100 text-beon-ink')}><t.icone className="h-4 w-4" aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-1"><span className="text-[22px] font-extrabold leading-none tabular-nums text-beon-ink">{t.valor}</span><Seta /></span>
                <span className="mt-1 block truncate text-[12px] font-semibold text-beon-body">{t.rotulo}</span>
                <span className="block truncate text-[10.5px] text-beon-muted">{t.nota}</span>
              </span>
            </>
          )
          const classe = cx(clicavel, 'flex items-start gap-3 rounded-2xl bg-stone-50/70 p-3 ring-1 ring-inset ring-stone-100 hover:bg-stone-100/70')
          return t.href
            ? <Link key={t.rotulo} href={t.href} className={classe}>{corpo}</Link>
            : <button key={t.rotulo} type="button" onClick={t.onClick} className={classe}>{corpo}</button>
        })}
      </div>
    </section>
  )
}

// ── Drill-down ────────────────────────────────────────────────────────────────────────────────────────────────────

function PainelDrill({ d, areaDe, jiraUrl, onFechar }: { d: Drill; areaDe: (key: string) => AreaDoFunil | undefined; jiraUrl: string | null; onFechar: () => void }) {
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<'beneficio' | 'nome'>('beneficio')
  const [visivel, setVisivel] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setVisivel(true), 10)
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    document.addEventListener('keydown', tecla)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { clearTimeout(t); document.removeEventListener('keydown', tecla); document.body.style.overflow = overflow }
  }, [onFechar])

  const itens = useMemo(() => {
    const q = busca.trim().toLowerCase()
    const filtrados = d.itens.filter(i => !q || [i.key, i.nome, i.sponsor, i.diretoria, i.area].join(' ').toLowerCase().includes(q))
    return [...filtrados].sort((a, b) => (ordem === 'nome' ? a.nome.localeCompare(b.nome) : b.beneficio - a.beneficio || a.nome.localeCompare(b.nome)))
  }, [d.itens, busca, ordem])
  const grupos = useMemo(() => {
    if (!d.agrupar) return [{ nome: null as string | null, cor: null as string | null, itens }]
    const chave = (i: ItemDoFunil) => (d.agrupar === 'etapa' ? NOME[i.etapa] : i.diretoria ?? 'Diretoria não informada')
    const ordemGrupo = (nome: string) => (d.agrupar === 'etapa' ? ORDEM.findIndex(id => NOME[id] === nome) : 0)
    const m = new Map<string, ItemDoFunil[]>()
    for (const i of itens) m.set(chave(i), [...(m.get(chave(i)) ?? []), i])
    return [...m.entries()]
      .sort((a, b) => ordemGrupo(a[0]) - ordemGrupo(b[0]) || b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .map(([nome, lista]) => ({ nome, cor: d.agrupar === 'etapa' ? COR_ETAPA[lista[0].etapa] : null, itens: lista }))
  }, [itens, d.agrupar])
  const soma = d.itens.reduce((s, i) => s + i.beneficio, 0)
  const porEtapa = ORDEM.map(id => [id, d.itens.filter(i => i.etapa === id).length] as const).filter(([, q]) => q > 0)

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="t-drill">
      <button type="button" aria-label="Fechar" onClick={onFechar} className={cx('absolute inset-0 bg-stone-950/30 backdrop-blur-[2px] transition-opacity duration-300', visivel ? 'opacity-100' : 'opacity-0')} />
      <div className={cx('relative flex h-full w-full max-w-[600px] flex-col bg-white shadow-2xl transition-transform duration-300 ease-out', visivel ? 'translate-x-0' : 'translate-x-full')}>
        <header className="border-b border-beon-line px-6 pb-4 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Eyebrow>{d.eyebrow}</Eyebrow>
              <h2 id="t-drill" className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight text-beon-ink">{d.titulo}</h2>
              {d.descricao && <p className="mt-1 text-[12.5px] leading-relaxed text-beon-muted">{d.descricao}</p>}
            </div>
            <button type="button" onClick={onFechar} aria-label="Fechar" className={cx('rounded-full p-2 text-beon-muted hover:bg-stone-100 hover:text-beon-ink', focusRing)}><X className="h-5 w-5" aria-hidden /></button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-beon-ink px-3 py-1 text-[12px] font-bold tabular-nums text-white">{n(d.itens.length)} iniciativas</span>
            <span className="rounded-full bg-stone-100 px-3 py-1 text-[12px] font-bold tabular-nums text-beon-ink">{reais(soma)}</span>
            {d.acao && <button type="button" onClick={() => { d.acao!.onClick(); onFechar() }} className={cx('ml-auto rounded-full bg-beon-tint px-3 py-1 text-[12px] font-semibold text-beon-red hover:bg-beon-red hover:text-white', focusRing)}>{d.acao.rotulo}</button>}
          </div>
          {porEtapa.length > 1 && (
            <div className="mt-3">
              <div className="flex h-2 overflow-hidden rounded-full bg-stone-100">
                {porEtapa.map(([id, q]) => <span key={id} style={{ width: `${(q / d.itens.length) * 100}%`, background: COR_ETAPA[id] }} title={`${NOME[id]}: ${q}`} />)}
              </div>
              <p className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-beon-muted">
                {porEtapa.map(([id, q]) => <span key={id} className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: COR_ETAPA[id] }} />{NOME[id]} {q}</span>)}
              </p>
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full bg-stone-100 px-3">
              <Search className="h-4 w-4 shrink-0 text-beon-muted" aria-hidden />
              <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar iniciativa, sponsor, diretoria ou área" aria-label="Buscar"
                className="w-full bg-transparent text-[13px] text-beon-ink placeholder:text-beon-muted focus:outline-none" />
            </label>
            <div role="tablist" aria-label="Ordenar" className="flex rounded-full bg-stone-100 p-1">
              {(['beneficio', 'nome'] as const).map(o => (
                <button key={o} type="button" role="tab" aria-selected={ordem === o} onClick={() => setOrdem(o)}
                  className={cx('rounded-full px-3 text-[12px] font-semibold', ordem === o ? 'bg-white text-beon-ink shadow-sm' : 'text-beon-muted', focusRing)}>
                  {o === 'beneficio' ? 'Benefício' : 'A–Z'}
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {itens.length === 0 && <p className="py-10 text-center text-[13px] text-beon-muted">Nenhuma iniciativa aqui.</p>}
          {grupos.map(g => (
            <div key={g.nome ?? 'todas'} className="mb-2">
              {g.nome && (
                <p className="sticky top-0 z-10 flex items-center gap-2 bg-white/95 px-2 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-beon-muted backdrop-blur">
                  {g.cor && <span className="h-2 w-2 rounded-full" style={{ background: g.cor }} />}{g.nome}
                  <span className="font-semibold normal-case tracking-normal text-beon-muted/80">· {g.itens.length} · {reais(g.itens.reduce((s, i) => s + i.beneficio, 0))}</span>
                </p>
              )}
              <ul className="space-y-1">
                {g.itens.map(i => {
                  const a = areaDe(i.key)
                  const dd = dir(i.direcionador)
                  return (
                    <li key={i.key} className="rounded-2xl px-3 py-2.5 hover:bg-stone-50">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-[11px] text-beon-muted">
                            {jiraUrl ? <a href={`${jiraUrl}/browse/${i.key}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-semibold tabular-nums hover:text-beon-red">{i.key}<ExternalLink className="h-3 w-3" aria-hidden /></a>
                              : <span className="font-semibold tabular-nums">{i.key}</span>}
                            <span className="inline-flex items-center gap-1 rounded-full px-1.5 py-px font-semibold" style={{ background: `${COR_ETAPA[i.etapa]}1A`, color: COR_ETAPA[i.etapa] }}>{NOME[i.etapa]}</span>
                            {i.bloqueado && <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700"><AlertTriangle className="h-3 w-3" aria-hidden />bloqueio</span>}
                            {i.parado && <span className="font-semibold text-beon-muted">parada +90d</span>}
                          </p>
                          <p className="mt-0.5 text-[13.5px] font-semibold leading-snug text-beon-ink">{i.nome}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-beon-muted">
                            {a && <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: a.cor }} />{a.nome}</span>}
                            {dd && <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: dd.cor }} />{dd.nome}</span>}
                            {i.sponsor && <span>· {i.sponsor}</span>}
                            {i.diretoria && <span>· {i.diretoria}</span>}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[14px] font-bold tabular-nums text-beon-ink">{i.beneficio ? reais(i.beneficio) : '—'}</p>
                          <p className="text-[10.5px] text-beon-muted">{i.experimentos} exp.</p>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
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
  const [drill, setDrill] = useState<Drill | null>(null)
  const fecharDrill = useCallback(() => setDrill(null), [])
  const areaAtual = visao.areas.find(a => a.id === area) ?? null
  const f: Funil = areaAtual?.funil ?? visao.geral
  const todos = useMemo(() => f.etapas.flatMap(e => e.itens), [f])
  const areaPorChave = useMemo(() => {
    const m = new Map<string, AreaDoFunil>()
    for (const a of visao.areas) for (const e of a.funil.etapas) for (const i of e.itens) m.set(i.key, a)
    return m
  }, [visao.areas])
  const opcoes = [{ id: 'todas', nome: 'Todas', cor: '' }, ...visao.areas.filter(a => a.funil.total.iniciativasAtivas)]

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-3.5 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow>Visão do CDO · {lidoEm}</Eyebrow>
          <h2 className="mt-0.5 text-[26px] font-extrabold leading-tight tracking-tight text-beon-ink">
            Portfólio de Inovação{areaAtual && <span className="text-beon-muted"> · {areaAtual.nome}</span>}<span className="text-beon-red">.</span>
          </h2>
        </div>
        <div role="tablist" aria-label="Área" className="flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-white p-1 shadow-[0_0_0_1px_rgba(28,25,23,0.08)] [scrollbar-width:none]">
          {opcoes.map(o => {
            const ativo = o.id === area
            return (
              <button key={o.id} type="button" role="tab" aria-selected={ativo} onClick={() => setArea(o.id)}
                className={cx('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] transition-all', focusRing,
                  ativo ? 'bg-beon-ink font-semibold text-white' : 'font-medium text-beon-body hover:bg-stone-100')}>
                {o.cor && <span className="h-1.5 w-1.5 rounded-full" style={{ background: o.cor }} aria-hidden />}{o.nome}
              </button>
            )
          })}
        </div>
      </header>

      <Numeros f={f} todos={todos} abrir={setDrill} />

      <div className="grid gap-3.5 lg:grid-cols-12">
        <div className="lg:col-span-8 [&>section]:h-full"><Esteira f={f} v={visao} area={area} abrir={setDrill} /></div>
        <div className="lg:col-span-4 [&>section]:h-full"><QuemConduz v={visao} area={area} onArea={setArea} abrir={setDrill} /></div>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-2">
        <Valor f={f} todos={todos} abrir={setDrill} />
        <Saude f={f} todos={todos} sinais={sinais} abrir={setDrill} />
      </div>

      <p className="px-1 text-[10.5px] text-beon-muted">
        Fonte: Jira. Etapa pelo status da iniciativa; área pelo Lab Responsável; direcionador pela meta dos experimentos. Gates: das que chegaram à etapa, quantas já passaram.
        Canceladas ({n(f.canceladas)}) ficam fora do funil. Clique em qualquer número para ver as iniciativas.
      </p>

      {drill && <PainelDrill d={drill} areaDe={k => areaPorChave.get(k)} jiraUrl={jiraUrl} onFechar={fecharDrill} />}
    </div>
  )
}
