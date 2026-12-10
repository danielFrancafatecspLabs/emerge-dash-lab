'use client'

// Diretorias por Experimentos: ranking das diretorias (domínio do experimento; sem ele, o da iniciativa-mãe) por
// volume de experimentos ou por benefício potencial, sempre dentro do período filtrado. Clicar abre os experimentos.

import { useMemo, useState } from 'react'
import { formatBRL } from '@/lib/mappers'
import { beneficioDe } from '@/lib/estrategia/resultados'
import type { EpicDetail } from '@/lib/types'
import { Building2, ChevronDown, ChevronUp } from 'lucide-react'
import EpicModal from './EpicModal'

interface Props {
  epics: EpicDetail[]
  /** Domínio usado quando o experimento não tem o dele (ex.: o da iniciativa-mãe). A contagem é sempre por experimento. */
  dominioReserva?: (e: EpicDetail) => string | null | undefined
  /** Experimentos que entram no benefício potencial (regra do Semanal): só eles somam no benefício da diretoria. */
  noPotencial?: Set<string>
}

interface Diretoria { nome: string; epics: EpicDetail[]; qtd: number; beneficio: number }
type Ordem = 'qtd' | 'beneficio'

const SEM_DOMINIO = 'Sem diretoria'
const VISIVEIS = 7
const VERMELHO = '#CC0000'

