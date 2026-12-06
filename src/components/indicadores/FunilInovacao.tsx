'use client'

// Funil de Inovação 360°: a esteira da estratégia de portfólio beOn Labs (Entradas → Exploração → Experimentação →
// Piloto → Escala, com os três gates), a governança do portfólio e o Strategic Foresight, com os números do Jira.

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import {
  AlertTriangle, ArrowRight, Building2, ChevronDown, CircleDollarSign, ClipboardCheck, Cog, Crown, ExternalLink, Handshake, Landmark,
  Lightbulb, Maximize2, Radar, Scale, Smile, Target, Telescope, TrendingUp, type LucideIcon,
} from 'lucide-react'
import { cx, focusRing } from '@/components/ui'
import { formatarValor as reais } from '@/lib/portfolio/filtros'
import { DIRECIONADORES, ETAPAS, type EtapaId, type FunilInovacao as Funil, type Gate, type ResumoDaEtapa } from '@/lib/indicadores/funil'
import type { MetaCategoria } from '@/lib/types'
import type { AreaDoFunil, VisaoCdo } from '@/lib/indicadores/areas'

const CARTAO = 'rounded-[22px] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04),0_0_0_1px_rgba(28,25,23,0.07)]'
const n = (v: number) => v.toLocaleString('pt-BR')
const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`)
const ICONE_DIRECIONADOR: Record<MetaCategoria, LucideIcon> = { Receita: TrendingUp, NPS: Smile, EBITDA: Cog }

const ENTRADAS: { icone: LucideIcon; nome: string; detalhe: string }[] = [
  { icone: Building2, nome: 'Áreas de negócio', detalhe: 'Desafios, dores e oportunidades' },
  { icone: Crown, nome: 'C-Level', detalhe: 'Apostas estratégicas e prioridades' },
  { icone: Radar, nome: 'Radar de tecnologias', detalhe: 'Sinais, tendências e direcionadores' },
  { icone: Lightbulb, nome: 'Intraempreendedorismo', detalhe: 'Ideias e propostas internas' },
  { icone: Handshake, nome: 'Parceiros e ecossistemas', detalhe: 'Startups, ICTs, universidades, empresas' },
]

function Rotulo({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx('text-[10.5px] font-bold uppercase tracking-[0.14em] text-beon-red', className)}>{children}</p>
}

// ── Números do topo ────────────────────────────────────────────────────────────────────────────────────────────────

function Kpi({ valor, rotulo, detalhe }: { valor: string; rotulo: string; detalhe?: string }) {
  return (
    <div className={cx(CARTAO, 'min-w-0 px-5 py-4')}>
      <p className="text-[28px] font-extrabold leading-none tracking-[-0.02em] tabular-nums text-beon-ink">{valor}</p>
      <p className="mt-2 text-[12.5px] font-semibold text-beon-body">{rotulo}</p>
      {detalhe && <p className="mt-0.5 text-[11.5px] text-beon-muted">{detalhe}</p>}
    </div>
  )
}

function Areas({ areas, max = 3, escuro }: { areas: { nome: string; quantidade: number }[]; max?: number; escuro?: boolean }) {
  if (!areas.length) return <span className={cx('text-[12px]', escuro ? 'text-white/60' : 'text-beon-muted')}>—</span>
  const resto = areas.length - max
  return (
    <span className="flex flex-wrap gap-1">
      {areas.slice(0, max).map(a => (
        <span key={a.nome} className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
          escuro ? 'bg-white/15 text-white' : 'bg-beon-ink text-white')}>
          {a.nome}<span className="opacity-60">· {a.quantidade}</span>
        </span>
      ))}
      {resto > 0 && <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', escuro ? 'bg-white/10 text-white/80' : 'bg-stone-100 text-beon-body')}>+{resto}</span>}
    </span>
  )
}

// ── Governança e Strategic Foresight ──────────────────────────────────────────────────────────────────────────────

function Faixa({ icone: Icone, titulo, children, className }: { icone: LucideIcon; titulo: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx('grid gap-3 lg:grid-cols-[168px_minmax(0,1fr)]', className)}>
      <div className="flex items-center gap-3 rounded-[22px] bg-beon-tint/70 px-4 py-4 ring-1 ring-inset ring-beon-red/10 lg:flex-col lg:justify-center lg:text-center">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-beon-red shadow-sm"><Icone className="h-5 w-5" aria-hidden /></span>
        <p className="text-[12.5px] font-extrabold uppercase leading-tight tracking-[0.06em] text-beon-redhi">{titulo}</p>
      </div>
      {children}
    </div>
  )
}

function Governanca({ f }: { f: Funil }) {
  const totalComDirecionador = f.direcionadores.reduce((s, d) => s + d.iniciativas, 0)
  const g = f.governanca
  const atualizadas = f.total.iniciativasAtivas ? g.atualizadasNoMes / f.total.iniciativasAtivas : null
  return (
    <Faixa icone={Landmark} titulo="Governança de portfólio">
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <section className={cx(CARTAO, 'p-5')} aria-labelledby="t-dir">
          <Rotulo className="text-center"><span id="t-dir">Direcionadores estratégicos</span></Rotulo>
          <div className="mt-4 grid grid-cols-3 divide-x divide-beon-line">
            {DIRECIONADORES.map(d => {
              const v = f.direcionadores.find(x => x.id === d.id)!
              const Icone = ICONE_DIRECIONADOR[d.id]
              const parte = totalComDirecionador ? v.iniciativas / totalComDirecionador : 0
              return (
                <div key={d.id} className="min-w-0 px-3 text-center first:pl-0 last:pr-0">
                  <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full" style={{ background: `${d.cor}14`, color: d.cor }}><Icone className="h-5 w-5" aria-hidden /></span>
                  <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.08em] text-beon-ink">{d.nome}</p>
                  <p className="mt-1 text-[26px] font-extrabold leading-none tabular-nums text-beon-ink">{n(v.iniciativas)}</p>
                  <p className="mt-1 text-[11px] text-beon-muted">iniciativas · {n(v.experimentos)} exp.</p>
                  <p className="mt-1 text-[12.5px] font-semibold tabular-nums text-beon-body">{v.beneficio ? reais(v.beneficio) : 'R$ —'}</p>
                  <div className="mx-auto mt-2 h-1.5 max-w-[120px] overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full" style={{ width: `${parte * 100}%`, background: d.cor }} /></div>
                  <p className="mt-1.5 line-clamp-2 text-[10.5px] leading-snug text-beon-muted">{d.descricao}</p>
                </div>
              )
            })}
          </div>
          {f.semDirecionador > 0 && (
            <p className="mt-4 rounded-xl bg-stone-50 px-3 py-2 text-center text-[11.5px] text-beon-muted">
              <b className="font-semibold text-beon-body">{n(f.semDirecionador)}</b> iniciativas ainda sem experimento classificado em um direcionador
            </p>
          )}
        </section>

        <section className={cx(CARTAO, 'p-5')} aria-labelledby="t-gov">
          <Rotulo className="text-center"><span id="t-gov">Governança e gestão do portfólio</span></Rotulo>
          <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 sm:divide-x sm:divide-beon-line">
            <ItemGov icone={Scale} titulo="Balanceamento" nota="Mix das iniciativas pelos direcionadores">
              <div className="mx-auto mt-2 flex h-2.5 max-w-[150px] overflow-hidden rounded-full bg-stone-100">
                {DIRECIONADORES.map(d => {
                  const v = f.direcionadores.find(x => x.id === d.id)!.iniciativas
                  return <span key={d.id} style={{ width: `${totalComDirecionador ? (v / totalComDirecionador) * 100 : 0}%`, background: d.cor }} title={`${d.nome}: ${v}`} />
                })}
              </div>
              <p className="mt-1.5 text-[11px] tabular-nums text-beon-body">
                {DIRECIONADORES.map(d => `${pct(totalComDirecionador ? f.direcionadores.find(x => x.id === d.id)!.iniciativas / totalComDirecionador : null)}`).join(' · ')}
              </p>
            </ItemGov>
            <ItemGov icone={CircleDollarSign} titulo="Alocação de budget" nota="Custo estimado dos experimentos ativos">
              <p className="mt-1.5 text-[20px] font-extrabold tabular-nums text-beon-ink">{g.custoEstimado ? reais(g.custoEstimado) : 'R$ —'}</p>
              <p className="text-[11px] text-beon-muted">{g.retornoPorReal ? <>benefício {g.retornoPorReal.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× o custo</> : 'sem custo e benefício juntos'}</p>
            </ItemGov>
            <ItemGov icone={Target} titulo="Gestão de valor e risco" nota="Iniciativas com experimento bloqueado">
              <p className="mt-1.5 text-[20px] font-extrabold tabular-nums text-beon-ink">{n(g.bloqueadas)}</p>
              <p className="text-[11px] text-beon-muted">{g.beneficioEmRisco ? `${reais(g.beneficioEmRisco)} em risco` : 'nenhum benefício em risco'}</p>
            </ItemGov>
            <ItemGov icone={ClipboardCheck} titulo="Revisão do portfólio" nota="Atualizadas no Jira nos últimos 30 dias">
              <p className="mt-1.5 text-[20px] font-extrabold tabular-nums text-beon-ink">{pct(atualizadas)}</p>
              <p className="text-[11px] text-beon-muted">{g.paradasHaMaisDe90 ? `${n(g.paradasHaMaisDe90)} sem movimento há +90 dias` : 'nenhuma parada há +90 dias'}</p>
            </ItemGov>
          </div>
        </section>
      </div>
    </Faixa>
  )
}

function ItemGov({ icone: Icone, titulo, nota, children }: { icone: LucideIcon; titulo: string; nota: string; children: ReactNode }) {
  return (
    <div className="min-w-0 px-2 text-center">
      <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-beon-ink"><Icone className="h-5 w-5" aria-hidden /></span>
      <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.08em] text-beon-ink">{titulo}</p>
      {children}
      <p className="mt-1.5 text-[10.5px] leading-snug text-beon-muted">{nota}</p>
    </div>
  )
}

function Foresight({ sinais }: { sinais: { total: number; ultimos90: number } | null }) {
  return (
    <Faixa icone={Telescope} titulo="Strategic Foresight (contínuo)">
      <div className={cx(CARTAO, 'grid items-center gap-4 p-5 md:grid-cols-[minmax(0,1fr)_auto_auto]')}>
        <p className="text-[13px] leading-relaxed text-beon-body">
          <b className="font-semibold text-beon-ink">Transforma sinais em direcionadores e oportunidades.</b> Monitora o ambiente, identifica sinais,
          tendências e cenários, e gera oportunidades que alimentam o pipeline de inovação.
        </p>
        <div className="flex gap-6">
          <div><p className="text-[24px] font-extrabold leading-none tabular-nums text-beon-ink">{sinais ? n(sinais.total) : '—'}</p><p className="mt-1 text-[11px] text-beon-muted">sinais propostos</p></div>
          <div><p className="text-[24px] font-extrabold leading-none tabular-nums text-beon-ink">{sinais ? n(sinais.ultimos90) : '—'}</p><p className="mt-1 text-[11px] text-beon-muted">nos últimos 90 dias</p></div>
        </div>
        <Link href="/ft" className={cx('inline-flex h-9 items-center gap-1.5 justify-self-start rounded-full bg-beon-ink px-4 text-[12.5px] font-semibold text-white hover:bg-beon-red', focusRing)}>
          Catálogo de Sinais<ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </Faixa>
  )
}

// ── Esteira ───────────────────────────────────────────────────────────────────────────────────────────────────────

function Metrica({ rotulo, valor, alerta }: { rotulo: string; valor: string; alerta?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-t border-beon-line/70 py-1.5">
      <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-beon-muted">{rotulo}</span>
      <span className={cx('text-[14px] font-bold tabular-nums', alerta ? 'text-amber-700' : 'text-beon-ink')}>{valor}</span>
    </div>
  )
}

function MixDirecionadores({ e }: { e: ResumoDaEtapa }) {
  const total = e.iniciativas || 1
  return (
    <div className="mt-2.5">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-stone-100" aria-hidden>
        {DIRECIONADORES.map(d => <span key={d.id} style={{ width: `${(e.porDirecionador[d.id] / total) * 100}%`, background: d.cor }} />)}
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10.5px] text-beon-muted">
        {DIRECIONADORES.filter(d => e.porDirecionador[d.id]).map(d => (
          <span key={d.id} className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: d.cor }} />{d.nome.split(' ')[0]} {e.porDirecionador[d.id]}</span>
        ))}
        {e.semDirecionador > 0 && <span>{e.semDirecionador} sem direcionador</span>}
      </p>
    </div>
  )
}

function CartaoEtapa({ id, e, selecionada, onSelecionar }: { id: EtapaId; e: ResumoDaEtapa; selecionada: boolean; onSelecionar: () => void }) {
  const def = ETAPAS.find(d => d.id === id)!
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <span className={cx('mx-auto mb-[-1px] rounded-t-xl px-3.5 py-1 text-[11px] font-bold', def.dono === 'beOn Labs' ? 'bg-beon-red text-white' : 'bg-stone-200 text-beon-body')}>{def.dono}</span>
      <button type="button" onClick={onSelecionar} aria-pressed={selecionada}
        className={cx('group flex flex-1 flex-col overflow-hidden rounded-[22px] bg-white text-left transition-all duration-200',
          selecionada ? 'shadow-[0_0_0_2px_#1C1917,0_18px_36px_-18px_rgba(28,25,23,0.45)]' : 'shadow-[0_1px_2px_rgba(28,25,23,0.04),0_0_0_1px_rgba(28,25,23,0.07)] hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-20px_rgba(28,25,23,0.35),0_0_0_1px_rgba(28,25,23,0.09)]',
          focusRing)}>
        <span className="flex items-center gap-3 px-4 py-3.5 text-white" style={{ background: def.cor }}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[14px] font-extrabold" style={{ color: def.cor }}>{def.numero}</span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-extrabold uppercase tracking-[0.02em]">{def.nome}</span>
            <span className="block text-[12px] text-white/85">({def.sub})</span>
          </span>
        </span>
        <span className="flex flex-1 flex-col px-4 pb-4 pt-3.5" style={{ background: `linear-gradient(180deg, ${def.cor}0D, transparent 45%)` }}>
          <span className="flex items-end gap-2">
            <span className="text-[44px] font-extrabold leading-none tracking-[-0.03em] tabular-nums" style={{ color: def.cor }}>{n(e.iniciativas)}</span>
            <span className="pb-1 text-[12px] font-semibold leading-tight text-beon-body">iniciativas<br /><span className="font-normal text-beon-muted">{n(e.experimentos)} experimentos</span></span>
          </span>
          <span className="mt-1 block text-[15px] font-bold tabular-nums text-beon-ink">{e.beneficio ? reais(e.beneficio) : 'R$ —'}<span className="ml-1 text-[11px] font-medium text-beon-muted">benefício potencial</span></span>
          <span className="mt-3 block">
            <Metrica rotulo="Diretorias atendidas" valor={n(e.diretorias)} />
            <Metrica rotulo="Sponsors" valor={n(e.sponsors)} />
            <Metrica rotulo="Com bloqueio" valor={n(e.bloqueadas)} alerta={e.bloqueadas > 0} />
          </span>
          <span className="mt-1 block border-t border-beon-line/70 pt-2">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-beon-muted">Direcionadores</span>
            <MixDirecionadores e={e} />
          </span>
          <span className="mt-2.5 block border-t border-beon-line/70 pt-2">
            <span className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.06em] text-beon-muted">Área solucionadora</span>
            <Areas areas={e.areas} />
          </span>
          <span className="mt-auto block pt-3">
            <span className="block rounded-xl bg-stone-50 px-3 py-2 text-[11px] leading-snug text-beon-body ring-1 ring-inset ring-stone-100">
              <b className="font-bold uppercase tracking-[0.06em] text-beon-ink">Saída</b> · {def.saida}
            </span>
            <span className="mt-2.5 flex items-center justify-center gap-1 text-[12px] font-semibold text-beon-red opacity-80 group-hover:opacity-100">
              {selecionada ? 'Esconder' : 'Ver'} as {n(e.iniciativas)} iniciativas <ChevronDown className={cx('h-3.5 w-3.5 transition-transform', selecionada && 'rotate-180')} aria-hidden />
            </span>
          </span>
        </span>
      </button>
    </div>
  )
}

function Diamante({ g }: { g: Gate }) {
  return (
    <div className="flex w-[104px] shrink-0 flex-col items-center justify-center self-center text-center">
      <span className="relative flex h-[74px] w-[74px] items-center justify-center">
        <span className="absolute inset-[9px] rotate-45 rounded-[14px] bg-gradient-to-br from-beon-red to-beon-redhi shadow-[0_12px_24px_-10px_rgba(211,24,9,0.7)]" aria-hidden />
        <span className="relative text-[11px] font-extrabold leading-tight text-white">GATE<br /><span className="text-[17px]">{g.numero}</span></span>
      </span>
      <p className="mt-2 text-[22px] font-extrabold leading-none tabular-nums text-beon-ink">{pct(g.taxa)}</p>
      <p className="mt-0.5 text-[10.5px] tabular-nums text-beon-muted">{n(g.passaram)} de {n(g.chegaram)} passaram</p>
      <p className="mt-1.5 text-[11px] font-medium leading-snug text-beon-body">{g.pergunta}</p>
    </div>
  )
}

function Entradas({ e, selecionada, onSelecionar }: { e: ResumoDaEtapa; selecionada: boolean; onSelecionar: () => void }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <span className="mx-auto mb-[-1px] rounded-t-xl bg-beon-red px-3.5 py-1 text-[11px] font-bold text-white">Entradas</span>
      <div className={cx('flex flex-1 flex-col rounded-[22px] bg-white p-3', selecionada ? 'shadow-[0_0_0_2px_#1C1917]' : 'shadow-[0_1px_2px_rgba(28,25,23,0.04),0_0_0_1px_rgba(28,25,23,0.07)]')}>
        <ul className="space-y-0.5">
          {ENTRADAS.map(({ icone: Icone, nome, detalhe }) => (
            <li key={nome} className="flex items-start gap-2.5 rounded-xl px-1.5 py-1.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-beon-ink"><Icone className="h-4 w-4" aria-hidden /></span>
              <span className="min-w-0 leading-tight">
                <span className="block text-[11.5px] font-bold text-beon-ink">{nome}</span>
                <span className="block text-[10.5px] text-beon-muted">{detalhe}</span>
              </span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onSelecionar} aria-pressed={selecionada}
          className={cx('mt-auto rounded-2xl bg-stone-50 px-3 py-3 text-left ring-1 ring-inset ring-stone-100 transition-colors hover:bg-stone-100', focusRing)}>
          <span className="block text-[10.5px] font-bold uppercase tracking-[0.08em] text-beon-muted">Radar de oportunidades</span>
          <span className="mt-1 flex items-end gap-2">
            <span className="text-[32px] font-extrabold leading-none tabular-nums text-beon-ink">{n(e.iniciativas)}</span>
            <span className="pb-0.5 text-[11.5px] leading-tight text-beon-muted">no backlog<br />{e.beneficio ? reais(e.beneficio) : 'R$ —'}</span>
          </span>
          <span className="mt-1.5 flex items-center gap-1 text-[11.5px] font-semibold text-beon-red">{selecionada ? 'Esconder' : 'Ver'} iniciativas <ChevronDown className={cx('h-3.5 w-3.5', selecionada && 'rotate-180')} aria-hidden /></span>
        </button>
      </div>
    </div>
  )
}

function Escala({ e, selecionada, onSelecionar }: { e: ResumoDaEtapa; selecionada: boolean; onSelecionar: () => void }) {
  const def = ETAPAS.find(d => d.id === 'escala')!
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <span className="mx-auto mb-[-1px] rounded-t-xl bg-beon-ink px-3.5 py-1 text-[11px] font-bold text-white">Escala</span>
      <button type="button" onClick={onSelecionar} aria-pressed={selecionada}
        className={cx('group flex flex-1 flex-col items-center rounded-[22px] bg-white px-4 py-5 text-center transition-all',
          selecionada ? 'shadow-[0_0_0_2px_#1C1917]' : 'shadow-[0_1px_2px_rgba(28,25,23,0.04),0_0_0_1px_rgba(28,25,23,0.07)] hover:-translate-y-0.5', focusRing)}>
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-beon-tint text-beon-red"><Maximize2 className="h-7 w-7" aria-hidden /></span>
        <span className="mt-3 text-[44px] font-extrabold leading-none tabular-nums" style={{ color: def.cor }}>{n(e.iniciativas)}</span>
        <span className="mt-1 text-[12px] font-semibold text-beon-body">iniciativas em escala</span>
        <span className="mt-2 text-[15px] font-bold tabular-nums text-beon-ink">{e.beneficio ? reais(e.beneficio) : 'R$ —'}</span>
        <span className="text-[11px] text-beon-muted">benefício potencial</span>
        <span className="mt-4 text-[11.5px] leading-relaxed text-beon-body">{def.objetivo}</span>
        <span className="mt-auto pt-4">
          <span className="block text-[10.5px] font-bold uppercase tracking-[0.08em] text-beon-ink">Responsabilidade</span>
          <span className="block text-[11px] text-beon-muted">Hub Digital, TI, HITSS · Engenharia · Operação</span>
          <span className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-beon-red">{selecionada ? 'Esconder' : 'Ver'} iniciativas <ChevronDown className={cx('h-3.5 w-3.5', selecionada && 'rotate-180')} aria-hidden /></span>
        </span>
      </button>
    </div>
  )
}

function Seta() {
  return (
    <span className="flex w-6 shrink-0 items-center justify-center self-center" aria-hidden>
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-beon-red text-white shadow-[0_6px_14px_-6px_rgba(211,24,9,0.8)]"><ArrowRight className="h-3.5 w-3.5" /></span>
    </span>
  )
}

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

// ── Visão do CDO por área ─────────────────────────────────────────────────────────────────────────────────────────

function SeletorDeArea({ v, area, onArea }: { v: VisaoCdo; area: string; onArea: (id: string) => void }) {
  const opcoes = [{ id: 'todas', nome: 'Todas as áreas', cor: '#1C1917', n: v.geral.total.iniciativasAtivas }, ...v.areas.map(a => ({ id: a.id, nome: a.nome, cor: a.cor, n: a.funil.total.iniciativasAtivas }))]
  return (
    <div role="tablist" aria-label="Área" className="flex gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-[0_0_0_1px_rgba(28,25,23,0.08)] [scrollbar-width:none]">
      {opcoes.map(o => {
        const ativo = o.id === area
        return (
          <button key={o.id} type="button" role="tab" aria-selected={ativo} onClick={() => onArea(o.id)}
            className={cx('inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] transition-all', focusRing,
              ativo ? 'bg-beon-ink font-semibold text-white shadow-sm' : 'font-medium text-beon-body hover:bg-stone-100')}>
            {o.id !== 'todas' && <span className="h-2 w-2 rounded-full" style={{ background: o.cor }} aria-hidden />}
            {o.nome}
            <span className={cx('rounded-full px-1.5 text-[11px] font-bold tabular-nums', ativo ? 'bg-white/15' : 'bg-stone-100 text-beon-muted')}>{o.n}</span>
          </button>
        )
      })}
    </div>
  )
}

const ETAPAS_DA_MATRIZ: EtapaId[] = ['radar', 'exploracao', 'experimentacao', 'piloto', 'escala']
const NOME_CURTO: Record<EtapaId, string> = { radar: 'Radar', exploracao: 'Exploração', experimentacao: 'Experimentação', piloto: 'Piloto', escala: 'Escala' }

function CartaoArea({ a, total, selecionada, onSelecionar }: { a: AreaDoFunil; total: number; selecionada: boolean; onSelecionar: () => void }) {
  const f = a.funil
  const ativas = f.total.iniciativasAtivas
  const vazia = ativas === 0 && f.canceladas === 0
  const contagem = ETAPAS_DA_MATRIZ.map(id => f.etapas.find(e => e.id === id)!.iniciativas)
  const maior = Math.max(1, ...contagem)
  const chegaram = contagem.slice(1).reduce((s, x) => s + x, 0)
  const avancaram = contagem.slice(2).reduce((s, x) => s + x, 0)
  return (
    <button type="button" onClick={onSelecionar} aria-pressed={selecionada}
      className={cx('group relative flex min-w-0 flex-col overflow-hidden rounded-[20px] p-4 text-left transition-all', focusRing,
        vazia ? 'border border-dashed border-stone-300 bg-white/60' : 'bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04),0_0_0_1px_rgba(28,25,23,0.07)] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-20px_rgba(28,25,23,0.4),0_0_0_1px_rgba(28,25,23,0.09)]',
        selecionada && '!shadow-[0_0_0_2px_#1C1917,0_16px_32px_-20px_rgba(28,25,23,0.4)]')}>
      <span className="absolute inset-x-0 top-0 h-1" style={{ background: a.cor }} aria-hidden />
      <span className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ background: a.cor }}>
          {a.nome.replace(/[^A-Za-zÀ-ú ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-bold text-beon-ink">{a.nome}</span>
          <span className="block truncate text-[11px] text-beon-muted">{a.cdo ? a.descricao : a.id === 'sem-area' ? a.descricao : 'Registrada no Jira'}</span>
        </span>
      </span>
      {vazia ? (
        <span className="mt-4 block text-[12px] leading-snug text-beon-muted">Nenhuma iniciativa com esta área no Jira. Preencha o <b className="font-semibold text-beon-body">Lab Responsável</b> para ela aparecer aqui.</span>
      ) : (
        <>
          <span className="mt-3 flex items-end justify-between gap-2">
            <span>
              <span className="block text-[34px] font-extrabold leading-none tracking-[-0.02em] tabular-nums text-beon-ink">{n(ativas)}</span>
              <span className="block text-[11.5px] text-beon-muted">iniciativas ativas</span>
            </span>
            <span className="text-right">
              <span className="block text-[15px] font-bold tabular-nums text-beon-ink">{f.total.beneficio ? reais(f.total.beneficio) : 'R$ —'}</span>
              <span className="block text-[11px] tabular-nums text-beon-muted">{total ? Math.round((ativas / total) * 100) : 0}% do portfólio</span>
            </span>
          </span>
          {/* Mini funil: quantas em cada etapa */}
          <span className="mt-3 grid grid-cols-5 items-end gap-1" aria-label="Iniciativas por etapa">
            {ETAPAS_DA_MATRIZ.map((id, i) => {
              const def = ETAPAS.find(d => d.id === id)!
              return (
                <span key={id} className="flex flex-col items-center gap-1" title={`${NOME_CURTO[id]}: ${contagem[i]}`}>
                  <span className="text-[10.5px] font-bold tabular-nums text-beon-body">{contagem[i]}</span>
                  <span className="flex h-9 w-full items-end overflow-hidden rounded-md bg-stone-100">
                    <span className="w-full rounded-md" style={{ height: `${contagem[i] ? Math.max(12, (contagem[i] / maior) * 100) : 0}%`, background: def.cor }} />
                  </span>
                  <span className="w-full truncate text-center text-[9.5px] text-beon-muted">{NOME_CURTO[id].slice(0, 5)}</span>
                </span>
              )
            })}
          </span>
          <span className="mt-3 grid grid-cols-3 gap-1 border-t border-beon-line/70 pt-2.5 text-center">
            <span><span className="block text-[13px] font-bold tabular-nums text-beon-ink">{n(f.total.experimentosAtivos)}</span><span className="block text-[10px] text-beon-muted">experimentos</span></span>
            <span><span className="block text-[13px] font-bold tabular-nums text-beon-ink">{chegaram ? `${Math.round((avancaram / chegaram) * 100)}%` : '—'}</span><span className="block text-[10px] text-beon-muted">passaram do G1</span></span>
            <span><span className={cx('block text-[13px] font-bold tabular-nums', f.governanca.bloqueadas ? 'text-amber-700' : 'text-beon-ink')}>{n(f.governanca.bloqueadas)}</span><span className="block text-[10px] text-beon-muted">com bloqueio</span></span>
          </span>
        </>
      )}
    </button>
  )
}

function MatrizAreas({ v, area, onCelula }: { v: VisaoCdo; area: string; onCelula: (area: string, etapa: EtapaId) => void }) {
  const linhas = v.areas.filter(a => a.funil.total.iniciativasAtivas || a.funil.canceladas)
  const maior = Math.max(1, ...linhas.flatMap(a => a.funil.etapas.map(e => e.iniciativas)))
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] border-separate border-spacing-1 text-[12.5px]">
        <thead>
          <tr className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-beon-muted">
            <th className="px-2 py-1.5 text-left">Área</th>
            {ETAPAS_DA_MATRIZ.map(id => (
              <th key={id} className="px-2 py-1.5"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: ETAPAS.find(d => d.id === id)!.cor }} />{NOME_CURTO[id]}</span></th>
            ))}
            <th className="px-2 py-1.5 text-right">Ativas</th><th className="px-2 py-1.5 text-right">Benefício</th><th className="px-2 py-1.5 text-right">Canceladas</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map(a => (
            <tr key={a.id} className={cx(area === a.id && '[&>td]:bg-stone-100')}>
              <td className="rounded-l-xl px-2 py-1.5">
                <span className="flex items-center gap-2 font-semibold text-beon-ink"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: a.cor }} />{a.nome}</span>
              </td>
              {ETAPAS_DA_MATRIZ.map(id => {
                const e = a.funil.etapas.find(x => x.id === id)!
                const cor = ETAPAS.find(d => d.id === id)!.cor
                const forca = e.iniciativas / maior
                return (
                  <td key={id} className="p-0">
                    <button type="button" disabled={!e.iniciativas} onClick={() => onCelula(a.id, id)}
                      title={`${a.nome} · ${NOME_CURTO[id]}: ${e.iniciativas} iniciativas${e.beneficio ? ` · ${reais(e.beneficio)}` : ''}`}
                      className={cx('flex h-12 w-full flex-col items-center justify-center rounded-xl transition-transform enabled:hover:scale-[1.04]', focusRing)}
                      style={{ background: e.iniciativas ? `${cor}${Math.round(18 + forca * 200).toString(16).padStart(2, '0')}` : '#F5F5F4', color: forca > 0.55 ? '#fff' : '#1C1917' }}>
                      <span className="text-[15px] font-extrabold leading-none tabular-nums">{e.iniciativas || '·'}</span>
                      {e.beneficio > 0 && <span className="mt-0.5 text-[10px] font-medium tabular-nums opacity-80">{reais(e.beneficio)}</span>}
                    </button>
                  </td>
                )
              })}
              <td className="px-2 py-1.5 text-right text-[14px] font-extrabold tabular-nums text-beon-ink">{n(a.funil.total.iniciativasAtivas)}</td>
              <td className="px-2 py-1.5 text-right font-semibold tabular-nums text-beon-body">{a.funil.total.beneficio ? reais(a.funil.total.beneficio) : '—'}</td>
              <td className="rounded-r-xl px-2 py-1.5 text-right tabular-nums text-beon-muted">{n(a.funil.canceladas)}</td>
            </tr>
          ))}
          <tr className="[&>td]:border-t-2 [&>td]:border-beon-ink/80">
            <td className="px-2 py-2 font-extrabold uppercase tracking-[0.04em] text-beon-ink">Portfólio</td>
            {ETAPAS_DA_MATRIZ.map(id => {
              const e = v.geral.etapas.find(x => x.id === id)!
              return <td key={id} className="px-2 py-2 text-center"><span className="text-[15px] font-extrabold tabular-nums text-beon-ink">{n(e.iniciativas)}</span>{e.beneficio > 0 && <span className="block text-[10px] tabular-nums text-beon-muted">{reais(e.beneficio)}</span>}</td>
            })}
            <td className="px-2 py-2 text-right text-[15px] font-extrabold tabular-nums text-beon-ink">{n(v.geral.total.iniciativasAtivas)}</td>
            <td className="px-2 py-2 text-right font-bold tabular-nums text-beon-ink">{v.geral.total.beneficio ? reais(v.geral.total.beneficio) : '—'}</td>
            <td className="px-2 py-2 text-right tabular-nums text-beon-muted">{n(v.geral.canceladas)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function VisaoPorArea({ v, area, onArea, onCelula }: { v: VisaoCdo; area: string; onArea: (id: string) => void; onCelula: (area: string, etapa: EtapaId) => void }) {
  const total = v.geral.total.iniciativasAtivas
  const comDados = v.areas.filter(a => a.funil.total.iniciativasAtivas)
  return (
    <section className={cx(CARTAO, 'p-5 sm:p-6')} aria-labelledby="t-cdo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Rotulo><span id="t-cdo">Visão do CDO por área</span></Rotulo>
          <p className="mt-1 text-[20px] font-extrabold tracking-tight text-beon-ink">Quem conduz o portfólio e em que etapa está</p>
          <p className="text-[12.5px] text-beon-muted">Clique numa área para ver o funil só dela; numa célula da matriz, para ver as iniciativas.</p>
        </div>
        {/* Participação no portfólio */}
        <div className="w-full max-w-[520px]">
          <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-beon-muted">Participação nas iniciativas ativas</p>
          <div className="flex h-3 overflow-hidden rounded-full bg-stone-100">
            {comDados.map(a => <span key={a.id} style={{ width: `${(a.funil.total.iniciativasAtivas / (total || 1)) * 100}%`, background: a.cor }} title={`${a.nome}: ${a.funil.total.iniciativasAtivas}`} />)}
          </div>
          <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-beon-muted">
            {comDados.map(a => <span key={a.id} className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: a.cor }} />{a.nome} {Math.round((a.funil.total.iniciativasAtivas / (total || 1)) * 100)}%</span>)}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {v.areas.map(a => <CartaoArea key={a.id} a={a} total={total} selecionada={area === a.id} onSelecionar={() => onArea(area === a.id ? 'todas' : a.id)} />)}
      </div>

      <div className="mt-6">
        <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.08em] text-beon-muted">Matriz área × etapa · iniciativas e benefício potencial</p>
        <MatrizAreas v={v} area={area} onCelula={onCelula} />
      </div>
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
  const etapa = (id: EtapaId) => f.etapas.find(e => e.id === id)!
  const gate = (numero: number) => f.gates.find(g => g.numero === numero)!
  const alternar = (id: EtapaId) => setAberta(a => (a === id ? null : id))
  const escala = etapa('escala')

  return (
    <div className="mx-auto w-full max-w-[1560px] space-y-4 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Rotulo>Visão do CDO · Portfólio de inovação</Rotulo>
          <h2 className="mt-1 text-[28px] font-extrabold leading-tight tracking-tight text-beon-ink sm:text-[32px]">Funil de Inovação 360°<span className="text-beon-red">.</span></h2>
          <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-beon-muted">Onde cada iniciativa está na esteira da estratégia, quem conduz (beOn Labs, CRO, Hubs, Open Innovation, Startups e demais áreas) e como o portfólio se equilibra entre os direcionadores.</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-beon-body shadow-[0_0_0_1px_rgba(28,25,23,0.08)]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />Dados do Jira de {lidoEm}
        </span>
      </header>

      <SeletorDeArea v={visao} area={area} onArea={escolherArea} />
      {areaAtual && (
        <p className="flex flex-wrap items-center gap-2 px-1 text-[13px] text-beon-body">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: areaAtual.cor }} />
          Mostrando só <b className="font-semibold text-beon-ink">{areaAtual.nome}</b>
          {areaAtual.valoresNoJira.length > 0 && <span className="text-beon-muted">· no Jira: {areaAtual.valoresNoJira.join(', ')}</span>}
          <button type="button" onClick={() => escolherArea('todas')} className={cx('ml-1 rounded-full px-2.5 py-0.5 text-[12px] font-semibold text-beon-red hover:bg-beon-tint', focusRing)}>Ver todas as áreas</button>
        </p>
      )}

      {/* Números do portfólio */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-[1.3fr_1fr_1fr_1fr_1.15fr_1.4fr]">
        <div className="col-span-2 rounded-[22px] bg-gradient-to-br from-beon-red to-[#8F0F05] px-5 py-4 text-white shadow-[0_18px_36px_-20px_rgba(211,24,9,0.8)] md:col-span-1">
          <p className="text-[34px] font-extrabold leading-none tracking-[-0.02em] tabular-nums">{n(f.total.iniciativasAtivas)}</p>
          <p className="mt-2 text-[12.5px] font-semibold">iniciativas ativas no funil</p>
          <p className="mt-0.5 text-[11.5px] text-white/70">{n(f.canceladas)} canceladas ficam fora</p>
        </div>
        <Kpi valor={n(f.total.experimentosAtivos)} rotulo="experimentos ativos" detalhe="sem os cancelados" />
        <Kpi valor={n(f.total.diretorias)} rotulo="diretorias atendidas" detalhe="diferentes" />
        <Kpi valor={n(f.total.sponsors)} rotulo="sponsors" detalhe="diferentes" />
        <Kpi valor={f.total.beneficio ? reais(f.total.beneficio) : 'R$ —'} rotulo="benefício potencial" detalhe="experimentos não cancelados" />
        <div className={cx(CARTAO, 'col-span-2 min-w-0 px-5 py-4 md:col-span-1')}>
          <p className="text-[12.5px] font-semibold text-beon-body">Área solucionadora</p>
          <div className="mt-2"><Areas areas={f.total.areas} max={4} /></div>
        </div>
      </div>

      <VisaoPorArea v={visao} area={area} onArea={escolherArea}
        onCelula={(a, e) => { setArea(a); setAberta(e); setTimeout(() => document.getElementById('lista-etapa')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60) }} />

      <Governanca f={f} />
      <Foresight sinais={sinais} />

      {/* Esteira */}
      <section aria-labelledby="t-esteira" className="rounded-[26px] bg-stone-50/80 p-3 ring-1 ring-inset ring-stone-100 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <Rotulo><span id="t-esteira">Esteira de inovação{areaAtual ? ` · ${areaAtual.nome}` : ''}</span></Rotulo>
            <p className="text-[12.5px] text-beon-muted">Clique numa etapa para ver as iniciativas. Os gates mostram, das que chegaram à etapa, quantas já passaram.</p>
          </div>
          <p className="flex flex-wrap gap-3 text-[11.5px] text-beon-muted">
            {DIRECIONADORES.map(d => <span key={d.id} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: d.cor }} />{d.nome}</span>)}
          </p>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-[1240px] items-stretch gap-2">
            <div className="flex w-[200px] shrink-0"><Entradas e={etapa('radar')} selecionada={aberta === 'radar'} onSelecionar={() => alternar('radar')} /></div>
            <Seta />
            <div className="flex min-w-0 flex-1"><CartaoEtapa id="exploracao" e={etapa('exploracao')} selecionada={aberta === 'exploracao'} onSelecionar={() => alternar('exploracao')} /></div>
            <Diamante g={gate(1)} />
            <div className="flex min-w-0 flex-1"><CartaoEtapa id="experimentacao" e={etapa('experimentacao')} selecionada={aberta === 'experimentacao'} onSelecionar={() => alternar('experimentacao')} /></div>
            <Diamante g={gate(2)} />
            <div className="flex min-w-0 flex-1"><CartaoEtapa id="piloto" e={etapa('piloto')} selecionada={aberta === 'piloto'} onSelecionar={() => alternar('piloto')} /></div>
            <Diamante g={gate(3)} />
            <div className="flex w-[210px] shrink-0"><Escala e={escala} selecionada={aberta === 'escala'} onSelecionar={() => alternar('escala')} /></div>
          </div>
          {/* Retroalimentação */}
          <div className="relative mx-[100px] mt-3 min-w-[1040px]">
            <div className="absolute inset-x-0 top-0 h-5 rounded-b-[18px] border-x-2 border-b-2 border-beon-red/70" aria-hidden />
            <div className="relative flex justify-center pt-2.5">
              <span className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full bg-beon-redhi px-5 py-2 text-[12px] font-semibold text-white shadow-[0_10px_22px_-12px_rgba(179,20,7,0.9)]">
                Resultados e benefícios retroalimentam o portfólio e orientam novas decisões
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px]">{n(escala.iniciativas)} em escala · {escala.beneficio ? reais(escala.beneficio) : 'R$ —'}</span>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px]">{n(f.canceladas)} canceladas viram aprendizado</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {aberta && <div id="lista-etapa" className="scroll-mt-4"><ListaDaEtapa e={etapa(aberta)} jiraUrl={jiraUrl} /></div>}

      <p className="px-1 text-[11px] leading-relaxed text-beon-muted">
        A área vem do campo Lab Responsável (ou Time Responsável) da iniciativa no Jira; sem ele, do primeiro experimento. As áreas do CDO aparecem mesmo sem iniciativas;
        as demais áreas preenchidas no Jira entram como estão. A etapa vem do status da iniciativa no board de Ideação: Backlog é o radar de oportunidades; Em refinamento e Pronto para execução, a Exploração;
        Em experimentação, a Experimentação; Aguardando piloto e Em piloto, o Piloto; Em escala e Finalizado, a Escala. Diretorias, sponsors e áreas contam uma
        vez por etapa (no total, uma vez no portfólio). O direcionador vem da meta dos experimentos (Receita, NPS → Experiência do Cliente, EBITDA → Eficiência Operacional).
        {f.semEtapa > 0 && ` ${f.semEtapa} iniciativas com status fora das colunas conhecidas ficaram fora do funil.`}
      </p>
    </div>
  )
}
