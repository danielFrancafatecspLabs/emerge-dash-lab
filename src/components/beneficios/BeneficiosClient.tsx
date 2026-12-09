'use client'

// Controle financeiro de benefícios: indicadores do Financeiro, a composição do potencial e três visões sobre os
// mesmos filtros (Board, Tabela e Reporte). As contas estão em lib/beneficios-resumo.ts.

import { useMemo, useState } from 'react'
import { PortalPage } from '@/components/shell/PortalPage'
import { ArrowUpDown, FileText, KanbanSquare, Search, Table2, X } from 'lucide-react'
import { formatBRL } from '@/lib/mappers'
import type { StatusValidacao, ValidacaoBeneficio } from '@/lib/beneficios'
import { ORDEM_VALIDACAO, potencialDe, resumirBeneficios, statusDe, validadoDe } from '@/lib/beneficios-resumo'
import BeneficioDetailDrawer from './BeneficioDetailDrawer'
import BeneficiosBoard from './BeneficiosBoard'
import BeneficiosTabela from './BeneficiosTabela'
import BeneficiosReporte from './BeneficiosReporte'
import { STATUS_CONFIG, gravarStatus, type BeneficioEpicRow } from './comum'

export type { BeneficioEpicRow } from './comum'
export { STATUS_CONFIG } from './comum'

interface Props {
  rows: BeneficioEpicRow[]
  currentRole: string | null
  currentUsername: string | null
}

type Visao = 'board' | 'tabela' | 'reporte'
type Ordenacao = 'potencial_desc' | 'validado_desc' | 'nome_asc' | 'atualizado_desc'

const VISOES: { id: Visao; rotulo: string; icone: typeof Table2 }[] = [
  { id: 'board', rotulo: 'Board', icone: KanbanSquare },
  { id: 'tabela', rotulo: 'Tabela', icone: Table2 },
  { id: 'reporte', rotulo: 'Reporte', icone: FileText },
]