export default function MapaDiretorias({ epics, dominioReserva, noPotencial }: Props) {
  const [ordem, setOrdem] = useState<Ordem>('qtd')
  const [todas, setTodas] = useState(false)
  const [aberta, setAberta] = useState<{ titulo: string; epics: EpicDetail[] } | null>(null)

  const { linhas, semDiretoria, totalQtd, totalBeneficio } = useMemo(() => {
    const mapa = new Map<string, Diretoria>()
    for (const e of epics) {
      const nome = e.dominio?.trim() || dominioReserva?.(e)?.trim() || SEM_DOMINIO
      const d = mapa.get(nome) ?? { nome, epics: [], qtd: 0, beneficio: 0 }
      d.epics.push(e); d.qtd++; d.beneficio += !noPotencial || noPotencial.has(e.key) ? beneficioDe(e) : 0
      mapa.set(nome, d)
    }
    const valor = (d: Diretoria) => (ordem === 'qtd' ? d.qtd : d.beneficio)
    const lista = [...mapa.values()].filter(d => d.nome !== SEM_DOMINIO)
      .sort((a, b) => valor(b) - valor(a) || b.qtd - a.qtd || a.nome.localeCompare(b.nome))
    return {
      linhas: lista,
      semDiretoria: mapa.get(SEM_DOMINIO) ?? null,
      totalQtd: epics.length,
      totalBeneficio: [...mapa.values()].reduce((s, d) => s + d.beneficio, 0),
    }
  }, [epics, dominioReserva, ordem, noPotencial])

  if (!epics.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 py-8 text-gray-400">
        <Building2 size={28} strokeWidth={1.25} aria-hidden />
        <p className="text-[12px]">Nenhum experimento no período</p>
      </div>
    )
  }

  const valor = (d: Diretoria) => (ordem === 'qtd' ? d.qtd : d.beneficio)
  const maximo = Math.max(...linhas.map(valor), 1)
  const total = ordem === 'qtd' ? totalQtd : totalBeneficio
  const visiveis = todas ? linhas : linhas.slice(0, VISIVEIS)
  const ocultas = linhas.slice(VISIVEIS)
  const outras: Diretoria | null = !todas && ocultas.length
    ? { nome: `Outras ${ocultas.length} diretorias`, epics: ocultas.flatMap(d => d.epics), qtd: ocultas.reduce((s, d) => s + d.qtd, 0), beneficio: ocultas.reduce((s, d) => s + d.beneficio, 0) }
    : null

  const linha = (d: Diretoria, i: number, tipo: 'ranking' | 'outras' | 'sem') => {
    const largura = Math.max((valor(d) / maximo) * 100, 3)
    const share = total > 0 ? Math.round((valor(d) / total) * 100) : 0
    const destaque = tipo === 'ranking' && i < 3
    const cor = tipo === 'ranking' ? VERMELHO : '#9CA3AF'
    const rotuloBarra = ordem === 'qtd' ? String(d.qtd) : formatBRL(d.beneficio)
    return (
      <li key={d.nome} className="flex min-h-[30px] flex-1">
        <button type="button"
          onClick={() => (tipo === 'outras' ? setTodas(true) : setAberta({ titulo: `Experimentos de ${d.nome}`, epics: d.epics }))}
          title={tipo === 'outras' ? 'Mostrar todas as diretorias' : `${d.nome}: ${d.qtd} experimento${d.qtd === 1 ? '' : 's'} · ${formatBRL(d.beneficio)} de benefício potencial`}
          className="group grid w-full grid-cols-[minmax(0,40%)_1fr_76px] items-center gap-3 rounded-lg px-2 text-left transition-colors hover:bg-gray-50">
          <span className={`truncate text-[12px] ${tipo === 'ranking' ? 'font-semibold text-gray-800' : 'italic text-gray-500'}`}>
            {tipo === 'ranking' && <span className={`mr-1.5 inline-block w-4 text-right tabular-nums ${destaque ? 'text-[#CC0000]' : 'text-gray-400'}`}>{i + 1}</span>}
            {d.nome}
          </span>
          <span className="flex min-w-0 items-center gap-2">
            <span className="h-3.5 min-w-0 flex-1 overflow-hidden rounded-r-md bg-gray-50">
              <span className="block h-full rounded-r-md transition-[width] duration-500 group-hover:brightness-110"
                style={{ width: `${largura}%`, background: cor, opacity: tipo === 'ranking' && !destaque ? 0.55 : 1 }} />
            </span>
            <span className="w-[62px] flex-shrink-0 text-[12px] font-bold tabular-nums text-gray-900">
              {rotuloBarra}<span className="ml-1 text-[10px] font-normal text-gray-400">{share}%</span>
            </span>
          </span>
          <span className="text-right text-[11px] tabular-nums text-gray-500">
            {ordem === 'qtd' ? formatBRL(d.beneficio) : `${d.qtd} exp.`}
          </span>
        </button>
      </li>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Números do período */}
      <div className="grid flex-shrink-0 grid-cols-3 gap-2">
        {([
          [String(linhas.length), 'diretorias'],
          [String(totalQtd), 'experimentos, desconsiderando os cancelados'],
          [formatBRL(totalBeneficio), 'benefício potencial'],
        ] as const).map(([v, r]) => (
          <div key={r} className="rounded-xl bg-gray-50 px-3 py-2">
            <p className="truncate text-[18px] font-bold tabular-nums leading-tight text-gray-900">{v}</p>
            <p className="text-[10.5px] text-gray-500">{r}</p>
          </div>
        ))}
      </div>

      {/* Ordenação */}
      <div className="flex flex-shrink-0 items-center justify-end gap-2">
        <span className="text-[10.5px] text-gray-500">Ordenar por</span>
        <div role="tablist" aria-label="Ordenar diretorias" className="flex flex-shrink-0 rounded-full bg-gray-100 p-0.5">
          {([['qtd', 'Experimentos'], ['beneficio', 'Benefício']] as const).map(([id, rotulo]) => (
            <button key={id} type="button" role="tab" aria-selected={ordem === id} onClick={() => setOrdem(id)}
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition-colors ${ordem === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {/* Cabeçalho das colunas (mesma grade das linhas) */}
      <div className="grid flex-shrink-0 grid-cols-[minmax(0,40%)_1fr_76px] gap-3 border-b border-gray-100 pb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-gray-400">
        <span>Diretoria</span>
        <span>{ordem === 'qtd' ? 'Experimentos' : 'Benefício potencial'}</span>
        <span className="text-right">{ordem === 'qtd' ? 'Benefício' : 'Experimentos'}</span>
      </div>

      {/* Ranking: ocupa o resto do card */}
      <ol className={`-mx-2 flex min-h-0 flex-1 flex-col gap-0.5 ${todas ? 'overflow-y-auto' : ''}`}>
        {visiveis.map((d, i) => linha(d, i, 'ranking'))}
        {outras && linha(outras, VISIVEIS, 'outras')}
        {semDiretoria && linha({ ...semDiretoria }, 0, 'sem')}
      </ol>

      {todas && ocultas.length > 0 && (
        <button type="button" onClick={() => setTodas(false)}
          className="flex flex-shrink-0 items-center justify-center gap-1 rounded-lg border border-gray-200 py-1.5 text-[11px] font-semibold text-gray-600 transition-colors hover:border-[#CC0000]/40 hover:text-[#CC0000]">
          <ChevronUp size={13} aria-hidden /> Mostrar só as {VISIVEIS} maiores
        </button>
      )}
      {!todas && ocultas.length > 0 && (
        <p className="flex flex-shrink-0 items-center gap-1 text-[9.5px] text-gray-400">
          <ChevronDown size={11} aria-hidden /> Clique em uma diretoria para ver os experimentos, ou em &quot;Outras&quot; para abrir a lista toda
        </p>
      )}

      {aberta && <EpicModal title={aberta.titulo} epics={aberta.epics} onClose={() => setAberta(null)} />}
    </div>
  )
}
