'use client'

// O benefício do Painel da Semanal: o validado pelo Financeiro e os experimentos que compõem o potencial (o que ainda
// não foi validado).

import { Dialog } from '@/components/ui'
import { formatarValor } from '@/lib/portfolio/filtros'
import type { SemanalBeneficioDetalhe } from '@/lib/semanal'
import type { EpicConsiderado } from '@/lib/weekly'
import { GRUPOS_DO_POTENCIAL } from '@/lib/metricas/potencial'

const GRUPOS = GRUPOS_DO_POTENCIAL

const soma = (itens: EpicConsiderado[]) => itens.reduce((s, e) => s + (e.validado ? 0 : e.beneficio ?? 0), 0)

function Valor({ e }: { e: EpicConsiderado }) {
  if (e.beneficio) return <span className="font-semibold tabular-nums text-beon-ink">{formatarValor(e.beneficio)}</span>
  return <span className="text-beon-muted">{e.semBeneficio ? 'Sem benefício' : 'Só qualitativo'}</span>
}

export default function DetalheBeneficio({ aberto, onFechar, total, detalhe }: {
  aberto: boolean
  onFechar: () => void
  total: number
  detalhe: SemanalBeneficioDetalhe
}) {
  const { fora, validados = [] } = detalhe
  // O já validado sai do potencial: aparece à parte, no Validado.
  const itens = detalhe.itens.filter(e => !e.validado)
  const jaValidados = detalhe.itens.filter(e => e.validado)
  const comValor = itens.filter(e => e.beneficio).length
  return (
    <Dialog open={aberto} onClose={onFechar} size="lg" title="Benefício potencial e validado"
      description="Potencial: o que ainda não foi validado (em aberto, hipóteses validadas e o que continua em outro ciclo; sem cancelados e refutados). Validado: o que o Financeiro já validou.">
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl bg-beon-soft px-4 py-3">
          <div>
            <p className="text-2xl font-semibold tracking-tight tabular-nums text-beon-ink">{formatarValor(total)}</p>
            <p className="text-xs text-beon-muted">Benefício potencial · {itens.length} experimentos ainda não validados · {comValor} com benefício registrado</p>
          </div>
          <p className="text-xs text-beon-muted">
            Fora da conta: <b className="text-beon-ink">{fora.cancelados}</b> cancelados e <b className="text-beon-ink">{fora.refutados}</b> concluídos com hipótese refutada
          </p>
        </div>

        {validados.length > 0 && (
          <section aria-label="Benefício validado">
            <div className="flex items-baseline justify-between gap-3 border-b border-beon-line pb-1.5">
              <div>
                <h3 className="text-sm font-semibold text-beon-ink">Benefício validado <span className="font-normal text-beon-muted">· {validados.length}</span></h3>
                <p className="text-[11px] text-beon-muted">Validado pelo Financeiro. Os experimentos dele saem do potencial.</p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-beon-red">{formatarValor(validados.reduce((s, v) => s + v.valor, 0))}</span>
            </div>
            <ul className="divide-y divide-beon-line">
              {validados.map(v => (
                <li key={v.nome} className="flex items-start justify-between gap-4 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate text-beon-ink">{v.nome}</p>
                    <p className="truncate text-[11px] text-beon-muted">
                      {v.chave ?? 'sem chave'} · validado em {v.anoDaValidacao}
                      {jaValidados.some(e => e.validado === v.nome) && <> · estimativa que saiu do potencial: {formatarValor(jaValidados.filter(e => e.validado === v.nome).reduce((s, e) => s + (e.beneficio ?? 0), 0))}</>}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-beon-ink">{formatarValor(v.valor)}{v.periodo ? ` ${v.periodo}` : ''}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {itens.length === 0 && (
          <p className="text-sm text-beon-muted">Dados de exemplo: a lista aparece quando a Semanal é carregada com os dados do Jira.</p>
        )}

        {GRUPOS.map(g => {
          const lista = itens.filter(e => e.grupo === g.id).sort((a, b) => (b.beneficio ?? 0) - (a.beneficio ?? 0) || a.nome.localeCompare(b.nome, 'pt-BR'))
          if (!lista.length) return null
          return (
            <section key={g.id} aria-label={g.titulo}>
              <div className="flex items-baseline justify-between gap-3 border-b border-beon-line pb-1.5">
                <div>
                  <h3 className="text-sm font-semibold text-beon-ink">{g.titulo} <span className="font-normal text-beon-muted">· {lista.length}</span></h3>
                  <p className="text-[11px] text-beon-muted">{g.descricao}</p>
                </div>
                <span className="text-sm font-semibold tabular-nums text-beon-ink">{formatarValor(soma(lista))}</span>
              </div>
              <ul className="divide-y divide-beon-line">
                {lista.map(e => (
                  <li key={e.key} className="flex items-start justify-between gap-4 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate text-beon-ink">{e.nome}</p>
                      <p className="truncate text-[11px] text-beon-muted">
                        {e.key} · {e.status}
                        {g.id === 'validada' && e.hipotese === 'Validada' && <> · Hipótese validada no Jira</>}
                        {g.id === 'validada' && !e.hipotese && e.iniciativa && !e.nota && <> · Iniciativa {e.iniciativa.key} em {e.iniciativa.status}</>}
                      </p>
                      {e.nota && <p className="text-[11px] text-beon-red">{e.nota}</p>}
                    </div>
                    <span className="shrink-0 text-right"><Valor e={e} /></span>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </Dialog>
  )
}