function Indicador({ titulo, valor, cor, linha1, barra }: { titulo: string; valor: string; cor: string; linha1: string; barra?: { pct: number; cor: string } }) {
  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-gray-500">{titulo}</p>
      <p className="mt-1 text-[26px] font-bold tabular-nums leading-tight" style={{ color: cor }}>{valor}</p>
      <p className="mt-0.5 text-[11.5px] text-gray-500">{linha1}</p>
      {barra && (
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.min(100, Math.max(barra.pct, 2))}%`, background: barra.cor }} />
        </div>
      )}
    </div>
  )
}

export default function BeneficiosClient({ rows, currentRole }: Props) {
  const [linhasVivas, setLinhasVivas] = useState(rows)
  const [visao, setVisao] = useState<Visao>('board')
  const [busca, setBusca] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<StatusValidacao | 'todos'>('todos')
  const [dominio, setDominio] = useState('todos')
  const [sponsor, setSponsor] = useState('todos')
  const [lab, setLab] = useState('todos')
  const [ordenacao, setOrdenacao] = useState<Ordenacao>('potencial_desc')
  const [selecionado, setSelecionado] = useState<BeneficioEpicRow | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const podeEditar = currentRole === 'admin' || currentRole === 'financeiro'

  const opcoes = useMemo(() => {
    const unicos = (f: (r: BeneficioEpicRow) => string | null) => [...new Set(linhasVivas.map(f).filter((v): v is string => !!v && v !== '—'))].sort((a, b) => a.localeCompare(b))
    return { dominios: unicos(r => r.dominio), sponsors: unicos(r => r.sponsor), labs: unicos(r => r.labResponsavel) }
  }, [linhasVivas])

  // Filtros comuns às três visões (o status só filtra na Tabela: no Board e no Reporte ele já é a organização).
  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    const out = linhasVivas.filter(r =>
      (!q || r.nome.toLowerCase().includes(q) || r.key.toLowerCase().includes(q) || (r.sponsor ?? '').toLowerCase().includes(q))
      && (dominio === 'todos' || r.dominio === dominio)
      && (sponsor === 'todos' || r.sponsor === sponsor)
      && (lab === 'todos' || r.labResponsavel === lab))
    const ord = [...out]
    if (ordenacao === 'potencial_desc') ord.sort((a, b) => potencialDe(b) - potencialDe(a) || (b.beneficioPotencial ?? 0) - (a.beneficioPotencial ?? 0))
    if (ordenacao === 'validado_desc') ord.sort((a, b) => validadoDe(b) - validadoDe(a))
    if (ordenacao === 'nome_asc') ord.sort((a, b) => a.nome.localeCompare(b.nome))
    if (ordenacao === 'atualizado_desc') ord.sort((a, b) => (b.validacao?.atualizadoEm ?? '').localeCompare(a.validacao?.atualizadoEm ?? ''))
    return ord
  }, [linhasVivas, busca, dominio, sponsor, lab, ordenacao])

  const daTabela = statusFiltro === 'todos' ? filtradas : filtradas.filter(r => statusDe(r) === statusFiltro)
  const resumo = useMemo(() => resumirBeneficios(filtradas), [filtradas])
  const { total, porStatus } = resumo

  const descricaoFiltros = [busca.trim() && `"${busca.trim()}"`, dominio !== 'todos' && dominio, sponsor !== 'todos' && sponsor, lab !== 'todos' && lab].filter(Boolean).join(' · ') || null

  function limpar() { setBusca(''); setDominio('todos'); setSponsor('todos'); setLab('todos'); setStatusFiltro('todos') }

  function aplicar(epicKey: string, validacao: ValidacaoBeneficio | null) {
    setLinhasVivas(prev => prev.map(r => (r.key === epicKey ? { ...r, validacao } : r)))
    setSelecionado(prev => (prev && prev.key === epicKey ? { ...prev, validacao } : prev))
  }

  // Board: muda o status na hora e desfaz se a gravação falhar.
  async function mover(r: BeneficioEpicRow, para: StatusValidacao) {
    const anterior = r.validacao
    const agora = new Date().toISOString()
    aplicar(r.key, {
      epicKey: r.key, beneficioValidado: anterior?.beneficioValidado ?? null, observacoes: anterior?.observacoes ?? null,
      validadoPor: anterior?.validadoPor ?? null, dataValidacao: anterior?.dataValidacao ?? null, historico: anterior?.historico ?? [],
      ...anterior, statusValidacao: para, atualizadoEm: agora,
    })
    setErro(null)
    try {
      aplicar(r.key, await gravarStatus(r.key, para))
    } catch (e) {
      aplicar(r.key, anterior)
      setErro(`${r.key}: ${e instanceof Error ? e.message : 'não foi possível salvar.'}`)
    }
  }

  const composicao = ORDEM_VALIDACAO.map(st => ({ st, valor: porStatus[st].potencial, cfg: STATUS_CONFIG[st] }))
  const seletor = 'rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 focus:border-red-300 focus:outline-none focus:ring-2 focus:ring-red-100'

  return (
    <PortalPage
      title="Controle financeiro de benefícios"
      description="Benefício potencial dos experimentos × valor validado pelo Financeiro"
      refreshable
      actions={!podeEditar && <span className="rounded-full bg-beon-soft px-3 py-1 text-xs font-medium text-beon-muted">Modo leitura</span>}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">
        {/* ── Indicadores do Financeiro ── */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Indicador titulo="Benefício potencial" valor={formatBRL(total.potencial)} cor="#111827"
            linha1={`${total.qtd} experimentos · sem os cancelados`} />
          <Indicador titulo="Validado pelo Financeiro" valor={formatBRL(total.validado)} cor="#15803D"
            linha1={`${resumo.taxaValidacao}% do potencial · ${porStatus.validado.qtd} validados`} barra={{ pct: resumo.taxaValidacao, cor: '#16A34A' }} />
          <Indicador titulo="Aguardando decisão" valor={formatBRL(resumo.pendente)} cor="#B45309"
            linha1={`${porStatus.nao_validado.qtd} não validados · ${porStatus.em_validacao.qtd} em validação`} />
          <Indicador titulo="Rejeitado" valor={formatBRL(porStatus.rejeitado.potencial)} cor="#B91C1C"
            linha1={`${porStatus.rejeitado.qtd} experimento${porStatus.rejeitado.qtd === 1 ? '' : 's'} sem benefício reconhecido`} />
        </div>

        {/* ── Composição do potencial por status de validação ── */}
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[13px] font-semibold text-gray-900">Composição do potencial</p>
            <p className="text-[11px] text-gray-500">Potencial do Jira por status de validação, sem cancelados{descricaoFiltros ? ` · filtro: ${descricaoFiltros}` : ''}</p>
          </div>
          <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-gray-100" role="img"
            aria-label={composicao.map(c => `${c.cfg.label} ${formatBRL(c.valor)}`).join(', ')}>
            {composicao.filter(c => c.valor > 0).map(c => (
              <div key={c.st} title={`${c.cfg.label}: ${formatBRL(c.valor)}`} className="h-full border-r-2 border-white last:border-r-0"
                style={{ width: `${(c.valor / Math.max(total.potencial, 1)) * 100}%`, background: c.cfg.barra }} />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 md:grid-cols-4">
            {composicao.map(c => (
              <button key={c.st} type="button" onClick={() => { setVisao('tabela'); setStatusFiltro(c.st) }}
                className="flex items-start gap-2 rounded-lg p-1 text-left transition-colors hover:bg-gray-50" title={`${c.cfg.dica}. Ver na tabela.`}>
                <span className="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-sm" style={{ background: c.cfg.barra }} />
                <span className="leading-tight">
                  <span className="block text-[11px] text-gray-500">{c.cfg.label} · {porStatus[c.st].qtd}</span>
                  <span className="text-[13px] font-semibold tabular-nums text-gray-900">{formatBRL(c.valor)}</span>
                  <span className="ml-1 text-[11px] tabular-nums text-gray-400">{total.potencial > 0 ? Math.round((c.valor / total.potencial) * 100) : 0}%</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* ── Visões e filtros ── */}
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Visão" className="flex rounded-xl bg-gray-100 p-1">
            {VISOES.map(v => {
              const Icone = v.icone
              return (
                <button key={v.id} type="button" role="tab" aria-selected={visao === v.id} onClick={() => setVisao(v.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${visao === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
                  <Icone size={14} aria-hidden /> {v.rotulo}
                </button>
              )
            })}
          </div>
          <div className="relative min-w-[200px] flex-1">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
            <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar experimento, chave ou sponsor"
              className="w-full rounded-lg border border-gray-200 bg-white py-1.5 pl-8 pr-3 text-[12.5px] focus:border-red-300 focus:outline-none focus:ring-2 focus:ring-red-100" />
          </div>
          <select value={dominio} onChange={e => setDominio(e.target.value)} className={seletor} aria-label="Diretoria">
            <option value="todos">Todas as diretorias</option>
            {opcoes.dominios.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={sponsor} onChange={e => setSponsor(e.target.value)} className={seletor} aria-label="Sponsor">
            <option value="todos">Todos os sponsors</option>
            {opcoes.sponsors.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={lab} onChange={e => setLab(e.target.value)} className={seletor} aria-label="Lab">
            <option value="todos">Todos os labs</option>
            {opcoes.labs.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          {visao !== 'reporte' && (
            <label className="flex items-center gap-1.5">
              <ArrowUpDown size={13} className="text-gray-400" aria-hidden />
              <select value={ordenacao} onChange={e => setOrdenacao(e.target.value as Ordenacao)} className={seletor} aria-label="Ordenação">
                <option value="potencial_desc">Maior potencial</option>
                <option value="validado_desc">Maior validado</option>
                <option value="atualizado_desc">Atualizado recentemente</option>
                <option value="nome_asc">Nome (A–Z)</option>
              </select>
            </label>
          )}
          {(descricaoFiltros || statusFiltro !== 'todos') && (
            <button type="button" onClick={limpar} className="flex items-center gap-1 text-xs font-semibold text-red-700 hover:text-red-800">
              <X size={12} aria-hidden /> Limpar
            </button>
          )}
        </div>

        {visao === 'tabela' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => setStatusFiltro('todos')}
              className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${statusFiltro === 'todos' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              Todos · {filtradas.length}
            </button>
            {ORDEM_VALIDACAO.map(st => {
              const c = STATUS_CONFIG[st]
              const ativo = statusFiltro === st
              return (
                <button key={st} type="button" onClick={() => setStatusFiltro(ativo ? 'todos' : st)}
                  className="rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors"
                  style={ativo ? { background: c.text, color: '#fff', borderColor: c.text } : { background: c.bg, color: c.text, borderColor: c.border }}>
                  {c.label} · {porStatus[st].qtd}
                </button>
              )
            })}
          </div>
        )}

        {erro && (
          <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-800" role="alert">
            {erro}
            <button type="button" onClick={() => setErro(null)} aria-label="Fechar aviso"><X size={14} /></button>
          </div>
        )}
        {visao === 'board' && podeEditar && (
          <p className="-mt-1 text-[11px] text-gray-500">Arraste um experimento entre as colunas para mudar o status de validação. Clique para abrir o detalhe, informar o valor validado e as observações.</p>
        )}

        {visao === 'board' && <BeneficiosBoard linhas={filtradas} podeEditar={podeEditar} potencialTotal={total.potencial} onAbrir={setSelecionado} onMover={mover} />}
        {visao === 'tabela' && <BeneficiosTabela linhas={daTabela} onAbrir={setSelecionado} />}
        {visao === 'reporte' && <BeneficiosReporte linhas={filtradas} resumo={resumo} filtros={descricaoFiltros} onAbrir={setSelecionado} />}
      </div>

      {selecionado && (
        <BeneficioDetailDrawer row={selecionado} canEdit={podeEditar} onClose={() => setSelecionado(null)} onUpdated={(k, v) => aplicar(k, v)} />
      )}
    </PortalPage>
  )
}
