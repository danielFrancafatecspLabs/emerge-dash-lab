'use client'

// Experimentos ativos: a vitrine da Comunidade para o que o beOn Labs está testando agora (Epics em andamento ou em
// validação no Jira). Mostra só o que a Comunidade pode ver: nome, Iniciativa, descrição, fase, sponsor, diretoria e
// os links de ficha e relatório que os admins cadastram. O restante do portfólio continua restrito.

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, ArrowUpRight, Building2, FileText, Mail, Search, SearchX, X } from 'lucide-react'
import type { ExperimentoDetalhado, FaseDoExperimento, LinksDoExperimento } from '@/lib/community/experimentos-ativos'
import { api, errorMessage } from '@/components/comunidade/api'
import { CardDoExperimento, DetalheDoExperimento, FASE } from '@/components/comunidade/experimentos/Experimento'
import { CoverArt } from '@/components/comunidade/visuals'
import { JiraIndisponivel } from '@/components/jira/JiraIndisponivel'
import { LeituraDoJira } from '@/components/jira/LeituraDoJira'
import { CONTATOS_DO_JIRA } from '@/lib/jira-contatos'
import { Skeleton, cx, focusRing } from '@/components/ui'

interface Resposta { itens: ExperimentoDetalhado[]; atualizadoEm: string | null; podeEditarLinks: boolean }

/** Quem procurar quando um experimento não aparece na lista. */
const RESPONSAVEL = CONTATOS_DO_JIRA[0]

const sem = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/**
 * Coluna lateral (desktop): aproveita o espaço à direita da lista com o que a Comunidade mais procura — as
 * diretorias com experimentos em teste, os documentos já publicados e o caminho para tirar dúvidas.
 */
