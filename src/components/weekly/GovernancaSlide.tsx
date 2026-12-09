'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Star, Lock, Inbox, Cog, CheckCircle2, FlaskConical, Rocket as StageRocket,
} from 'lucide-react'
import type { GovernancaData, GovernancaDot } from '@/lib/governanca'
import type { EpicDetail } from '@/lib/types'
import { SlideDownloadButtons } from '@/components/weekly/slideExport'
import ExperimentoModal from '@/components/dashboard/ExperimentoModal'
import EpicModal from '@/components/dashboard/EpicModal'
import { CLARO_RED, CLARO_LIGHT, CLARO_LIGHTER, RAMP } from './palette'
import { formatBeneficioMM } from '@/lib/report-utils'

export interface GovernancaTheme {
  accent: string
  accentLight: string
  accentLighter: string
  ramp: string[]
}

const COLUMN_ICONS = [Inbox, Cog, CheckCircle2, FlaskConical, StageRocket]

const CHIP_HEIGHT = 19
// Preenche a largura útil do slide (1280 - padding lateral 24px*2 = 1232) com
// as 5 colunas fixas + a coluna de Domínio + os gaps entre elas, sem sobrar
// nem faltar espaço: 132 (domínio) + 5*214 + 5*5(gap) = 1227.
// (Em refinamento conta como Em andamento: não há mais coluna de Prospecção.)
const CELL_WIDTH = 214
const DOMAIN_COL_WIDTH = 132
const GRID_GAP = 5
const HEADER_H = 44

// Cada Epic é uma bolinha (marcador redondo) com o nome embaixo, várias
// lado a lado — em vez de uma barra que ocupa a largura inteira da coluna
// e força empilhar 1 por linha. 3 bolinhas cabem lado a lado em CELL_WIDTH
// (178px), o que triplica quantos Epics aparecem pelo nome no mesmo espaço
// vertical, comparado à barra horizontal anterior.
const BUBBLE_SIZE = 10
const BUBBLE_TOKEN_WIDTH = 56
const BUBBLE_TOKEN_HEIGHT = 19
const BUBBLE_GRID_GAP_X = 4
const BUBBLE_GRID_GAP_Y = 3

// Trunca em JS (não CSS text-overflow:ellipsis) — essa combinação já
// vazou texto por cima de vizinhos numa exportação anterior deste projeto
// quando o ancestral tem clip-path.
function truncate(str: string, max: number): string {
  if (str.length <= max) return str
  return str.slice(0, max - 1).trimEnd() + '…'
}

// Hash determinístico (mesma key -> mesma ordem sempre) só para decidir QUAIS
// chips aparecem primeiro numa célula lotada — sem depender de posição
// absoluta, que já quebrou em exportações anteriores combinada com clip-path.
function hashKey(key: string): number {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return h
}

// Quantas bolinhas NOMEADAS cabem numa célula desta altura, em grade (3 por
// linha, várias linhas) — decide o corte entre "lista pelo nome" e "resume
// num card único" (ver Cell). Isso é o que garante que a visão não quebra
// com uma célula tendo 2 épicos ou 40: o espaço ocupado por qualquer célula
// é sempre <= esse número de bolinhas, nunca cresce junto com a quantidade
// real de dados.
const BOLINHAS_POR_LINHA = Math.max(1, Math.floor((CELL_WIDTH + BUBBLE_GRID_GAP_X) / (BUBBLE_TOKEN_WIDTH + BUBBLE_GRID_GAP_X)))

function capacidadeCelula(rowHeightPx: number): number {
  const usavel = rowHeightPx - 8
  const linhas = Math.max(1, Math.floor((usavel + BUBBLE_GRID_GAP_Y) / (BUBBLE_TOKEN_HEIGHT + BUBBLE_GRID_GAP_Y)))
  return BOLINHAS_POR_LINHA * linhas
}

