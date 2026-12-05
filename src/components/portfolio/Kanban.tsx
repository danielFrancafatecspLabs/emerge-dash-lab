'use client'

// Kanban de um board do Jira (Iniciativas ou Experimentos): uma coluna por coluna do board, com a
// contagem e o benefício somado; com "Raias", uma linha por valor do campo escolhido.

import { CalendarClock, CalendarDays, ChevronsLeftRight, CornerDownRight } from 'lucide-react'
import { Avatar, cx, focusRing } from '@/components/ui'
import { corDoLab } from '@/lib/semanal-deck'
import {
  agrupar, CAMPO, faixaPrazo, filhosDe, formatarData, formatarValor, IMPACTO_LABEL, maeDe, type Contexto,
} from '@/lib/portfolio/filtros'
import type { ColunaBoard, ItemPortfolio } from '@/lib/portfolio/tipos'
import { COR_SITUACAO, SeloBloqueado } from './Comum'

const LARGURA = 296
const RECOLHIDA = 48

/** Iniciais do nome, para o selo do cartão. */
function iniciais(nome: string) {
  const p = nome.replace(/[—–-].*$/, '').split(/\s+/).filter(w => w.length > 2 || /^[A-Z0-9]/.test(w))
  return ((p[0]?.[0] ?? '') + (p[1]?.[0] ?? '')).toUpperCase() || nome.slice(0, 2).toUpperCase()
}

/** Selo redondo com a cor do lab responsável (cinza quando o lab não está preenchido). */
function Selo({ item }: { item: ItemPortfolio }) {
  const cor = corDoLab(item.lab)
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold"
      style={{ background: `${cor}1F`, color: cor }} aria-hidden>{iniciais(item.nome)}</span>
  )
}

function Subtitulo({ item, ctx }: { item: ItemPortfolio; ctx: Contexto }) {
  if (item.tipo === 'experimento') {
    const mae = maeDe(item, ctx)
    return (
      <p className="flex min-w-0 items-center gap-1 text-[11.5px] text-beon-muted" title={mae ? `Iniciativa ${mae.key}: ${mae.nome}` : undefined}>
        <span className="shrink-0 font-medium tabular-nums">{item.key}</span>
        {mae && <><CornerDownRight className="h-3 w-3 shrink-0" aria-hidden /><span className="truncate">{mae.nome}</span></>}
        {!mae && item.lab && <span className="truncate">· {item.lab}</span>}
      </p>
    )
  }
  const filhos = filhosDe(item, ctx)
  return (
    <p className="flex min-w-0 items-center gap-1 text-[11.5px] text-beon-muted">
      <span className="shrink-0 font-medium tabular-nums">{item.key}</span>
      <span className="truncate">· {item.lab ?? (filhos.length === 0 ? 'sem experimento' : filhos.length === 1 ? '1 experimento' : `${filhos.length} ciclos`)}</span>
    </p>
  )
}

/** Data do cartão: o prazo quando há (vencido em vermelho), senão quando entrou no Jira. */
function Data({ item, ctx }: { item: ItemPortfolio; ctx: Contexto }) {
  const prazo = faixaPrazo(item.prazo, item.situacao, ctx.hoje)
  if (item.prazo && prazo !== 'Encerrado') {
    return (
      <span className={cx('inline-flex items-center gap-1 text-[11.5px]', prazo === 'Vencido' ? 'font-semibold text-beon-red' : 'text-beon-muted')}
        title={prazo === 'Vencido' ? 'Prazo vencido' : 'Prazo'}>
        <CalendarClock className="h-3.5 w-3.5" aria-hidden />{formatarData(item.prazo)}
      </span>
    )
  }
  if (!item.criadoEm) return null
  return <span className="inline-flex items-center gap-1 text-[11.5px] text-beon-muted" title="Criado em"><CalendarDays className="h-3.5 w-3.5" aria-hidden />{formatarData(item.criadoEm)}</span>
}