function Lateral({ itens, diretoria, onDiretoria, onAbrir }: {
  itens: ExperimentoDetalhado[]
  diretoria: string | null
  onDiretoria: (d: string | null) => void
  onAbrir: (chave: string) => void
}) {
  const diretorias = useMemo(() => {
    const cont = new Map<string, number>()
    for (const e of itens) if (e.diretoria) cont.set(e.diretoria, (cont.get(e.diretoria) ?? 0) + 1)
    return [...cont.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [itens])
  const maior = diretorias[0]?.[1] ?? 1
  const comDocs = useMemo(() => itens.filter(e => e.links.ficha || e.links.relatorio).slice(0, 4), [itens])
  const recentes = useMemo(() => [...itens].sort((a, b) => (b.atualizadoEm ?? '').localeCompare(a.atualizadoEm ?? '')).slice(0, 4), [itens])

  return (
    <aside className="hidden space-y-4 lg:block" aria-label="Resumo dos experimentos">
      <section className="rounded-[24px] border border-beon-line bg-white p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-beon-muted">Por diretoria</h2>
          {diretoria && (
            <button type="button" onClick={() => onDiretoria(null)} className={cx('text-[11.5px] font-semibold text-beon-red hover:underline', focusRing)}>ver todas</button>
          )}
        </div>
        {!diretorias.length ? (
          <p className="mt-3 text-[13px] text-beon-muted">Nenhuma diretoria informada nos experimentos ativos.</p>
        ) : (
          <ul className="mt-3 space-y-1">
            {diretorias.map(([d, n]) => {
              const ativa = diretoria === d
              return (
                <li key={d}>
                  <button type="button" aria-pressed={ativa} onClick={() => onDiretoria(ativa ? null : d)}
                    className={cx('group/dir w-full rounded-xl px-2 py-2 text-left transition-colors', ativa ? 'bg-beon-tint' : 'hover:bg-beon-soft', focusRing)}>
                    <span className="flex items-center gap-2">
                      <Building2 className={cx('h-3.5 w-3.5 shrink-0', ativa ? 'text-beon-red' : 'text-beon-muted')} aria-hidden />
                      <span className={cx('min-w-0 flex-1 truncate text-[13px]', ativa ? 'font-bold text-beon-red' : 'font-semibold text-beon-ink')}>{d}</span>
                      <span className="shrink-0 text-[12px] font-bold tabular-nums text-beon-muted">{n}</span>
                    </span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-beon-soft" aria-hidden>
                      <span className={cx('block h-full rounded-full', ativa ? 'bg-beon-red' : 'bg-beon-ink/25')} style={{ width: `${Math.max(8, Math.round((n / maior) * 100))}%` }} />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="rounded-[24px] border border-beon-line bg-white p-5">
        <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-beon-muted">Documentos publicados</h2>
        {!comDocs.length ? (
          <p className="mt-3 text-[13px] leading-relaxed text-beon-muted">A ficha e o relatório são publicados pelo time do Lab assim que ficam prontos.</p>
        ) : (
          <ul className="mt-3 space-y-1">
            {comDocs.map(e => (
              <li key={e.chave}>
                <button type="button" onClick={() => onAbrir(e.chave)}
                  className={cx('group/doc flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-beon-soft', focusRing)}>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-beon-tint text-beon-red"><FileText className="h-4 w-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-beon-ink group-hover/doc:text-beon-red">{e.nome}</span>
                    <span className="block truncate text-[11.5px] text-beon-muted">{e.links.ficha && e.links.relatorio ? 'Ficha e relatório' : e.links.ficha ? 'Ficha' : 'Relatório'}</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-beon-muted" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-[24px] border border-beon-line bg-white p-5">
        <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-beon-muted">Mexeu por último</h2>
        <ul className="mt-3 space-y-1">
          {recentes.map(e => (
            <li key={e.chave}>
              <button type="button" onClick={() => onAbrir(e.chave)}
                className={cx('group/rec flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-beon-soft', focusRing)}>
                <span className={cx('h-2 w-2 shrink-0 rounded-full', FASE[e.fase].ponto)} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-beon-ink group-hover/rec:text-beon-red">{e.nome}</span>
                  <span className="block truncate text-[11.5px] text-beon-muted">{e.diretoria ?? 'Diretoria não informada'}</span>
                </span>
                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-beon-muted">{e.chave}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative overflow-hidden rounded-[24px] bg-beon-ink p-5 text-white">
        <CoverArt seed="experimentos-ativos" pattern="orbita" tone="ink" className="pointer-events-none absolute inset-0 h-full w-full opacity-40" />
        <div className="relative">
          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-white/50">Não achou o seu?</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/80">
            Fale com <strong className="font-bold text-white">{RESPONSAVEL.nome}</strong> para incluir o experimento na vitrine.
          </p>
          <a href={`mailto:${RESPONSAVEL.email}?subject=${encodeURIComponent('Meu experimento não aparece em Experimentos ativos')}`}
            className={cx('mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-bold text-beon-ink transition-transform hover:-translate-y-0.5', focusRing)}>
            <Mail className="h-4 w-4" aria-hidden />Enviar e-mail
          </a>
        </div>
      </section>
    </aside>
  )
}

function Topo({ dados, falhou }: { dados: Resposta | null; falhou?: boolean }) {
  const itens = dados?.itens ?? []
  const andamento = itens.filter(e => e.fase === 'Em andamento').length
  const validacao = itens.length - andamento
  const iniciativas = new Set(itens.map(e => e.iniciativaChave ?? e.chave)).size
  const diretorias = new Set(itens.map(e => e.diretoria).filter(Boolean)).size
  const comDocs = itens.filter(e => e.links.ficha || e.links.relatorio).length
  const pct = (n: number) => (itens.length ? Math.round((n / itens.length) * 100) : 0)
  return (
    <section className="relative overflow-hidden rounded-[32px] border border-beon-line bg-white">
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-beon-tint blur-2xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-amber-50 blur-3xl" aria-hidden />
      <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-beon-tint px-3 py-1 text-[12px] font-bold uppercase tracking-[0.12em] text-beon-red">
            <span className="relative flex h-2 w-2" aria-hidden><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-beon-red opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-beon-red" /></span>
            Direto do Jira
          </p>
          <h1 className="mt-4 text-[38px] font-extrabold leading-[1.02] tracking-tight text-beon-ink sm:text-[56px]">
            Experimentos<br />ativos<span className="text-beon-red">.</span>
          </h1>
          <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-beon-body sm:text-lg">
            O que o beOn Labs está testando agora: a ideia, quem patrocina, em que fase está e, quando já publicados, a ficha e o relatório
            de cada experimento.
          </p>
          <LeituraDoJira className="mt-4" />
        </div>

        {!falhou && <div className="rounded-[26px] border border-beon-line bg-white/80 p-5 shadow-sm backdrop-blur sm:p-6">
          {!dados ? <Skeleton className="h-48 rounded-2xl" /> : (
            <>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div className="rounded-2xl bg-emerald-50 p-4">
                  <p className="text-[42px] font-extrabold leading-none tabular-nums text-emerald-800">{andamento}</p>
                  <p className="mt-1 text-xs font-semibold text-emerald-900">Em andamento</p>
                </div>
                <ArrowRight className="h-5 w-5 text-beon-muted" aria-hidden />
                <div className="rounded-2xl bg-amber-50 p-4">
                  <p className="text-[42px] font-extrabold leading-none tabular-nums text-amber-800">{validacao}</p>
                  <p className="mt-1 text-xs font-semibold text-amber-900">Em validação</p>
                </div>
              </div>
              <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-beon-soft" role="img" aria-label={`${pct(andamento)}% em andamento, ${pct(validacao)}% em validação`}>
                <span className="bg-emerald-500" style={{ width: `${pct(andamento)}%` }} />
                <span className="bg-amber-400" style={{ width: `${pct(validacao)}%` }} />
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div><dd className="text-xl font-extrabold tabular-nums text-beon-ink">{iniciativas}</dd><dt className="text-[11px] text-beon-muted">iniciativas</dt></div>
                <div><dd className="text-xl font-extrabold tabular-nums text-beon-ink">{diretorias}</dd><dt className="text-[11px] text-beon-muted">diretorias</dt></div>
                <div><dd className="text-xl font-extrabold tabular-nums text-beon-ink">{comDocs}</dd><dt className="text-[11px] text-beon-muted">com documentos</dt></div>
              </dl>
            </>
          )}
        </div>}
      </div>
    </section>
  )
}

function Pagina() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const [dados, setDados] = useState<Resposta | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [fase, setFase] = useState<FaseDoExperimento | 'todas'>('todas')
  const [diretoria, setDiretoria] = useState<string | null>(null)
  const aberto = params.get('exp')

  const carregar = useCallback(() => {
    setErro(null)
    api<Resposta>('/community/experimentos-ativos').then(setDados).catch(e => setErro(errorMessage(e)))
  }, [])
  useEffect(() => { carregar() }, [carregar])

  const diretorias = useMemo(() => {
    const cont = new Map<string, number>()
    for (const e of dados?.itens ?? []) if (e.diretoria) cont.set(e.diretoria, (cont.get(e.diretoria) ?? 0) + 1)
    return [...cont.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [dados])

  const filtrados = useMemo(() => {
    const q = sem(busca.trim())
    return (dados?.itens ?? []).filter(e =>
      (fase === 'todas' || e.fase === fase)
      && (!diretoria || e.diretoria === diretoria)
      && (!q || sem([e.nome, e.iniciativa, e.descricao, e.sponsor, e.diretoria].filter(Boolean).join(' ')).includes(q)))
  }, [dados, busca, fase, diretoria])

  const filtrando = fase !== 'todas' || !!diretoria || !!busca.trim()
  const selecionado = dados?.itens.find(e => e.chave === aberto) ?? null

  const abrir = (chave: string) => router.push(`${pathname}?exp=${encodeURIComponent(chave)}`, { scroll: false })
  const fechar = useCallback(() => router.push(pathname, { scroll: false }), [router, pathname])
  const atualizarLinks = (chave: string, links: LinksDoExperimento) =>
    setDados(d => d && { ...d, itens: d.itens.map(e => (e.chave === chave ? { ...e, links } : e)) })
  const limpar = () => { setBusca(''); setFase('todas'); setDiretoria(null) }

  const chip = (ativo: boolean) => cx('inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors', focusRing,
    ativo ? 'bg-beon-ink text-white' : 'border border-beon-line bg-white text-beon-body hover:bg-beon-soft')

  return (
    <div className="w-full max-w-[1680px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      <Topo dados={dados} falhou={!!erro && !dados} />

      {/* Filtros */}
      <div className="sticky top-14 z-20 -mx-4 mt-6 border-b border-beon-line bg-white/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 md:top-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-beon-muted" aria-hidden />
            <label htmlFor="busca-exp" className="sr-only">Buscar experimento</label>
            <input id="busca-exp" type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar experimento, sponsor, iniciativa…"
              className={cx('h-10 w-full rounded-full border border-beon-line bg-white pl-10 pr-3 text-sm text-beon-ink placeholder:text-beon-muted focus:border-beon-ink/30 focus:outline-none', focusRing)} />
          </div>
          <div className="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 [scrollbar-width:none]" role="group" aria-label="Fase">
            {(['todas', 'Em andamento', 'Em validação'] as const).map(f => (
              <button key={f} type="button" aria-pressed={fase === f} onClick={() => setFase(f)} className={chip(fase === f)}>
                {f !== 'todas' && <span className={cx('h-2 w-2 rounded-full', FASE[f].ponto)} aria-hidden />}{f === 'todas' ? 'Todas as fases' : f}
              </button>
            ))}
          </div>
          {filtrando && (
            <button type="button" onClick={limpar} className={cx('ml-auto inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-beon-red hover:bg-beon-tint', focusRing)}>
              <X className="h-4 w-4" aria-hidden />Limpar filtros
            </button>
          )}
        </div>
        {diretorias.length > 1 && (
          <div className="mt-2 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]" role="group" aria-label="Diretoria">
            {diretorias.map(([d, n]) => (
              <button key={d} type="button" aria-pressed={diretoria === d} onClick={() => setDiretoria(x => (x === d ? null : d))} className={cx(chip(diretoria === d), 'h-8 text-[12px]')}>
                {d}<span className={cx('tabular-nums', diretoria === d ? 'text-white/70' : 'text-beon-muted')}>{n}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0" aria-live="polite">
          {erro && !dados ? (
            <div className="py-6"><JiraIndisponivel /></div>
          ) : !dados ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-[380px] rounded-[26px]" />)}</div>
          ) : !dados.itens.length ? (
            <div className="rounded-[28px] border border-beon-line px-6 py-16 text-center text-beon-body">Nenhum experimento em andamento ou em validação no momento.</div>
          ) : !filtrados.length ? (
            <div className="rounded-[28px] border border-dashed border-beon-line px-6 py-14 text-center">
              <p className="font-semibold text-beon-ink">Nenhum experimento com esses filtros.</p>
              <button type="button" onClick={limpar} className={cx('mt-3 text-sm font-semibold text-beon-red hover:underline', focusRing)}>Limpar filtros</button>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-beon-muted">
                {filtrados.length} {filtrados.length === 1 ? 'experimento' : 'experimentos'}{filtrando ? ' com esses filtros' : ', do mais recentemente movimentado ao mais antigo'}.
              </p>
              <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {filtrados.map((e, i) => {
                  const destaque = !filtrando && i === 0
                  return (
                    <li key={e.chave} className={cx(destaque && 'sm:col-span-2 xl:col-span-3')}>
                      <CardDoExperimento e={e} destaque={destaque} onAbrir={() => abrir(e.chave)} />
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>

        <div className="lg:sticky lg:top-20">
          <Lateral itens={dados?.itens ?? []} diretoria={diretoria} onDiretoria={setDiretoria} onAbrir={abrir} />
        </div>
      </div>

      {/* Quem não achou o próprio experimento sabe a quem recorrer. */}
      <section aria-labelledby="t-nao-encontrou" className="relative mt-12 overflow-hidden rounded-[32px] border border-beon-red/20 bg-beon-tint px-6 py-9 sm:px-12 sm:py-12">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/60 blur-2xl" aria-hidden />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="flex gap-5">
            <span className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-white text-beon-red shadow-sm sm:flex"><SearchX className="h-8 w-8" aria-hidden /></span>
            <div>
              <h2 id="t-nao-encontrou" className="text-[28px] font-extrabold leading-tight tracking-tight text-beon-ink sm:text-[36px]">
                Não encontrou seu experimento por aqui?
              </h2>
              <p className="mt-2 max-w-2xl text-[17px] leading-relaxed text-beon-body sm:text-lg">
                Por gentileza, entre em contato com <strong className="font-bold text-beon-ink">{RESPONSAVEL.nome}</strong>.
              </p>
            </div>
          </div>
          <a href={`mailto:${RESPONSAVEL.email}?subject=${encodeURIComponent('Meu experimento não aparece em Experimentos ativos')}`}
            className={cx('inline-flex h-14 items-center justify-center gap-2.5 rounded-full bg-beon-red px-7 text-[16px] font-bold text-white shadow-lg shadow-beon-red/20 transition-transform hover:-translate-y-0.5 hover:bg-beon-redhi', focusRing)}>
            <Mail className="h-5 w-5" aria-hidden />{RESPONSAVEL.email}
          </a>
        </div>
      </section>

      <section className="mt-6 grid gap-4 rounded-[28px] bg-beon-soft p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-beon-red shadow-sm"><FileText className="h-6 w-6" aria-hidden /></span>
        <div>
          <p className="font-bold text-beon-ink">De onde vêm esses dados</p>
          <p className="mt-1 text-sm leading-relaxed text-beon-body">
            Os experimentos, fases, sponsors e diretorias vêm do board de Experimentação do Jira e se atualizam sozinhos. A ficha e o relatório
            são publicados pelo time do beOn Labs assim que ficam prontos. Custos, benefícios e o restante do portfólio não aparecem aqui.
          </p>
        </div>
      </section>

      {selecionado && dados && (
        <DetalheDoExperimento e={selecionado} podeEditar={dados.podeEditarLinks} onFechar={fechar} onLinks={l => atualizarLinks(selecionado.chave, l)} />
      )}
    </div>
  )
}

export default function ExperimentosAtivosPage() {
  return <Suspense fallback={null}><Pagina /></Suspense>
}