// Cada Epic é uma bolinha redonda com o nome embaixo — o marcador em si
// carrega o sub-status: dourada com estrela = prioridade, escura com cadeado
// = bloqueio (mesmo vocabulário da legenda "Sub-status" no topo do slide).
// Sem sub-status, é só uma bolinha neutra.
function Bolinha({ dot, showBloqueioBadge, onClick }: { dot: GovernancaDot; showBloqueioBadge: boolean; onClick: () => void }) {
  const bloqueado = dot.bloqueio && showBloqueioBadge
  const bubbleBg = bloqueado ? '#111827' : dot.prioridade ? '#FBBF24' : '#FFFFFF'
  const bubbleBorder = bloqueado ? '2px solid #FBBF24' : dot.prioridade ? 'none' : '1px solid #D1D5DB'

  return (
    <button
      onClick={onClick}
      title={`${dot.epic.key} · ${dot.epic.nome}`}
      style={{
        width: BUBBLE_TOKEN_WIDTH, flexShrink: 0, cursor: 'pointer',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1,
        background: 'transparent', border: 'none', padding: 0, textAlign: 'center',
      }}
    >
      <span style={{
        width: BUBBLE_SIZE, height: BUBBLE_SIZE, borderRadius: '50%', flexShrink: 0,
        background: bubbleBg, border: bubbleBorder, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {bloqueado
          ? <Lock size={6} color="#FFFFFF" strokeWidth={3} />
          : dot.prioridade
            ? <Star size={6} color="#78350F" strokeWidth={3} fill="#78350F" />
            : null}
      </span>
      <span style={{
        fontSize: 7.5, fontWeight: 700, color: '#374151', lineHeight: 1.05,
        width: '100%', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'clip',
      }}>
        {truncate(dot.epic.nome, 11)}
      </span>
    </button>
  )
}

// Card de resumo — usado quando uma célula tem mais épicos do que cabe
// nomeados (real em produção: uma fase/domínio concentrado pode facilmente
// ter dezenas). Em vez de listar bolinhas soltas ilegíveis, mostra a
// contagem e quantos têm prioridade/bloqueio — cabe no espaço de 1 linha de
// bolinhas, então o tamanho da célula nunca depende de quantos épicos ela
// realmente tem.
function SummaryTile({ dots, dominio, colunaLabel, theme, showBloqueioBadge, onClick }: {
  dots: GovernancaDot[]
  dominio: string
  colunaLabel: string
  theme: GovernancaTheme
  showBloqueioBadge: boolean
  onClick: () => void
}) {
  const nPrioridade = dots.filter(d => d.prioridade).length
  const nBloqueio = showBloqueioBadge ? dots.filter(d => d.bloqueio).length : 0

  return (
    <button
      onClick={onClick}
      title={`${dominio} · ${colunaLabel} — ${dots.length} epics`}
      style={{
        width: '100%', height: CHIP_HEIGHT, flexShrink: 0, cursor: 'pointer',
        display: 'flex', alignItems: 'center', gap: 5, padding: '0 5px', boxSizing: 'border-box',
        background: theme.accentLighter, border: `1px solid ${theme.accentLight}`, borderRadius: 5, textAlign: 'left',
      }}
    >
      <span style={{ fontSize: 12, fontWeight: 800, color: theme.accent, lineHeight: 1, flexShrink: 0 }}>
        {dots.length}
      </span>
      {(nPrioridade > 0 || nBloqueio > 0) && (
        <span style={{ display: 'flex', gap: 4, fontSize: 8, fontWeight: 700, color: '#6B7280', marginLeft: 'auto', flexShrink: 0 }}>
          {nPrioridade > 0 && <span>★{nPrioridade}</span>}
          {nBloqueio > 0 && <span>⛔{nBloqueio}</span>}
        </span>
      )}
    </button>
  )
}

function Cell({
  dots, rowHeight, dominio, colunaLabel, theme, showBloqueioBadge, onSelectEpic, onSelectOverflow,
}: {
  dots: GovernancaDot[]
  rowHeight: number
  dominio: string
  colunaLabel: string
  theme: GovernancaTheme
  showBloqueioBadge: boolean
  onSelectEpic: (e: EpicDetail) => void
  onSelectOverflow: (title: string, epics: EpicDetail[]) => void
}) {
  const capacidade = capacidadeCelula(rowHeight)
  const ordenados = useMemo(() => [...dots].sort((a, b) => hashKey(a.epic.key) - hashKey(b.epic.key)), [dots])
  const wrapStyle = {
    width: CELL_WIDTH, height: '100%', boxSizing: 'border-box' as const, overflow: 'hidden', flexShrink: 0,
    display: 'flex', flexWrap: 'wrap' as const, alignContent: 'flex-start' as const,
    gap: `${BUBBLE_GRID_GAP_Y}px ${BUBBLE_GRID_GAP_X}px`, padding: '3px 4px',
  }

  if (ordenados.length === 0) return <div style={wrapStyle} />

  if (ordenados.length <= capacidade) {
    return (
      <div style={wrapStyle}>
        {ordenados.map(dot => (
          <Bolinha key={dot.epic.key} dot={dot} showBloqueioBadge={showBloqueioBadge} onClick={() => onSelectEpic(dot.epic)} />
        ))}
      </div>
    )
  }

  return (
    <div style={{ ...wrapStyle, flexWrap: 'nowrap' as const }}>
      <SummaryTile
        dots={ordenados}
        dominio={dominio}
        colunaLabel={colunaLabel}
        theme={theme}
        showBloqueioBadge={showBloqueioBadge}
        onClick={() => onSelectOverflow(`${dominio} · ${colunaLabel}`, ordenados.map(d => d.epic))}
      />
    </div>
  )
}

const DEFAULT_THEME: GovernancaTheme = { accent: CLARO_RED, accentLight: CLARO_LIGHT, accentLighter: CLARO_LIGHTER, ramp: RAMP }

export default function GovernancaSlide({
  data,
  titulo = 'Governança',
  tituloDestaque = 'beOn Labs',
  totalLabel = 'Total de Epics',
  filename = 'weekly-governanca-beon-labs',
  theme = DEFAULT_THEME,
  showBloqueioBadge = true,
  emptyState,
  onMaximize,
  fitToContainer = false,
  // Big numbers opcionais para exibir no cabeçalho
  beneficioPotencial,
  experimentosConcluidos,
  experimentosCancelados,
  totalEpicsGeral,
}: {
  data: GovernancaData
  titulo?: string
  tituloDestaque?: string
  totalLabel?: string
  filename?: string
  theme?: GovernancaTheme
  showBloqueioBadge?: boolean
  emptyState?: string
  onMaximize?: () => void
  beneficioPotencial?: number
  experimentosConcluidos?: number
  experimentosCancelados?: number
  totalEpicsGeral?: number
  // Escala o card 1280×720 para preencher a largura do container (via CSS
  // transform num ANCESTRAL do nó exportado, não no próprio nó — o mesmo
  // truque já usado em PresentationOverlay). Usado só na renderização normal
  // em tela: dentro do PresentationOverlay o próprio overlay já escala o
  // slide inteiro, então aqui NÃO passamos essa prop, pra não escalar 2x.
  fitToContainer?: boolean
}) {
  const slideRef = useRef<HTMLDivElement>(null)
  const outerRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [selectedEpic, setSelectedEpic] = useState<EpicDetail | null>(null)
  const [selectedCell, setSelectedCell] = useState<{ title: string; epics: EpicDetail[] } | null>(null)

  useEffect(() => {
    if (!fitToContainer) return
    const el = outerRef.current
    if (!el) return
    function computeScale() {
      const w = el!.getBoundingClientRect().width
      if (w > 0) setScale(w / 1280)
    }
    computeScale()
    const ro = new ResizeObserver(computeScale)
    ro.observe(el)
    return () => ro.disconnect()
  }, [fitToContainer])

  // Altura de linha em px FIXO (não flex:1/flexBasis:0) de propósito: o
  // html2canvas usado no export não respeita flex-grow+maxHeight em linhas
  // dinâmicas — a altura sai certinha no navegador ao vivo, mas cada linha
  // "encolhe" no PNG exportado e sobra espaço em branco embaixo. Um valor em
  // px fixo, calculado a partir dos mesmos números usados no layout, reproduz
  // igual nos dois casos.
  //
  // A altura NÃO é dividida igualmente entre as linhas: um domínio com uma
  // célula lotada (ex.: 8 Epics numa fase) precisa de bem mais altura para
  // mostrar os nomes do que um domínio onde toda célula tem 1-2 Epics — dar
  // a mesma altura pros dois faz o lotado colapsar em card-resumo e
  // desperdiça altura no domínio pequeno, que já cabia com folga. Cada linha
  // recebe uma base mínima (MIN_ROW_HEIGHT) e o espaço restante é distribuído
  // proporcionalmente ao "pico" de cada domínio — o maior número de Epics em
  // uma única célula sua, que é o que realmente determina quanto essa linha
  // precisa crescer para mostrar mais nomes antes de resumir.
  const numRows = Math.max(1, data.domains.length)
  const rowsArea = 720 - 20 - 16 /* padding do slide */ - 57 /* cabeçalho, medido */ - 29 /* legenda, medida */ - HEADER_H - 8 * 3 /* gaps entre blocos */
  // Só o gap do flex entre linhas conta como altura extra — o paddingTop da
  // borda de separação NÃO soma (box-sizing:border-box faz o padding caber
  // dentro da altura fixa da própria linha, não crescer o container).
  const extraPorLinha = (numRows - 1) * GRID_GAP
  const MIN_ROW_HEIGHT = 30
  const totalBudget = Math.max(numRows * MIN_ROW_HEIGHT, rowsArea - extraPorLinha)
  const extra = totalBudget - numRows * MIN_ROW_HEIGHT
  const picos = data.domains.map(row => Math.max(1, ...row.columns.map(c => c.dots.length)))
  const somaPicos = picos.reduce((s, p) => s + p, 0) || 1
  const rowHeights: number[] = (() => {
    let usado = 0
    return picos.map((pico, i) => {
      if (i === picos.length - 1) return Math.max(MIN_ROW_HEIGHT, totalBudget - usado)
      const h = MIN_ROW_HEIGHT + Math.floor(extra * pico / somaPicos)
      usado += h
      return h
    })
  })()

  // Mesmo gridTemplateColumns usado na régua (cabeçalho) e em cada linha do
  // corpo — garante que as colunas caiam exatamente no mesmo x nos dois
  // blocos (ver comentário na régua, abaixo).
  const GRID_TEMPLATE_COLUMNS = `${DOMAIN_COL_WIDTH}px repeat(${data.columns.length}, ${CELL_WIDTH}px)`

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end">
        <SlideDownloadButtons targetRef={slideRef} filename={filename} onMaximize={onMaximize} />
      </div>

      {/* ═══ Slide 1280×720 (16:9 — dimensão de slide de PowerPoint) ═══ */}
      <div ref={outerRef} style={{ width: fitToContainer ? '100%' : 1280 }}>
        <div style={fitToContainer ? { width: 1280 * scale, height: 720 * scale } : undefined}>
          <div style={fitToContainer ? { transform: `scale(${scale})`, transformOrigin: 'top left' } : undefined}>
            <div className="rounded-2xl shadow-xl" style={{ width: 1280, overflow: 'hidden', boxShadow: '0 12px 40px rgba(17,24,39,0.14)' }}>
              <div
                ref={slideRef}
                style={{
                  width: 1280, height: 720, background: '#FFFFFF', padding: '20px 24px 16px',
                  boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 8,
                }}
              >
          {/* Cabeçalho */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 2, color: '#9CA3AF', textTransform: 'uppercase' }}>
                Jornada de Experimentação · Weekly
              </div>
              <div style={{ fontSize: 25, fontWeight: 800, color: '#111827', marginTop: 3, letterSpacing: -0.3 }}>
                {titulo} <span style={{ color: theme.accent }}>{tituloDestaque}</span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {/* Total de Epics */}
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {totalLabel}
                </div>
                <div style={{ fontSize: 29, fontWeight: 800, color: theme.accent, lineHeight: 1 }}>
                  {totalEpicsGeral ?? data.totalEpics}
                </div>
              </div>

              {/* Big numbers: Benefício Potencial, Concluídos, Cancelados */}
              {beneficioPotencial !== undefined && (
                <>
                  <div style={{ width: 1, height: 32, background: '#E5E7EB' }} />
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 8, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.4, lineHeight: 1.2 }}>
                      Benefício potencial
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#DC2626', lineHeight: 1.1 }}>
                      {formatBeneficioMM(Number(beneficioPotencial))}
                    </div>
                  </div>
                </>
              )}

              {experimentosConcluidos !== undefined && (
                <>
                  <div style={{ width: 1, height: 32, background: '#E5E7EB' }} />
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 8, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.4, lineHeight: 1.2 }}>
                      Concluídos
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#059669', lineHeight: 1.1 }}>
                      {experimentosConcluidos}
                    </div>
                  </div>
                </>
              )}

              {experimentosCancelados !== undefined && (
                <>
                  <div style={{ width: 1, height: 32, background: '#E5E7EB' }} />
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 8, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.4, lineHeight: 1.2 }}>
                      Cancelados
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#DC2626', lineHeight: 1.1 }}>
                      {experimentosCancelados}
                    </div>
                  </div>
                </>
              )}

              <div style={{ width: 1, height: 36, background: '#E5E7EB' }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/jira/logobeonlabs.png" alt="beOn Labs" style={{ height: 32, width: 'auto' }} />
            </div>
          </div>

          {/* Legenda: sub-status */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 9.5, borderTop: '1px solid #F3F4F6', borderBottom: '1px solid #F3F4F6', padding: '6px 2px' }}>
            <span style={{ fontWeight: 800, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 9 }}>Sub-status</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#FBBF24', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Star size={7} color="#78350F" strokeWidth={3} fill="#78350F" />
              </span>
              <span style={{ color: '#374151', fontWeight: 600 }}>Prioridade</span>
            </span>
            {showBloqueioBadge && (
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#111827', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Lock size={7} color="#FFFFFF" strokeWidth={3} />
                </span>
                <span style={{ color: '#374151', fontWeight: 600 }}>Bloqueio</span>
              </span>
            )}
          </div>

          {/* Esteira de experimentação — cabeçalho das colunas em formato de
              funil conectado (mesma técnica de chevron do slide de pipeline),
              deixando visualmente claro que é uma esteira única: as 3
              primeiras fases olham o status do próprio Epic (board de
              Experimentação); as 3 últimas, o status da Iniciativa-mãe no
              board de Ideação.
              CSS Grid com o MESMO gridTemplateColumns das linhas do corpo
              (ver abaixo) — de propósito: a régua usava flex sem gap com
              sobreposição por marginLeft negativo, enquanto as linhas do
              corpo usavam flex COM gap, dois cálculos de largura diferentes
              que divergiam progressivamente coluna a coluna (até ~80px na
              última). Isso fazia a régua terminar antes do fim real das
              colunas e os chips aparecerem sob a cor errada. Com o mesmo
              grid nos dois, cada coluna cai exatamente no mesmo x nos dois
              blocos — o marginLeft negativo abaixo agora é só cosmético
              (efeito de seta conectada), não afeta mais o alinhamento. */}
          <div style={{ display: 'grid', gridTemplateColumns: GRID_TEMPLATE_COLUMNS, columnGap: GRID_GAP }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 4 }}>
              <span style={{ fontSize: 9.5, fontWeight: 800, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Domínio
              </span>
            </div>
            {data.columns.map((col, i) => {
              const notch = 10
              const isFirst = i === 0
              const isLast = i === data.columns.length - 1
              const clipPath = isFirst
                ? `polygon(0% 0%, calc(100% - ${notch}px) 0%, 100% 50%, calc(100% - ${notch}px) 100%, 0% 100%)`
                : isLast
                  ? `polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, ${notch}px 50%)`
                  : `polygon(0% 0%, calc(100% - ${notch}px) 0%, 100% 50%, calc(100% - ${notch}px) 100%, 0% 100%, ${notch}px 50%)`
              const Icon = COLUMN_ICONS[i]
              return (
                <div key={col.id} style={{
                  marginLeft: isFirst ? 0 : -notch, clipPath,
                  background: theme.ramp[i], boxSizing: 'border-box',
                  paddingLeft: isFirst ? 10 : notch + 8, paddingRight: isLast ? 8 : notch + 10,
                  paddingTop: 5, paddingBottom: 5,
                  display: 'flex', alignItems: 'center', gap: 5, height: HEADER_H,
                }}>
                  <Icon size={15} color="#FFFFFF" strokeWidth={2.25} style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 9, fontWeight: 800, color: '#FFFFFF', lineHeight: 1.15, width: '100%', overflowWrap: 'break-word' }}>
                      {truncate(col.label, 16)}
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: '#FFFFFF', lineHeight: 1.2 }}>{col.total}</div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Linhas — uma por Domínio, altura fixa calculada acima. */}
          {data.domains.length === 0 ? (
            <div style={{
              flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 6, color: '#9CA3AF', textAlign: 'center',
            }}>
              <div style={{ fontSize: 32 }}>✅</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#374151' }}>
                {emptyState ?? 'Nenhum item nesta visão.'}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: GRID_GAP, overflow: 'hidden' }}>
              {data.domains.map((row, i) => (
                <div key={row.dominio} style={{
                  display: 'grid', gridTemplateColumns: GRID_TEMPLATE_COLUMNS, columnGap: GRID_GAP, height: rowHeights[i],
                  borderTop: i === 0 ? 'none' : '1px solid #F3F4F6', paddingTop: i === 0 ? 0 : GRID_GAP,
                }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 6, minWidth: 0,
                    fontSize: 10.5, fontWeight: 800, color: '#111827', letterSpacing: 0.1,
                  }}>
                    <span style={{
                      width: 20, height: 20, borderRadius: '50%', background: theme.accentLight, color: theme.accent,
                      fontSize: 9.5, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}>
                      {row.total}
                    </span>
                    <span style={{ overflowWrap: 'break-word', minWidth: 0 }}>{row.dominio}</span>
                  </div>
                  {row.columns.map(col => (
                    <Cell
                      key={col.id}
                      dots={col.dots}
                      rowHeight={rowHeights[i]}
                      dominio={row.dominio}
                      colunaLabel={col.label}
                      theme={theme}
                      showBloqueioBadge={showBloqueioBadge}
                      onSelectEpic={setSelectedEpic}
                      onSelectOverflow={(title, epics) => setSelectedCell({ title, epics })}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {selectedEpic && <ExperimentoModal epic={selectedEpic} onClose={() => setSelectedEpic(null)} />}
      {selectedCell && (
        <EpicModal title={selectedCell.title} epics={selectedCell.epics} onClose={() => setSelectedCell(null)} />
      )}
    </div>
  )
}
