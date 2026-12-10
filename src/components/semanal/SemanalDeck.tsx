'use client'

import { JiraIndisponivel } from '@/components/jira/JiraIndisponivel'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Download, Maximize2, Presentation } from 'lucide-react'
import { LISTAS_DO_PAINEL, type ListaDoPainel, type SemanalData, type SemanalSecaoId } from '@/lib/semanal'
import EpicModal from '@/components/dashboard/EpicModal'
import { FILTROS_PADRAO, filtroAtivo, filtrosNaUrl, lerFiltrosSemanal, rotuloLab, rotuloPeriodo, type FiltrosSemanal } from '@/lib/semanal-filtros'
import { montarPaginas, type FasePptx } from '@/lib/semanal-deck'
import PresentationOverlay from '@/components/weekly/PresentationOverlay'
import FitSlide from '@/components/weekly/FitSlide'
import ResumoSlide from './ResumoSlide'
import DetalheBeneficio from './DetalheBeneficio'
import CancelamentoSlide from './CancelamentoSlide'
import OndeSlide from './OndeSlide'
import GovernancaSemanalSlide from './GovernancaSemanalSlide'
import ListaSlide from './ListaSlide'
import { CapaSlide, DivisorSlide, ObjetivoSlide, ObrigadoSlide, SLIDE_W } from './SlideArt'

const RED = '#8B0000'

interface SlideDef {
  key: string
  label: string
  anchor?: string            // id para rolar até o slide ("DETALHES" / voltar)
  render: (nav: Navegacao) => ReactNode
}

interface Navegacao {
  irPara: (anchor: string) => void
  /** Abre a lista do benefício potencial total. */
  beneficio: () => void
  /** Troca os filtros de período e laboratório do deck. */
  filtrar: (f: FiltrosSemanal) => void
  /** Abre por cima do painel a lista do que o número conta. */
  lista: (id: ListaDoPainel) => void
}

/** O PowerPoint de uma fase do painel, com o período e o laboratório do deck. */
function pptxDaFase(data: SemanalData, fase: FasePptx): string {
  const q = new URLSearchParams(data.filtros ? filtrosNaUrl(data.filtros).slice(1) : '')
  q.set('fase', fase)
  return `/jira/api/semanal/pptx?${q}`
}

function montarSlides(data: SemanalData): SlideDef[] {
  return montarPaginas(data).map((pg): SlideDef => {
    const base = { key: pg.key, label: pg.label, anchor: pg.anchor }
    switch (pg.tipo) {
      case 'capa': return { ...base, render: () => <CapaSlide periodo={pg.periodo} /> }
      case 'objetivo': return { ...base, render: () => <ObjetivoSlide /> }
      case 'resumo': return { ...base, render: nav => <ResumoSlide resumo={data.resumo} dataLabel={pg.dataLabel} onDetalhes={(id: SemanalSecaoId) => nav.irPara(id)} onDetalhesBeneficio={nav.beneficio} filtros={data.filtros ?? FILTROS_PADRAO} onFiltros={nav.filtrar} onLista={data.detalhes ? nav.lista : undefined} pptxDaFase={fase => pptxDaFase(data, fase)} /> }
      case 'onde': return { ...base, render: () => <OndeSlide onde={pg.onde} dataLabel={pg.dataLabel} filtros={data.filtros} /> }
      case 'governanca': return { ...base, render: () => <GovernancaSemanalSlide governanca={data.governanca} geradoEm={data.geradoEm} /> }
      case 'cancelamento': return { ...base, render: () => <CancelamentoSlide cancelamento={pg.cancelamento} dataLabel={pg.dataLabel} filtros={data.filtros} /> }
      case 'divisor': return { ...base, render: () => <DivisorSlide linhas={pg.linhas} icone={pg.icone} /> }
      case 'lista': return {
        ...base,
        render: nav => <ListaSlide secao={pg.secao} titulo={pg.titulo} subtitulo={pg.subtitulo} rows={pg.rows} todas={pg.todas} onVoltar={() => nav.irPara('resumo')} />,
      }
      case 'obrigado': return { ...base, render: () => <ObrigadoSlide /> }
    }
  })
}