export function Cartao({ item, ctx, onAbrir }: { item: ItemPortfolio; ctx: Contexto; onAbrir: (item: ItemPortfolio) => void }) {
  const motivo = item.tipo === 'experimento' ? item.motivoBloqueio ?? item.sinaisBloqueio[0] ?? null : null
  const impacto = item.impacto ? IMPACTO_LABEL[item.impacto] ?? item.impacto : null
  const filhos = item.tipo === 'iniciativa' ? filhosDe(item, ctx) : []
  return (
    <button
      type="button"
      onClick={() => onAbrir(item)}
      className={cx(
        'group block w-full rounded-[18px] bg-white p-3.5 text-left shadow-[0_1px_2px_rgba(28,25,23,0.05),0_0_0_1px_rgba(28,25,23,0.04)] transition',
        'hover:-translate-y-px hover:shadow-[0_10px_24px_-12px_rgba(28,25,23,0.28),0_0_0_1px_rgba(28,25,23,0.06)]',
        focusRing,
      )}
    >
      <div className="flex items-start gap-2.5">
        <Selo item={item} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-beon-ink">{item.nome}</p>
          <Subtitulo item={item} ctx={ctx} />
        </div>
      </div>

      {filhos.length > 0 && (
        <div className="mt-3 flex gap-1" aria-label="Situação dos experimentos">
          {filhos.map(f => (
            <span key={f.key} className="h-1 flex-1 rounded-full" style={{ background: COR_SITUACAO[f.situacao] }} title={`${f.key} · ${f.status}`} />
          ))}
        </div>
      )}

      {(item.bloqueado || impacto) && (
        <div className="mt-2.5">
          {item.bloqueado ? <SeloBloqueado motivo={motivo} /> : <span className="inline-flex rounded-full bg-beon-soft px-2 py-0.5 text-[11px] font-medium text-beon-body">{impacto}</span>}
        </div>
      )}

      <div className="mt-3 flex items-center gap-2">
        <span className={cx('text-[15px] font-semibold tracking-tight tabular-nums', item.beneficio ? 'text-beon-ink' : 'text-beon-muted/50')}>
          {item.beneficio ? formatarValor(item.beneficio) : 'R$ —'}
        </span>
        <span className="ml-auto flex items-center gap-2">
          <Data item={item} ctx={ctx} />
          {item.sponsor && <span title={`Sponsor: ${item.sponsor}`}><Avatar nome={item.sponsor} size={24} /></span>}
        </span>
      </div>
    </button>
  )
}

/** Nome da coluna em caixa de frase: o Jira mistura "BACKLOG", "Em refinamento", "PRONTO PARA EXECUÇÃO". */
function nomeDaColuna(nome: string) {
  const n = nome.trim().toLocaleLowerCase('pt-BR')
  return n.charAt(0).toLocaleUpperCase('pt-BR') + n.slice(1)
}

/** Altura fixa do cabeçalho, para as colunas (e as raias) ficarem alinhadas. */
const ALTURA_CABECALHO = 64

function Cabecalho({ col, itens, totalBeneficio, fechada, onAlternar }: {
  col: ColunaBoard; itens: ItemPortfolio[]; totalBeneficio: number; fechada: boolean; onAlternar: () => void
}) {
  const soma = itens.reduce((s, i) => s + (i.beneficio ?? 0), 0)
  const nome = nomeDaColuna(col.nome)
  const cor = COR_SITUACAO[col.situacao]
  if (fechada) {
    return (
      <button
        type="button"
        onClick={onAlternar}
        title={`Mostrar a coluna ${nome}`}
        className={cx('flex h-full w-full flex-col items-center gap-2.5 overflow-hidden rounded-[22px] bg-stone-100/90 py-3.5 text-beon-body hover:bg-stone-200/70', focusRing)}
      >
        <span className="h-2 w-2 rounded-full" style={{ background: cor }} aria-hidden />
        <span className="rounded-full bg-white px-1.5 text-[11px] font-semibold tabular-nums text-beon-ink shadow-sm">{itens.length}</span>
        <span className="text-[12.5px] font-semibold [writing-mode:vertical-rl]">{nome}</span>
      </button>
    )
  }
  const parte = totalBeneficio > 0 ? soma / totalBeneficio : 0
  return (
    <div className="flex flex-col justify-center px-2 pt-1" style={{ height: ALTURA_CABECALHO }} title={col.descricao}>
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: cor }} aria-hidden />
        <h3 className="min-w-0 truncate text-[14px] font-semibold text-beon-ink">{nome}</h3>
        <span className="rounded-full bg-white px-2 py-0.5 text-[11.5px] font-semibold tabular-nums text-beon-ink shadow-[0_0_0_1px_rgba(28,25,23,0.06)]" title={`${itens.length} nesta coluna`}>{itens.length}</span>
        <button type="button" onClick={onAlternar} title="Recolher a coluna" aria-label={`Recolher a coluna ${nome}`}
          className={cx('ml-auto rounded-full p-1 text-beon-muted hover:bg-white hover:text-beon-ink', focusRing)}>
          <ChevronsLeftRight className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <p className="mt-1 flex items-baseline gap-1.5 pl-4 text-[12px] text-beon-muted">
        <span className={cx('font-semibold tabular-nums', soma ? 'text-beon-ink' : 'text-beon-muted/60')}>{soma ? formatarValor(soma) : 'R$ —'}</span>
        <span>benefício potencial</span>
        {soma > 0 && <span className="ml-auto tabular-nums">{Math.round(parte * 100)}%</span>}
      </p>
    </div>
  )
}

