'use client'

// As duas visões de controle da Exploração, com dados do Jira (lib/exploracao/painel.ts):
// 1. Painel: total em exploração, distribuição por laboratório e por área, etapas do processo, saídas e insights.
// 2. Portfólio: as oportunidades por laboratório e diretoria, com status, iniciativa e descrição.
// Paleta do painel beOn Labs (a mesma do deck Semanal).

import { CalendarDays, ChevronRight } from 'lucide-react'
import { cx, focusRing } from '@/components/ui'
import type { Contagem, GrupoDiretoria, GrupoPortfolio, ItemExploracao, PainelExploracao } from '@/lib/exploracao/painel'
import { useMemo, useState } from 'react'

const COR = { fundo: '#F7F3F2', tinta: '#1C1B1B', apagado: '#6E6767', vermelho: '#B3261E', rosa: '#FBE3E3', linha: '#ECE6E5', navy: '#1F2433' }
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

function Cartao({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cx('min-w-0 rounded-2xl bg-white shadow-[0_1px_3px_rgba(60,20,20,0.06)]', className)}>{children}</section>
}

function Barras({ titulo, itens }: { titulo: string; itens: Contagem[] }) {
  const max = Math.max(1, ...itens.map(i => i.quantidade))
  return (
    <Cartao className="px-6 py-5">
      <h3 className="text-[15px] font-bold" style={{ color: COR.tinta }}>{titulo}</h3>
      {itens.length ? (
        <ul className="mt-3 space-y-2.5">
          {itens.map((i, k) => (
            <li key={i.nome} className="grid grid-cols-[150px_1fr] items-center gap-3 sm:grid-cols-[180px_1fr]">
              <span className="truncate text-right text-[13px]" style={{ color: COR.apagado }} title={i.nome}>{i.nome}</span>
              <span className="flex items-center gap-3">
                <span className="h-[14px] rounded-full" style={{ width: `${Math.max(6, (i.quantidade / max) * 80)}%`, background: k === 0 ? COR.vermelho : '#D5CCCB' }} />
                <b className="text-[13px] tabular-nums" style={{ color: COR.tinta }}>{i.quantidade}</b>
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-[13px]" style={{ color: COR.apagado }}>Sem dados no Jira.</p>}
    </Cartao>
  )
}

function Etapas({ p }: { p: PainelExploracao }) {
  return (
    <Cartao className="px-5 py-5">
      <h3 className="text-[11px] font-extrabold tracking-[0.18em]" style={{ color: COR.vermelho }}>ETAPAS DO PROCESSO</h3>
      <div className="mt-3 flex items-stretch gap-1.5 overflow-x-auto pb-1">
        {p.etapas.map(e => {
          const gate = e.n === 4
          return (
            <div key={e.n} className="flex min-w-[150px] flex-1 items-stretch gap-1.5">
              <div className={cx('flex min-w-0 flex-1 flex-col justify-between rounded-xl px-3.5 py-3', gate ? 'border-2' : '')}
                style={{ background: gate ? '#FDEDEC' : '#F3F2F2', borderColor: gate ? COR.vermelho : undefined }}>
                <div className="flex items-start gap-2">
                  <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold', gate ? 'text-white' : 'border-2')}
                    style={gate ? { background: COR.vermelho } : { borderColor: COR.vermelho, color: COR.vermelho }}>{e.n}</span>
                  <span className="text-[13px] font-bold leading-4" style={{ color: COR.tinta }}>{e.nome}</span>
                </div>
                <p className="mt-4 flex items-baseline gap-1.5">
                  <b className="text-[22px] tabular-nums leading-none" style={{ color: COR.vermelho }}>{e.quantidade}</b>
                  <span className="text-[12px]" style={{ color: COR.apagado }}>{e.quantidade === 1 ? 'oportunidade' : 'oportunidades'}</span>
                </p>
              </div>
              <ChevronRight className="my-auto h-4 w-4 shrink-0 text-stone-300" aria-hidden />
            </div>
          )
        })}
        <div className="w-[200px] shrink-0 rounded-xl border px-4 py-3" style={{ borderColor: COR.linha }}>
          <p className="text-[10.5px] font-extrabold tracking-[0.16em]" style={{ color: COR.vermelho }}>SAÍDAS</p>
          <ul className="mt-1.5 space-y-0.5 text-[12.5px]" style={{ color: COR.apagado }}>
            <li><b className="mr-1 text-[14px] tabular-nums" style={{ color: COR.tinta }}>{p.saidas.experimentacao}</b>experimentação</li>
            <li><b className="mr-1 text-[14px] tabular-nums" style={{ color: COR.tinta }}>{p.saidas.outrasEsteiras}</b>outras esteiras</li>
            <li title={`Iniciativas canceladas sem virar experimento, nos últimos ${p.saidas.janelaCanceladasDias} dias`}>
              <b className="mr-1 text-[14px] tabular-nums" style={{ color: COR.tinta }}>{p.saidas.canceladas}</b>canceladas ({p.saidas.janelaCanceladasDias} dias)
            </li>
          </ul>
        </div>
      </div>
    </Cartao>
  )
}

export function PainelExploracaoView({ p, data }: { p: PainelExploracao; data: string }) {
  return (
    <div className="rounded-3xl p-5 sm:p-6" style={{ background: COR.fundo }}>
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <span className="text-[26px] font-bold tracking-tight" style={{ color: COR.vermelho }}>beOn Labs</span>
        <span className="hidden h-7 w-px sm:block" style={{ background: '#DCD3D2' }} />
        <span className="text-[14px]" style={{ color: COR.tinta }}>Painel: Exploração</span>
        <span className="inline-flex h-8 items-center gap-2 rounded-full border bg-white px-3.5 text-[13px] font-bold" style={{ borderColor: '#E9B8B8', color: COR.tinta }}>
          <CalendarDays className="h-4 w-4" style={{ color: '#C62828' }} aria-hidden />{data}
        </span>
        <span className="ml-auto inline-flex h-9 items-center rounded-full px-10 text-[14px] font-bold" style={{ background: COR.rosa, color: COR.tinta }}>1&nbsp;&nbsp;Exploração</span>
      </header>

      <div className="mt-5 grid gap-4 lg:grid-cols-[380px_1fr]">
        <Cartao className="flex flex-col justify-center px-10 py-8">
          <p className="text-[96px] font-extrabold leading-none tracking-tight tabular-nums" style={{ color: COR.vermelho }}>{p.total}</p>
          <p className="mt-2 text-[22px] font-bold leading-tight" style={{ color: COR.tinta }}>Oportunidades em</p>
          <p className="text-[22px] font-bold leading-tight" style={{ color: COR.vermelho }}>Exploração</p>
          <p className="mt-2 text-[20px] leading-snug" style={{ color: COR.tinta }}>
            {p.comBeneficio ? `${p.comBeneficio} com benefício potencial mapeado` : 'Com benefício potencial em análise'}
          </p>
        </Cartao>
        <div className="grid gap-4">
          <Barras titulo="Experimentos por laboratório" itens={p.porLab} />
          <Barras titulo="Experimentos por área solicitante" itens={p.porArea} />
        </div>
      </div>

      <div className="mt-4"><Etapas p={p} /></div>

      <Cartao className="mt-4 px-5 py-4">
        <h3 className="text-[14px] font-extrabold" style={{ color: COR.vermelho }}>INSIGHTS</h3>
        <div className="mt-2 grid gap-4 text-[13px] leading-5 md:grid-cols-3" style={{ color: COR.tinta }}>
          {p.insights.map(t => <p key={t}>{t}</p>)}
        </div>
      </Cartao>
    </div>
  )
}

// ── Portfólio ─────────────────────────────────────────────────────────────────

function Selo({ item }: { item: ItemExploracao }) {
  const backlog = item.status.startsWith('Backlog')
  return (
    <span title={`Status no Jira: ${item.statusJira}`}
      className={cx('inline-flex whitespace-nowrap rounded-full px-3 py-0.5 font-bold', backlog ? 'text-[10px]' : 'text-[11.5px]')}
      style={{ background: backlog ? '#FCEBDD' : '#FDE7E2', color: backlog ? '#9A4A12' : '#C2410C' }}>{item.status}</span>
  )
}

function Grupo({ g, jiraUrl }: { g: GrupoPortfolio; jiraUrl: string | null }) {
  return (
    <section className="overflow-hidden rounded-xl border" style={{ borderColor: COR.linha }}>
      <header className="flex items-center gap-3 border-l-4 px-4 py-1.5 text-white" style={{ background: COR.navy, borderColor: COR.vermelho }}>
        <b className="text-[14px]">{g.titulo}</b>
        {g.responsaveis.length > 0 && <span className="truncate text-[12px] text-white/75">Responsáveis: {g.responsaveis.join(' · ')}</span>}
        <b className="ml-auto whitespace-nowrap text-[12px]">{g.unidade === 'iniciativa' ? plural(g.quantidade, 'Iniciativa', 'Iniciativas') : plural(g.quantidade, 'Experimento', 'Experimentos')}</b>
      </header>
      <div className="min-w-[860px]">
        <div className="grid grid-cols-[200px_150px_260px_1fr] gap-3 border-b px-4 py-1.5 text-[11px] font-bold tracking-[0.12em]" style={{ borderColor: COR.linha, color: COR.apagado }}>
          <span>DIRETORIA</span><span>STATUS</span><span>INICIATIVA</span><span>DESCRIÇÃO</span>
        </div>
        {g.diretorias.map(d => (
          <div key={d.diretoria} className="flex gap-3 border-b px-4 py-2 last:border-b-0" style={{ borderColor: COR.linha }}>
            <div className="w-[200px] shrink-0 border-l-2 px-2.5 py-1" style={{ borderColor: COR.vermelho, background: '#F5F6F8' }}>
              <p className="text-[12.5px] font-bold uppercase" style={{ color: COR.vermelho }}>{d.diretoria}</p>
              <p className={cx('text-[11.5px]', !d.diretores.length && 'italic')} style={{ color: COR.apagado }}>{d.diretores.join(' / ') || 'A definir'}</p>
            </div>
            <ul className="min-w-0 flex-1 space-y-1">
              {d.itens.map(it => (
                <li key={it.key} className="grid grid-cols-[150px_260px_1fr] items-center gap-3 rounded px-1 py-0.5 odd:bg-[#FAFAFB]">
                  <span><Selo item={it} /></span>
                  {jiraUrl
                    ? <a href={`${jiraUrl}/browse/${it.key}`} target="_blank" rel="noreferrer" title={`Abrir ${it.key} no Jira`}
                        className={cx('truncate text-[13.5px] font-bold hover:underline', focusRing)} style={{ color: COR.tinta }}>{it.nome}</a>
                    : <span className="truncate text-[13.5px] font-bold" style={{ color: COR.tinta }}>{it.nome}</span>}
                  <span className="line-clamp-2 text-[12.5px]" style={{ color: COR.tinta }}>{it.descricao || '—'}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

export function PortfolioExploracaoView({ p, jiraUrl }: { p: PainelExploracao; jiraUrl: string | null }) {
  return (
    <Cartao className="px-5 py-6 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold tracking-[0.18em]" style={{ color: COR.apagado }}>BEON LABS · PORTFÓLIO DE EXPERIMENTOS</p>
          <h2 className="mt-2 text-[30px] font-bold tracking-tight" style={{ color: COR.tinta }}>Exploração</h2>
        </div>
        <div className="flex gap-6">
          <div className="border-r pr-6" style={{ borderColor: COR.linha }}>
            <p className="text-[32px] font-extrabold leading-none tabular-nums" style={{ color: COR.navy }}>{p.emEstruturacao}</p>
            <p className="mt-1 text-[12px] font-bold leading-tight" style={{ color: COR.tinta }}>Novas<br />iniciativas</p>
          </div>
          <div>
            <p className="text-[32px] font-extrabold leading-none tabular-nums" style={{ color: COR.vermelho }}>{p.direcionadas}</p>
            <p className="mt-1 text-[12px] font-bold leading-tight" style={{ color: COR.tinta }}>Direcionadas para<br />Experimentação</p>
          </div>
        </div>
      </header>
      <div className="mt-5 space-y-5 overflow-x-auto">
        {p.grupos.length
          ? p.grupos.map(g => <Grupo key={g.id} g={g} jiraUrl={jiraUrl} />)
          : <p className="text-[13px]" style={{ color: COR.apagado }}>Nenhuma oportunidade em exploração no Jira.</p>}
      </div>
    </Cartao>
  )
}

export function FiltroEntradaExploracao({ p, onChange }: { p: PainelExploracao; onChange: (entrada: string | null) => void }) {
  const [entrada, setEntrada] = useState<string>('TODAS')
  const opcoes = useMemo(() => p.porEntrada.filter(x => x.nome !== 'Sem Entrada'), [p.porEntrada])

  function selecionar(valor: string) {
    setEntrada(valor)
    onChange(valor === 'TODAS' ? null : valor)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-white px-4 py-3" style={{ borderColor: COR.linha }}>
      <span className="text-[12px] font-extrabold tracking-[0.12em]" style={{ color: COR.apagado }}>ENTRADA</span>
      <button type="button" onClick={() => selecionar('TODAS')} className={cx('rounded-full px-3 py-1.5 text-[12px] font-bold', entrada === 'TODAS' ? 'text-white' : 'border')} style={entrada === 'TODAS' ? { background: COR.vermelho } : { borderColor: COR.linha, color: COR.tinta }}>
        Todas ({p.total})
      </button>
      {opcoes.map(opcao => (
        <button key={opcao.nome} type="button" onClick={() => selecionar(opcao.nome)} className={cx('rounded-full px-3 py-1.5 text-[12px] font-bold', entrada === opcao.nome ? 'text-white' : 'border')} style={entrada === opcao.nome ? { background: COR.vermelho } : { borderColor: COR.linha, color: COR.tinta }}>
          {opcao.nome} ({opcao.quantidade})
        </button>
      ))}
    </div>
  )
}

export function ExplorarEntradaFiltrada({ p, data, jiraUrl }: { p: PainelExploracao; data: string; jiraUrl: string | null }) {
  const [entrada, setEntrada] = useState<string | null>(null)

  const filtrado = useMemo(() => {
    if (!entrada) return p
    const itens = p.grupos.flatMap(g => g.diretorias.flatMap(d => d.itens)).filter(i => i.entrada === entrada)
    const porLab = contarVisao(itens.filter(i => i.tipo === 'epic').map(i => i.lab))
    const porArea = contarVisao(itens.map(i => i.area))
    const porEntrada = contarVisao(itens.map(i => i.entrada))
    const grupos = p.grupos.map(g => {
      const diretorias = diretoriasVisao(itens.filter(i => g.diretorias.some(d => d.itens.some(x => x.key === i.key))))
      return { ...g, quantidade: diretorias.reduce((n, d) => n + d.itens.length, 0), diretorias }
    }).filter(g => g.quantidade > 0)
    return {
      ...p,
      total: itens.length,
      emEstruturacao: itens.filter(i => i.tipo === 'iniciativa').length,
      direcionadas: itens.filter(i => i.tipo === 'epic').length,
      comBeneficio: itens.filter(i => i.beneficio).length,
      porLab,
      porArea,
      porEntrada,
      grupos,
    }
  }, [p, entrada])

  return (
    <>
      <FiltroEntradaExploracao p={p} onChange={setEntrada} />
      <PainelExploracaoView p={filtrado} data={data} />
      <PortfolioExploracaoView p={filtrado} jiraUrl={jiraUrl} />
    </>
  )
}

function contarVisao(valores: (string | null)[]): Contagem[] {
  const mapa = new Map<string, number>()
  for (const valor of valores) if (valor) mapa.set(valor, (mapa.get(valor) ?? 0) + 1)
  return [...mapa.entries()].map(([nome, quantidade]) => ({ nome, quantidade })).sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'))
}

function diretoriasVisao(itens: ItemExploracao[]): GrupoDiretoria[] {
  const mapa = new Map<string, ItemExploracao[]>()
  for (const item of itens) {
    const diretoria = item.area ?? 'A definir'
    mapa.set(diretoria, [...(mapa.get(diretoria) ?? []), item])
  }
  return [...mapa.entries()].map(([diretoria, lista]) => ({
    diretoria,
    diretores: [...new Set(lista.map(i => i.diretor).filter((v): v is string => !!v))],
    itens: lista,
  }))
}