export default function SemanalDeck() {
  const [data, setData] = useState<SemanalData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [presentIndex, setPresentIndex] = useState<number | null>(null)
  const [verBeneficio, setVerBeneficio] = useState(false)
  const [lista, setLista] = useState<ListaDoPainel | null>(null)
  // Filtros de período e laboratório: ficam na URL (?periodo=2025-1&lab=beon), para o link abrir na mesma visão.
  const [filtros, setFiltros] = useState<FiltrosSemanal | null>(null)
  const [carregando, setCarregando] = useState(false)

  useEffect(() => { setFiltros(lerFiltrosSemanal(new URLSearchParams(window.location.search))) }, [])
  useEffect(() => {
    if (!filtros) return
    let vivo = true
    setCarregando(true)
    fetch(`/jira/api/semanal${filtrosNaUrl(filtros)}`, { credentials: 'include' })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(json => { if (vivo) { setData(json); setError(null) } })
      .catch(err => { if (vivo) setError(err.message) })
      .finally(() => { if (vivo) setCarregando(false) })
    return () => { vivo = false }
  }, [filtros])

  const filtrar = useCallback((f: FiltrosSemanal) => {
    setFiltros(f)
    const url = `${window.location.pathname}${filtrosNaUrl(f)}${window.location.hash}`
    window.history.replaceState(null, '', url)
  }, [])

  const slides = useMemo(() => (data ? montarSlides(data) : []), [data])

  // Links como /semanal#semanal-escala (DETALHES do PPTX, endereços antigos da Weekly): rola até o slide.
  useEffect(() => {
    if (!slides.length || !window.location.hash.startsWith('#semanal-')) return
    requestAnimationFrame(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'start' }))
  }, [slides])

  // Na página: rola até o slide. Na apresentação: troca o slide exibido.
  const navPagina: Navegacao = useMemo(() => ({
    irPara: (anchor: string) => document.getElementById(`semanal-${anchor}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    beneficio: () => setVerBeneficio(true),
    filtrar,
    lista: setLista,
  }), [filtrar])
  const navApresentacao = useCallback((anchor: string) => {
    const idx = slides.findIndex(s => s.anchor === anchor)
    if (idx >= 0) setPresentIndex(idx)
  }, [slides])

  const slidesApresentacao = useMemo(() => slides.map(s => ({
    key: s.key, label: s.label, node: s.render({ irPara: navApresentacao, beneficio: () => setVerBeneficio(true), filtrar, lista: setLista }),
  })), [slides, navApresentacao, filtrar])

  if (error) return <div className="flex justify-center p-6 sm:pt-12"><JiraIndisponivel detalhe={error} /></div>
  if (!data) return <p className="text-sm text-gray-400">Carregando dados do Jira…</p>

  const geradoEmLabel = new Date(data.geradoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })

  return (
    <div className="flex flex-col gap-6" style={{ maxWidth: SLIDE_W }}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {data.isSample && (
            <span
              style={{ fontSize: 11, fontWeight: 700, color: '#92400E', background: '#FEF3C7', padding: '3px 8px', borderRadius: 999 }}
              title="O Jira não respondeu; estes são dados de exemplo para pré-visualizar o layout."
            >
              Dados de exemplo (Jira indisponível)
            </span>
          )}
          <span className="text-xs text-gray-400">Gerado em {geradoEmLabel} · {slides.length} páginas</span>
          {data.filtros && filtroAtivo(data.filtros) && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#8B0000]">
              {rotuloPeriodo(data.filtros.periodo)} · {rotuloLab(data.filtros.lab)}
              <button type="button" onClick={() => filtrar(FILTROS_PADRAO)} className="font-normal text-[#8B0000]/70 underline-offset-2 hover:underline">limpar</button>
            </span>
          )}
          {carregando && <span className="text-xs text-gray-400">Atualizando…</span>}
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`/jira/api/semanal/pptx${data.filtros ? filtrosNaUrl(data.filtros) : ''}`}
            download
            className="flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            title="Deck completo em PowerPoint editável, com o mesmo design e os dados atuais do Jira"
          >
            <Download size={13} />
            Baixar PPTX editável
          </a>
          <button
            onClick={() => setPresentIndex(0)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors"
            style={{ background: RED }}
          >
            <Presentation size={13} />
            Apresentar
          </button>
        </div>
      </div>

      {slides.map((s, i) => (
        <section key={s.key} id={s.anchor ? `semanal-${s.anchor}` : undefined} className="flex flex-col gap-2" style={{ scrollMarginTop: 16 }}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">{i + 1}. {s.label}</span>
            <button onClick={() => setPresentIndex(i)} className="text-gray-400 hover:text-gray-700" title="Apresentar a partir deste slide">
              <Maximize2 size={14} />
            </button>
          </div>
          <FitSlide>{s.render(navPagina)}</FitSlide>
        </section>
      ))}

      {lista && data.detalhes && (
        <EpicModal
          title={`${LISTAS_DO_PAINEL[lista].titulo} · ${data.detalhes.listas[lista].length}`}
          regra={LISTAS_DO_PAINEL[lista].regra}
          unidade={LISTAS_DO_PAINEL[lista].iniciativas ? ['iniciativa', 'iniciativas'] : ['experimento', 'experimentos']}
          epics={data.detalhes.listas[lista].map(k => data.detalhes!.itens[k]).filter(Boolean)}
          camada={presentIndex !== null ? 120 : undefined}
          onClose={() => setLista(null)}
        />
      )}

      <DetalheBeneficio aberto={verBeneficio} onFechar={() => setVerBeneficio(false)} total={data.resumo.beneficioTotal} detalhe={data.resumo.beneficioDetalhe} />

      {presentIndex !== null && (
        <PresentationOverlay
          key={presentIndex}
          slides={slidesApresentacao}
          initialIndex={presentIndex}
          onClose={() => setPresentIndex(null)}
        />
      )}
    </div>
  )
}
