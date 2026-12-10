'use client'

import type { CSSProperties, ReactNode } from 'react'
import { ArrowRight, CalendarDays, ChevronDown, Crosshair, FlaskConical, FlaskRound, Presentation, Rocket, Target, type LucideIcon } from 'lucide-react'
import type { ListaDoPainel, SemanalResumo, SemanalSecaoId } from '@/lib/semanal'
import { FASES_PPTX, formatMilhoes, PAINEL, type FasePptx, PAINEL_COR, PAINEL_ETAPAS, PAINEL_FATIA, reaisMi, segmentosDaBarra, setaDoPainel } from '@/lib/semanal-deck'
import { SLIDE_H, SLIDE_W } from './SlideArt'
import { filtroAtivo, LABS_SEMANAL, legendaDoTotal, PERIODOS_SEMANAL, rotuloLab, rotuloPeriodo, type FiltrosSemanal, type LabSemanal, type PeriodoSemanal } from '@/lib/semanal-filtros'

// Slide "beOn Labs — Painel de experimentos": o total de experimentos e a composição, o benefício potencial total,
// o funil Exploração → Experimentação → Piloto → Em escala (setas encaixadas, com um cartão debaixo de cada uma) e as
// duas conversões. A geometria fica em lib/semanal-deck.ts (PAINEL), a mesma do PPTX.

const c = (h: string) => `#${h}`
const C = Object.fromEntries(Object.entries(PAINEL_COR).map(([k, v]) => [k, c(v)])) as Record<keyof typeof PAINEL_COR, string>
const FONTE = '"Segoe UI", Calibri, Arial, sans-serif'

const ICONE_RODAPE = [Target, FlaskConical, Crosshair, Rocket]

function Caixa({ x, y, w, h, style, children, onClick, title }: {
  x: number; y: number; w: number; h: number; style?: CSSProperties; children?: ReactNode; onClick?: () => void; title?: string
}) {
  const clicavel = onClick ? {
    role: 'button', tabIndex: 0, title, className: 'semanal-clicavel', onClick,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } },
  } : {}
  return <div {...clicavel} style={{ position: 'absolute', left: x, top: y, width: w, height: h, ...style }}>{children}</div>
}

/** Filtro no cabeçalho: na tela é um seletor com cara de etiqueta; sem `onChange` (PPTX, impressão), só o texto. */
function ChipFiltro<T extends string>({ icone: Icone, rotulo, valor, opcoes, onChange, titulo }: {
  icone: LucideIcon; rotulo: string; valor: T; opcoes: { id: T; label: string; descricao?: string }[]; onChange?: (v: T) => void; titulo: string
}) {
  const estilo: CSSProperties = {
    position: 'relative', height: 30, padding: '0 12px', borderRadius: 999, border: '1.5px solid #E9B8B8', background: '#fff',
    display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 700, color: C.tinta, whiteSpace: 'nowrap',
  }
  return (
    <label style={{ ...estilo, cursor: onChange ? 'pointer' : 'default' }} title={titulo}>
      <Icone size={15} color={C.vermelhoForte} aria-hidden />
      {rotulo}
      {onChange && (
        <>
          <ChevronDown size={14} color={C.vermelhoForte} aria-hidden />
          {/* Seletor nativo transparente por cima da etiqueta: acessível e funciona no slide escalado e na apresentação */}
          <select aria-label={titulo} value={valor} onChange={e => onChange(e.target.value as T)}
            style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%', fontSize: 14 }}>
            {opcoes.map(o => <option key={o.id} value={o.id} title={o.descricao}>{o.label}</option>)}
          </select>
        </>
      )}
    </label>
  )
}

