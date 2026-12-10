'use client'

import { Coins, Smile, TrendingUp, type LucideIcon } from 'lucide-react'
import type { SemanalOnde } from '@/lib/semanal-onde'
import { DEMAIS_AREAS } from '@/lib/semanal-onde'
import { ONDE as O, PAINEL_COR, reaisMi } from '@/lib/semanal-deck'
import { filtroAtivo, rotuloLab, rotuloPeriodo, type FiltrosSemanal } from '@/lib/semanal-filtros'
import { SLIDE_H, SLIDE_W } from './SlideArt'

// Slide "Onde o beOn Labs está presente na Claro": os experimentos ativos e o benefício por pilar da ambição 70-70-50
// (campo Meta Estratégica), por grupo de áreas (campo Domínio) e o estágio da cultura. Dados e regras em
// lib/semanal-onde.ts; a geometria (ONDE) é a mesma do PPTX.

const c = (h: string) => `#${h}`
const C = Object.fromEntries(Object.entries(PAINEL_COR).map(([k, v]) => [k, c(v)])) as Record<keyof typeof PAINEL_COR, string>
const FONTE = '"Segoe UI", Calibri, Arial, sans-serif'
const ICONES: LucideIcon[] = [Smile, TrendingUp, Coins]

export default function OndeSlide({ onde: o, dataLabel, filtros }: { onde: SemanalOnde; dataLabel: string; filtros?: FiltrosSemanal }) {
  const T = O.tabela
  const linhasTabela = o.areas.length + 1
  const fimTabela = T.y + T.cab + linhasTabela * T.linha
  const leituraY = fimTabela + (o.demaisDominios.length ? 56 : 24)
  const estrela = (sim: boolean) => (sim ? '*' : '')
  const validadoNoTotal = o.validados.filter(v => v.valor > 0)
  return (
    <div style={{ width: SLIDE_W, height: SLIDE_H, position: 'relative', overflow: 'hidden', background: '#fff', color: C.tinta, fontFamily: FONTE }}>
      {/* Cabeçalho */}
      <div style={{ position: 'absolute', left: O.margem, top: 34, fontSize: 12, fontWeight: 800, letterSpacing: 3.2, color: C.vermelho }}>ONDE</div>
      <div style={{ position: 'absolute', left: O.margem, top: 54, fontSize: 32, fontWeight: 700, letterSpacing: -0.4 }}>Onde o beOn Labs está presente na Claro</div>
      <div style={{ position: 'absolute', left: O.margem, top: 100, width: 900, fontSize: 14.5, color: C.apagado }}>
        Experimentos ativos e benefício por pilar da ambição 70-70-50, por área e estágio da cultura
        {filtros && filtroAtivo(filtros) ? ` · ${rotuloPeriodo(filtros.periodo)} · ${rotuloLab(filtros.lab)}` : ''}.
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/jira/semanal/logo.png" alt="beOn Labs" style={{ position: 'absolute', right: SLIDE_W - 1232, top: 36, height: 36 }} />
      <div style={{ position: 'absolute', left: O.margem, top: 136, fontSize: 11, fontWeight: 800, letterSpacing: 2.2, color: C.vermelho }}>
        AMBIÇÃO 70-70-50 <span style={{ color: C.apagado, margin: '0 6px' }}>·</span> PRINCIPAIS EXPERIMENTOS
      </div>

      {/* Pilares */}
      {o.pilares.map((p, i) => {
        const Icone = ICONES[i]
        const y = O.pilar.y + i * (O.pilar.h + O.pilar.gap)
        return (
          <div key={p.id} style={{ position: 'absolute', left: O.pilar.x, top: y, width: O.pilar.w, height: O.pilar.h }}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: O.pilar.bloco, height: O.pilar.h, borderRadius: 12, background: c(O.corPilar[i]), color: '#fff',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icone size={34} strokeWidth={2} />
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.6, marginTop: 6 }}>{p.rotulo}</span>
              <span style={{ fontSize: 26, fontWeight: 800, lineHeight: 1 }}>{p.meta}</span>
            </div>
            <div style={{ position: 'absolute', left: O.pilar.bloco + 10, top: 0, right: 0, height: O.pilar.h, borderRadius: 12, background: C.fundo }}>
              <div style={{ position: 'absolute', left: 18, top: 14, fontSize: 40, fontWeight: 800, color: C.vermelho, lineHeight: '46px' }}>{p.ativos}</div>
              <div style={{ position: 'absolute', left: 18, top: 62, fontSize: 12.5, color: C.tinta }}>experimentos</div>
              {p.beneficio > 0 && <div style={{ position: 'absolute', left: 18, top: 84, fontSize: 15, fontWeight: 800 }}>{reaisMi(p.beneficio)}{estrela(p.incluiValidado)}</div>}
              <div style={{ position: 'absolute', left: 140, top: 14, bottom: 14, width: 1, background: C.linha }} />
              <div style={{ position: 'absolute', left: 156, top: 14, right: 14, fontSize: 9.5, fontWeight: 800, letterSpacing: 1.6, color: C.apagado }}>{p.grupo.toUpperCase()}</div>
              {p.principais.length === 0 && <div style={{ position: 'absolute', left: 156, top: 42, fontSize: 12.5, color: C.apagado }}>Nenhum experimento ativo neste pilar.</div>}
              {p.principais.map((it, k) => (
                <div key={it.key} style={{ position: 'absolute', left: 156, right: 14, top: 38 + k * 30, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                  borderBottom: k < p.principais.length - 1 ? `1px solid ${C.linha}` : 'none' }}>
                  <span style={{ fontSize: 13, fontWeight: it.validado ? 700 : 400, color: it.validado ? C.vermelho : C.tinta, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {it.validado ? '✓ ' : ''}{it.nome}
                  </span>
                  {it.valor > 0
                    ? <span style={{ fontSize: 12.5, fontWeight: 800, color: C.vermelho, flexShrink: 0 }}>{reaisMi(it.valor)}</span>
                    : <span style={{ fontSize: 11, fontStyle: 'italic', color: C.apagado, flexShrink: 0 }}>{it.estagio}</span>}
                </div>
              ))}
            </div>
          </div>
        )
      })}

      {/* Grupos de áreas */}
      <div style={{ position: 'absolute', left: T.x, top: T.y, width: T.w, height: T.cab, background: C.escuro, borderRadius: '8px 8px 0 0', color: '#fff', fontSize: 12.5, fontWeight: 700 }}>
        <span style={{ position: 'absolute', left: 14, top: 9 }}>Grupo de áreas</span>
        <span style={{ position: 'absolute', left: T.colAtivos - T.x - 40, width: 80, top: 9, textAlign: 'center' }}>Ativos</span>
        <span style={{ position: 'absolute', right: T.x + T.w - T.colBeneficio, top: 9 }}>Benefício</span>
        <span style={{ position: 'absolute', left: T.colCultura - T.x, top: 9 }}>Cultura</span>
      </div>
      {[...o.areas.map(a => ({ ...a, total: false })), { nome: 'Total', ativos: o.total.ativos, beneficio: o.total.beneficio, incluiValidado: validadoNoTotal.length > 0, cultura: null, labProprio: null, total: true }].map((a, k) => {
        const y = T.y + T.cab + k * T.linha
        return (
          <div key={a.nome} style={{ position: 'absolute', left: T.x, top: y, width: T.w, height: T.linha, borderBottom: `1px solid ${a.total ? 'transparent' : C.linha}`,
            fontSize: 13.5, fontWeight: a.total ? 800 : 400, color: a.total ? C.vermelho : C.tinta, background: a.total ? C.fundo : '#fff' }}>
            <span style={{ position: 'absolute', left: 14, top: 8 }}>{a.nome}</span>
            <span style={{ position: 'absolute', left: T.colAtivos - T.x - 40, width: 80, top: 8, textAlign: 'center' }}>{a.ativos}</span>
            <span style={{ position: 'absolute', right: T.x + T.w - T.colBeneficio, top: 8, fontWeight: a.total ? 800 : 600 }}>{reaisMi(a.beneficio)}{estrela(a.incluiValidado)}</span>
            {a.cultura && (
              <span style={{ position: 'absolute', left: T.colCultura - T.x, top: 8, display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13 }}>
                <span style={{ width: 8, height: 8, borderRadius: 999, background: c(O.corCultura[a.cultura]) }} />{a.cultura}
              </span>
            )}
          </div>
        )
      })}
      {o.demaisDominios.length > 0 && (
        <div style={{ position: 'absolute', left: T.x, top: fimTabela + 8, width: T.w, fontSize: 10.5, fontStyle: 'italic', color: C.apagado, lineHeight: 1.35 }}>
          {DEMAIS_AREAS}: {o.demaisDominios.join(', ')}.
        </div>
      )}

      {/* Leitura executiva */}
      {o.leitura.length > 0 && (
        <div style={{ position: 'absolute', left: O.leitura.x, top: leituraY, width: T.w, height: O.leitura.fim - leituraY, borderRadius: 12, background: C.linhaRosa, padding: '12px 18px', boxSizing: 'border-box' }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 2.2, color: C.vermelho, marginBottom: 6 }}>LEITURA EXECUTIVA</div>
          {o.leitura.map(f => (
            <div key={f} style={{ display: 'flex', gap: 8, fontSize: 12, lineHeight: 1.35, color: C.tinta, marginBottom: 4 }}>
              <span style={{ color: C.vermelho, fontWeight: 800 }}>•</span><span>{f}</span>
            </div>
          ))}
        </div>
      )}

      {/* Notas */}
      {validadoNoTotal.length > 0 && (
        <div style={{ position: 'absolute', left: T.x, top: O.leitura.fim + 8, width: T.w, fontSize: 10, color: C.apagado, lineHeight: 1.35 }}>
          * inclui o validado pelo Financeiro: {validadoNoTotal.map(v => `${v.nome} (${reaisMi(v.valor)})`).join(', ')}.
        </div>
      )}
      <div style={{ position: 'absolute', left: O.margem, top: O.rodapeY, width: 1180, fontSize: 10.5, color: C.apagado, lineHeight: 1.5 }}>
        Ativos: os itens dos cartões Exploração, Experimentação, Piloto e Escala do painel · {o.total.comBeneficio} de {o.total.ativos} com benefício mapeado · {reaisMi(o.total.beneficio)} · pilar pelo campo Meta Estratégica do Jira
        {o.semPilar.ativos > 0 ? ` · ${o.semPilar.ativos} ativos sem Meta Estratégica${o.semPilar.beneficio > 0 ? ` (${reaisMi(o.semPilar.beneficio)})` : ''} fora dos pilares` : ''}
        <br />✓ ganho validado pelo Financeiro · demais valores: benefício potencial informado pelas áreas (o mesmo valor dos cartões)
      </div>
      <div style={{ position: 'absolute', left: O.margem, top: 686, fontSize: 10.5, color: '#A39C9B' }}>beOn Labs · Comitê · {dataLabel}</div>
    </div>
  )
}