export function Kanban({ itens, colunas, ctx, raias, alternadas, filtrando, onAlternarColuna, onAbrir }: {
  itens: ItemPortfolio[]
  colunas: ColunaBoard[]
  ctx: Contexto
  /** Há busca ou filtro ativo: colunas vazias começam recolhidas. */
  filtrando: boolean
  /** Campo das raias (null = sem raias). */
  raias: string | null
  alternadas: string[]
  onAlternarColuna: (id: string) => void
  onAbrir: (item: ItemPortfolio) => void
}) {
  const porColuna = (lista: ItemPortfolio[]) => {
    const m = new Map<string, ItemPortfolio[]>(colunas.map(c => [c.id, []]))
    for (const i of lista) m.get(i.coluna)?.push(i)
    return m
  }
  const totais = porColuna(itens)
  const totalBeneficio = itens.reduce((s, i) => s + (i.beneficio ?? 0), 0)
  // Recolhidas por padrão: Cancelado e, com filtros, as colunas vazias. Clicar inverte o padrão da coluna.
  const recolhida = (c: ColunaBoard) =>
    (c.situacao === 'cancelado' || (filtrando && (totais.get(c.id)?.length ?? 0) === 0)) !== alternadas.includes(c.id)
  const largura = (c: ColunaBoard) => (recolhida(c) ? RECOLHIDA : LARGURA)

  if (!raias) {
    const mapa = totais
    return (
      <div className="flex h-full min-h-0 gap-3 overflow-x-auto px-4 pb-4 pt-3 sm:px-6">
        {colunas.map(c => {
          const lista = mapa.get(c.id) ?? []
          const fechada = recolhida(c)
          return (
            <section key={c.id} aria-label={`Coluna ${c.nome}`}
              className={cx('flex h-full min-h-0 shrink-0 flex-col', !fechada && 'rounded-[22px] bg-stone-100/90 p-2')} style={{ width: largura(c) }}>
              <div className={cx('shrink-0', fechada ? 'h-full' : 'mb-1')}>
                <Cabecalho col={c} itens={lista} totalBeneficio={totalBeneficio} fechada={fechada} onAlternar={() => onAlternarColuna(c.id)} />
              </div>
              {!fechada && (
                <div className="-mx-1 min-h-0 flex-1 space-y-2 overflow-y-auto px-1 pb-1">
                  {lista.map(i => <Cartao key={i.key} item={i} ctx={ctx} onAbrir={onAbrir} />)}
                  {lista.length === 0 && <p className="px-2 py-6 text-center text-xs text-beon-muted">Nada nesta coluna com os filtros atuais.</p>}
                </div>
              )}
            </section>
          )
        })}
      </div>
    )
  }

  const grupos = agrupar(itens, raias, ctx)
  return (
    <div className="h-full min-h-0 overflow-auto">
      <div className="min-w-max px-4 pb-6 sm:px-6">
        <div className="sticky top-0 z-10 flex gap-3 bg-white pb-1 pt-3">
          {colunas.map(c => (
            <div key={c.id} className={cx('shrink-0', !recolhida(c) && 'rounded-[22px] bg-stone-100/90 px-2')} style={{ width: largura(c), height: ALTURA_CABECALHO }}>
              <Cabecalho col={c} itens={totais.get(c.id) ?? []} totalBeneficio={totalBeneficio} fechada={recolhida(c)} onAlternar={() => onAlternarColuna(c.id)} />
            </div>
          ))}
        </div>
        {grupos.map(g => {
          const mapa = porColuna(g.itens)
          const soma = g.itens.reduce((s, i) => s + (i.beneficio ?? 0), 0)
          return (
            <section key={g.valor} aria-label={`${CAMPO.get(raias)?.label}: ${g.valor}`} className="mt-3">
              <div className="sticky left-0 mb-2 flex w-fit items-center gap-2 rounded-full bg-white px-3 py-1 text-[13px] ring-1 ring-inset ring-beon-line">
                <span className="text-beon-muted">{CAMPO.get(raias)?.label}:</span>
                <span className="font-semibold text-beon-ink">{g.valor}</span>
                <span className="tabular-nums text-beon-muted">· {g.itens.length} · {formatarValor(soma)}</span>
              </div>
              <div className="flex gap-3">
                {colunas.map(c => {
                  const lista = mapa.get(c.id) ?? []
                  return (
                    <div key={c.id} className={cx('shrink-0 rounded-2xl', !recolhida(c) && 'space-y-2 bg-stone-100/90 p-2')} style={{ width: largura(c) }}>
                      {!recolhida(c) && lista.map(i => <Cartao key={i.key} item={i} ctx={ctx} onAbrir={onAbrir} />)}
                      {recolhida(c) && lista.length > 0 && (
                        <p className="pt-1 text-center text-[11px] font-semibold tabular-nums text-beon-muted" title={`${lista.length} em ${c.nome}`}>{lista.length}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
        {grupos.length === 0 && <p className="py-10 text-center text-sm text-beon-muted">Nenhum item com os filtros atuais.</p>}
      </div>
    </div>
  )
}