/** Cabeçalho comum ao painel e ao slide de cancelamento: marca, título do slide, data da leitura, filtros e logo. */
export function CabecalhoPainel({ titulo, data, filtros, onFiltros }: {
  titulo: string; data: string
  /** Filtros de período e laboratório do deck. */
  filtros?: FiltrosSemanal
  /** Com o handler, os filtros viram seletores (na tela); sem ele, só aparecem quando há filtro. */
  onFiltros?: (f: FiltrosSemanal) => void
}) {
  const mostrarFiltros = !!filtros && (!!onFiltros || filtroAtivo(filtros))
  return (
    <>
      <div style={{ position: 'absolute', left: PAINEL.margem, top: 30, height: 40, display: 'flex', alignItems: 'center' }}>
        <span style={{ fontSize: 30, fontWeight: 700, color: C.vermelho, letterSpacing: -0.3 }}>beOn Labs</span>
        <span style={{ width: 1, height: 28, background: '#DCD3D2', margin: '0 16px 0 58px' }} />
        <span style={{ fontSize: 14.5, color: C.tinta }}>{titulo}</span>
        <span style={{ marginLeft: 42, height: 30, padding: '0 14px', borderRadius: 999, border: `1.5px solid #E9B8B8`, background: '#fff',
          display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700, color: C.tinta }}>
          <CalendarDays size={16} color={C.vermelhoForte} />{data}
        </span>
        {mostrarFiltros && filtros && (
          <span style={{ marginLeft: 10, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ChipFiltro<PeriodoSemanal> icone={CalendarDays} rotulo={rotuloPeriodo(filtros.periodo)} valor={filtros.periodo} opcoes={PERIODOS_SEMANAL}
              titulo="Período: o experimento conta no período em que foi concluído ou cancelado; em aberto, no período em que foi criado"
              onChange={onFiltros && (periodo => onFiltros({ ...filtros, periodo }))} />
            <ChipFiltro<LabSemanal> icone={FlaskRound} rotulo={rotuloLab(filtros.lab)} valor={filtros.lab} opcoes={LABS_SEMANAL}
              titulo="Laboratório responsável do experimento (ou da iniciativa, quando o experimento não tem)"
              onChange={onFiltros && (lab => onFiltros({ ...filtros, lab }))} />
          </span>
        )}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/jira/semanal/logo.png" alt="beOn Labs" style={{ position: 'absolute', right: 1280 - PAINEL.direita, top: 32, height: 36 }} />
    </>
  )
}

/** Ícone pequeno ao lado do DETALHES: baixa o PowerPoint só com os slides da fase, nos filtros da tela. */
function PptxDaFase({ href, fase }: { href: string; fase: FasePptx }) {
  const titulo = `Baixar o PowerPoint de ${FASES_PPTX[fase].nome} (com os filtros da tela)`
  return (
    <a href={href} download title={titulo} aria-label={titulo} className="semanal-clicavel"
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 14, height: 14, borderRadius: 3, color: C.vermelho }}>
      <Presentation size={12} strokeWidth={2.4} aria-hidden />
    </a>
  )
}

function Detalhes({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} style={{ border: 'none', background: 'none', padding: 0, cursor: onClick ? 'pointer' : 'default',
      color: C.vermelho, fontSize: 11, fontWeight: 800, letterSpacing: 0.4, display: 'inline-flex', alignItems: 'center', gap: 3, fontFamily: FONTE }}>
      DETALHES <ArrowRight size={13} strokeWidth={2.6} />
    </button>
  )
}

function Donut({ pct, cor }: { pct: number; cor: string }) {
  const r = 28, circ = 2 * Math.PI * r
  return (
    <svg width={68} height={68} viewBox="0 0 68 68" style={{ flexShrink: 0 }}>
      <circle cx={34} cy={34} r={r} fill="none" stroke="#EDE7E6" strokeWidth={9} />
      <circle cx={34} cy={34} r={r} fill="none" stroke={cor} strokeWidth={9} strokeDasharray={`${(Math.min(100, pct) / 100) * circ} ${circ}`}
        transform="rotate(-90 34 34)" />
      <text x={34} y={39} textAnchor="middle" fontSize={13} fontWeight={700} fill={C.tinta}>{pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</text>
    </svg>
  )
}

/** Uma linha do cartão de Piloto (aguardando, em execução ou o outlier). */
function LinhaPiloto({ n, rotulo, nome, valor, destaque, onClick, y, h }: {
  n: number; rotulo: string; nome?: string; valor: number; destaque?: boolean; onClick?: () => void; y: number; h: number
}) {
  return (
    <div onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} title={onClick ? 'Ver quais são' : undefined}
      onKeyDown={onClick ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } } : undefined}
      className={onClick ? 'semanal-clicavel' : undefined}
      style={{ position: 'absolute', left: 17, right: 17, top: y, height: h, borderRadius: 8, cursor: onClick ? 'pointer' : 'default',
      background: destaque ? C.amarelo : C.linhaRosa, display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px' }}>
      <b style={{ fontSize: 20, color: destaque ? C.tinta : C.vermelho, minWidth: 24 }}>{n}</b>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.6, color: C.tinta }}>{rotulo}</div>
        {nome && <div style={{ fontSize: 11, color: C.tinta, lineHeight: 1.15, marginTop: 1, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{nome}</div>}
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontSize: 8.5, color: destaque ? '#5B4A1F' : C.apagado }}>benefício potencial</div>
        <div style={{ fontSize: 14, fontWeight: 800, color: C.tinta, whiteSpace: 'nowrap' }}>{reaisMi(valor)}</div>
      </div>
    </div>
  )
}

export default function ResumoSlide({ resumo: r, dataLabel, onDetalhes, onDetalhesBeneficio, pagina, filtros, onFiltros, onLista, pptxDaFase }: {
  resumo: SemanalResumo
  /** Abre, por cima do painel, a lista do que o número conta (na tela). Sem ele, os números não são clicáveis. */
  onLista?: (lista: ListaDoPainel) => void
  filtros?: FiltrosSemanal
  onFiltros?: (f: FiltrosSemanal) => void
  /** Data da leitura do Jira ("16/11/2026"). */
  dataLabel: string
  onDetalhes?: (secao: SemanalSecaoId) => void
  /** Abre a lista dos experimentos que compõem o benefício potencial total. */
  onDetalhesBeneficio?: () => void
  pagina?: number
  /** Endereço do PowerPoint de cada fase (com os filtros da tela). Sem ele, o ícone ao lado do DETALHES não aparece. */
  pptxDaFase?: (fase: FasePptx) => string
}) {
  // Com a lista (na tela), os DETALHES e os números abrem a lista por cima do painel; sem ela, o DETALHES leva ao slide.
  const MEIO: Record<SemanalSecaoId, ListaDoPainel> = { backlog: 'meio-exploracao', andamento: 'meio-experimentacao', aguardando: 'meio-piloto', piloto: 'meio-execucao', escala: 'meio-escala' }
  const lista = (id: ListaDoPainel) => (onLista ? () => onLista(id) : undefined)
  const det = (id: SemanalSecaoId) => (onLista ? () => onLista(MEIO[id]) : onDetalhes ? () => onDetalhes(id) : undefined)
  const P = PAINEL
  const segs = segmentosDaBarra(r.fatias.map(f => f.quantidade))
  const { destaque, demais } = r.piloto.execucao
  const cartoes: { numero: number; rotulo: string; conteudo: ReactNode; detalhes: SemanalSecaoId; fase: FasePptx }[] = [
    { numero: r.exploracao.oportunidades, rotulo: 'oportunidades', detalhes: 'backlog', fase: 'exploracao', conteudo: (
      <>
        {r.exploracao.ideiasNaoAvaliadas > 0 && (
          <div style={{ position: 'absolute', left: 17, top: 72, height: 21, padding: '0 12px', borderRadius: 4, background: C.areia,
            fontSize: 8.5, fontWeight: 800, letterSpacing: 1.1, color: C.tinta, display: 'flex', alignItems: 'center' }}>
            + {r.exploracao.ideiasNaoAvaliadas} IDEIAS NÃO AVALIADAS
          </div>
        )}
        {/* Exploração: o valor quando algum item tem benefício; sem nenhum, "Em análise". */}
        <Beneficio texto={r.exploracao.beneficio > 0 ? reaisMi(r.exploracao.beneficio) : 'Em análise'} />
      </>
    ) },
    { numero: r.experimentacao.experimentos, rotulo: 'experimentos', detalhes: 'andamento', fase: 'experimentacao', conteudo: <Beneficio texto={reaisMi(r.experimentacao.beneficio)} /> },
    { numero: r.piloto.total, rotulo: 'experimentos', detalhes: 'aguardando', fase: 'piloto', conteudo: (
      <>
        <LinhaPiloto y={73} h={42} n={r.piloto.aguardando.quantidade} rotulo="AGUARDANDO" valor={r.piloto.aguardando.beneficio} onClick={onLista ? lista('meio-aguardando') : det('aguardando')} />
        {destaque && demais ? (
          <>
            <LinhaPiloto y={121} h={42} n={demais.quantidade} rotulo="EM EXECUÇÃO" valor={demais.beneficio} onClick={det('piloto')} />
            <LinhaPiloto y={169} h={54} n={1} rotulo="OUTLIER" nome={destaque.nome} valor={destaque.beneficio} destaque onClick={onLista ? lista('meio-outlier') : det('piloto')} />
          </>
        ) : (
          <LinhaPiloto y={121} h={42} n={r.piloto.execucao.quantidade} rotulo="EM EXECUÇÃO" valor={r.piloto.execucao.beneficio} onClick={det('piloto')} />
        )}
      </>
    ) },
    { numero: r.escala.experimentos, rotulo: 'experimentos', detalhes: 'escala', fase: 'escala', conteudo: <Beneficio texto={reaisMi(r.escala.beneficio)} /> },
  ]

  return (
    <div style={{ width: SLIDE_W, height: SLIDE_H, position: 'relative', overflow: 'hidden', background: C.fundo, color: C.tinta, fontFamily: FONTE }}>
      <CabecalhoPainel titulo="Painel de experimentos" data={dataLabel} filtros={filtros} onFiltros={onFiltros} />

      {/* Total e composição */}
      <Caixa x={P.total.x} y={P.topoCartoes} w={P.total.w} h={P.alturaTopo} style={{ background: '#fff', borderRadius: 14, boxShadow: '0 1px 3px rgba(60,20,20,0.06)' }} />
      <Caixa x={82} y={125} w={56} h={56} style={{ background: C.rosa, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <FlaskConical size={28} color={C.vermelhoForte} />
      </Caixa>
      <Caixa x={146} y={112} w={130} h={60} onClick={lista('total')} title="Ver quais são" style={{ fontSize: 54, fontWeight: 800, lineHeight: '60px', letterSpacing: -1, paddingLeft: 6 }}>{r.totalExperimentos}</Caixa>
      <Caixa x={152} y={171} w={200} h={20} style={{ fontSize: 13.5, color: C.apagado, whiteSpace: 'nowrap' }}>{legendaDoTotal(filtros)}</Caixa>
      <Caixa x={358} y={110} w={1} h={86} style={{ background: C.linha }} />
      {segs.map(s => (
        <Caixa key={s.i} x={s.x} y={P.barra.y} w={s.w} h={P.barra.h} style={{ background: c(PAINEL_FATIA[r.fatias[s.i].id]) }} />
      ))}
      {r.fatias.map((f, i) => (
        <Caixa key={f.id} x={P.barra.x + i * P.barra.passoLegenda} y={142} w={96} h={60} onClick={lista(f.id)} title="Ver quais são">
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: c(PAINEL_FATIA[f.id]) }} />
            <b style={{ fontSize: 21 }}>{f.quantidade}</b>
            <span style={{ fontSize: 10.5, color: C.apagado }}>{f.pctDecimal.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</span>
          </div>
          <div style={{ fontSize: 11.5, color: C.apagado, lineHeight: 1.25, marginTop: 4 }}>{f.label}</div>
        </Caixa>
      ))}

      {/* Benefício: potencial (ainda não validado) à esquerda e validado pelo Financeiro à direita */}
      <Caixa x={P.beneficio.x} y={P.topoCartoes} w={P.beneficio.w} h={P.alturaTopo}
        style={{ background: C.escuro, borderRadius: 14, color: '#fff', cursor: onDetalhesBeneficio ? 'pointer' : 'default' }}>
        <div onClick={onLista ? undefined : onDetalhesBeneficio} title={onLista ? undefined : 'Ver os experimentos que compõem o benefício'} style={{ position: 'absolute', inset: 0 }}>
          <div style={{ marginTop: 16, textAlign: 'center', fontSize: 10.5, fontWeight: 800, letterSpacing: 2.6 }}>BENEFÍCIO</div>
          <div style={{ position: 'absolute', left: P.beneficio.w / 2, top: 42, width: 1, height: 70, background: 'rgba(255,255,255,0.18)' }} />
          {([
            ['POTENCIAL', r.beneficioTotal, 'ainda não validado', '#fff'],
            ['VALIDADO', r.beneficioValidado, 'pelo Financeiro', '#FF8C82'],
          ] as const).map(([rot, valor, sub, cor], k) => (
            <div key={rot} onClick={lista(k ? 'validado' : 'potencial')} role={onLista ? 'button' : undefined} tabIndex={onLista ? 0 : undefined}
              title={onLista ? 'Ver quais são' : undefined} className={onLista ? 'semanal-clicavel-escuro' : undefined}
              onKeyDown={onLista ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onLista(k ? 'validado' : 'potencial') } } : undefined}
              style={{ position: 'absolute', left: k * (P.beneficio.w / 2) + 6, top: 36, width: P.beneficio.w / 2 - 12, padding: '4px 0', borderRadius: 10, textAlign: 'center' }}>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.6, color: '#CFC8C7' }}>{rot}</div>
              <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 4, color: cor }}>
                <span style={{ fontSize: 13 }}>R$</span>
                <span style={{ fontSize: 27, fontWeight: 800, lineHeight: 1 }}>{formatMilhoes(valor, '', true).trim()}</span>
                <span style={{ fontSize: 15, fontWeight: 800 }}>mi</span>
              </div>
              <div style={{ marginTop: 6, fontSize: 10.5, color: '#E6E1E0' }}>{sub}</div>
            </div>
          ))}
        </div>
      </Caixa>

      {/* Setas das etapas */}
      {PAINEL_ETAPAS.map((e, i) => {
        const s = setaDoPainel(i)
        const poly = s.pontos.map(([px, py]) => `${px}px ${py}px`).join(', ')
        const xTexto = (i === 0 ? s.x : P.colunas[i]) + 10
        const fimTexto = s.x + s.w - (i === 3 ? 12 : P.ponta + 4)
        return (
          <div key={e.n} style={{ position: 'absolute', left: s.x, top: P.setaTopo, width: s.w, height: P.setaAltura, overflow: 'hidden',
            borderTopLeftRadius: i === 0 ? 14 : 0, borderTopRightRadius: i === 3 ? 14 : 0 }}>
            <div style={{ position: 'absolute', inset: 0, background: c(e.bg), clipPath: `polygon(${poly})` }} />
            <div style={{ position: 'absolute', left: xTexto - s.x, top: 0, width: fimTexto - xTexto, height: P.setaAltura, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 28, height: 28, borderRadius: '50%', background: c(e.nbg), color: c(e.nfg), fontWeight: 800, fontSize: 13,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{e.n}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: c(e.titulo) }}>{e.t}</div>
                <div style={{ fontSize: 10.5, lineHeight: 1.2, color: c(e.texto), marginTop: 2 }}>{e.d}</div>
              </div>
            </div>
          </div>
        )
      })}

      {/* Cartões das etapas */}
      {cartoes.map((k, i) => {
        const Icone = ICONE_RODAPE[i]
        return (
          <Caixa key={i} x={P.colunas[i]} y={P.cartaoTopo} w={P.larguraColuna} h={P.cartaoAltura}
            style={{ background: '#fff', borderRadius: '0 0 14px 14px', boxShadow: '0 1px 3px rgba(60,20,20,0.06)' }}>
            <div style={{ position: 'absolute', left: 22, top: 14, display: 'flex', alignItems: 'center', gap: 16 }}>
              <span onClick={det(k.detalhes)} role={onLista ? 'button' : undefined} tabIndex={onLista ? 0 : undefined} title={onLista ? 'Ver quais são' : undefined}
                onKeyDown={onLista ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); det(k.detalhes)?.() } } : undefined}
                className={onLista ? 'semanal-clicavel' : undefined} style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1, padding: '0 4px', margin: '0 -4px' }}>{k.numero}</span>
              <span style={{ fontSize: 13.5, color: C.apagado }}>{k.rotulo}</span>
            </div>
            {k.conteudo}
            {/* Com o ícone do PowerPoint, o rodapé sobe um pouco: um rótulo longo pode quebrar em duas linhas dentro do cartão. */}
            <div style={{ position: 'absolute', left: 17, right: 17, top: pptxDaFase ? 232 : 238, borderTop: `1px solid ${C.linha}`, paddingTop: pptxDaFase ? 10 : 12,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 11.5, lineHeight: 1.25, color: C.tinta, minWidth: 0 }}>
                <Icone size={14} color={C.vermelhoForte} style={{ flexShrink: 0 }} />{PAINEL_ETAPAS[i].rodape}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                {pptxDaFase && <PptxDaFase href={pptxDaFase(k.fase)} fase={k.fase} />}
                <Detalhes onClick={det(k.detalhes)} />
              </span>
            </div>
          </Caixa>
        )
      })}

      {/* Principais métricas */}
      <Caixa x={P.margem} y={616} w={160} h={50}>
        <div style={{ fontSize: 10, fontWeight: 800, color: C.vermelho, letterSpacing: 3 }}>PRINCIPAIS</div>
        <div style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>Métricas</div>
      </Caixa>
      {r.metricas.slice(0, 2).map((m, i) => (
        <Caixa key={m.titulo} x={P.metricas[i].x} y={P.metricasTopo} w={P.metricas[i].w} h={P.metricasAltura}
          style={{ background: '#fff', borderRadius: 14, display: 'flex', alignItems: 'center', gap: 20, padding: '0 24px', boxShadow: '0 1px 3px rgba(60,20,20,0.06)' }}>
          <Donut pct={m.pct} cor={i === 0 ? C.vermelhoForte : C.bordo} />
          <div>
            <div style={{ fontSize: 17, fontWeight: 700 }}>{m.titulo}</div>
            <div style={{ fontSize: 11.5, color: C.apagado, marginTop: 4 }}>{m.descricao}</div>
          </div>
        </Caixa>
      ))}

      {pagina !== undefined && <span style={{ position: 'absolute', right: 14, bottom: 8, fontSize: 11, color: C.apagado }}>{pagina}</span>}
    </div>
  )
}

function Beneficio({ texto }: { texto: string }) {
  return (
    <div style={{ position: 'absolute', left: 17, right: 17, top: 104, borderTop: `1px solid ${C.linha}`, paddingTop: 20 }}>
      <div style={{ fontSize: 12, color: C.apagado }}>Benefício potencial</div>
      <div style={{ fontSize: 28, fontWeight: 800, color: C.vermelho, marginTop: 8, letterSpacing: -0.3 }}>{texto}</div>
    </div>
  )
}
