// Benefício potencial: regra única do que entra na conta, usada pelo Semanal (lib/weekly.ts) e pela Estratégia
// (lib/estrategia/resultados.ts). Ficha: catalogo.ts, métrica "beneficio".
//
// Entra todo experimento que não foi cancelado nem teve a hipótese refutada:
// - Em exploração: status da coluna Backlog do board de Experimentação.
// - Em andamento: Em refinamento, Em andamento ou Em validação.
// - Outras fases: qualquer outro status em aberto (por exemplo, Pronto para execução).
// - Hipótese validada: concluído com o campo Hipótese = Validada no Jira (lib/hipoteses.ts); com o campo vazio, a
//   iniciativa-mãe em Aguardando piloto, Em piloto ou Em escala, ou o ajuste manual (ajustes-hipoteses.ts).
// - Continua em outro ciclo: concluído sem validação, mas o mesmo experimento segue em outro ciclo (mesmo nome sem o
//   "Ciclo N", ou mesma iniciativa-mãe) que entra na conta. Não é hipótese refutada: o experimento continua.
// Fica fora: cancelado e concluído com hipótese refutada. O benefício repetido (ciclos e cópias) já vem zerado da
// montagem dos dados (beneficio-repetido.ts), então soma uma vez só.

import type { EpicDetail, Iniciativa } from '../types'
import { ehExperimentoConcluido, nomeDeCancelado } from '../concluido'
import { etapaValidada, hipoteseValidadaDoEpic } from '../hipoteses'
import { ehStatusEmExecucao, ehStatusEmRefinamento, ehStatusEmValidacao } from './regras'
import { nomeBaseDoExperimento } from './beneficio-repetido'
import { ajusteDeHipotese } from './ajustes-hipoteses'

/** Status do Backlog do board de Experimentação, quando a configuração do board não vem junto (o id conhecido). */
export const IDS_EXPLORACAO_PADRAO = ['10004']

export type GrupoNoPotencial = 'exploracao' | 'andamento' | 'outras_fases' | 'validada' | 'outro_ciclo'

export const GRUPOS_DO_POTENCIAL: { id: GrupoNoPotencial; titulo: string; descricao: string }[] = [
  { id: 'exploracao', titulo: 'Em exploração', descricao: 'Backlog' },
  { id: 'andamento', titulo: 'Em andamento', descricao: 'Em refinamento, Em andamento e Em validação' },
  { id: 'outras_fases', titulo: 'Outras fases', descricao: 'Em aberto fora dessas colunas, como Pronto para execução' },
  { id: 'validada', titulo: 'Hipóteses validadas', descricao: 'Concluídos com o campo Hipótese = Validada no Jira (vazio: a iniciativa em Aguardando piloto, Piloto ou Escala, ou ajuste)' },
  { id: 'outro_ciclo', titulo: 'Continuam em outro ciclo', descricao: 'Concluídos cujo experimento segue em outro ciclo' },
]

export interface ClasseNoPotencial {
  /** Onde entra no potencial; null = fora da conta. */
  grupo: GrupoNoPotencial | null
  /** Por que está fora (só com grupo null). */
  fora: 'cancelado' | 'refutado' | null
  /** O dado do caso: o ajuste, o ciclo que continua, o status da mãe. */
  detalhe: string | null
}

type Epic = Pick<EpicDetail, 'key' | 'nome' | 'status' | 'parentKey' | 'hipotese'>
type StatusDaMae = Iniciativa['status'] | null | undefined

const cancelado = (e: Pick<EpicDetail, 'status'>) => e.status?.id === '10015' || nomeDeCancelado(e.status?.name)

/** Hipótese validada: o campo "Hipótese" do Jira; vazio, a mãe numa etapa validada ou o ajuste (lib/hipoteses.ts). */
export function hipoteseValidada(e: Pick<EpicDetail, 'nome' | 'hipotese'>, statusDaMae: StatusDaMae): boolean {
  return hipoteseValidadaDoEpic(e, statusDaMae)
}

/** O grupo pelo status do próprio experimento, sem olhar os outros ciclos. */
function grupoPeloStatus(e: Epic, statusDaMae: StatusDaMae, ids: Set<string>): GrupoNoPotencial | null {
  if (cancelado(e)) return null
  if (ehExperimentoConcluido(e)) return hipoteseValidada(e, statusDaMae) ? 'validada' : null
  if (ehStatusEmRefinamento(e.status) || ehStatusEmExecucao(e.status) || ehStatusEmValidacao(e.status)) return 'andamento'
  return ids.has(e.status?.id) ? 'exploracao' : 'outras_fases'
}

/** Classifica cada experimento no benefício potencial (chave do épico → classe). */
export function classificarNoPotencial(epics: Epic[], iniciativas: Pick<Iniciativa, 'key' | 'status'>[], idsExploracao: string[] = IDS_EXPLORACAO_PADRAO): Map<string, ClasseNoPotencial> {
  const ids = new Set(idsExploracao)
  const maes = new Map(iniciativas.map(i => [i.key, i]))
  const proprio = new Map(epics.map(e => [e.key, grupoPeloStatus(e, e.parentKey ? maes.get(e.parentKey)?.status : null, ids)]))

  // Ciclos do mesmo experimento: mesmo nome sem o marcador de ciclo ou mesma iniciativa-mãe.
  const chavesDe = (e: Epic) => {
    const base = nomeBaseDoExperimento(e.nome ?? '')
    return [...(base ? [`n:${base}`] : []), ...(e.parentKey ? [`p:${e.parentKey}`] : [])]
  }
  const porChave = new Map<string, Epic[]>()
  for (const e of epics) for (const c of chavesDe(e)) porChave.set(c, [...(porChave.get(c) ?? []), e])
  const cicloQueContinua = (e: Epic): Epic | null => {
    const chaves = chavesDe(e)
    // Conta o ciclo em aberto ou validado pela própria mãe; o validado só por ajuste não puxa os outros.
    const segue = (o: Epic) => { const g = proprio.get(o.key); return !!g && (g !== 'validada' || o.hipotese === 'Validada' || !!etapaValidada(o.parentKey ? maes.get(o.parentKey)?.status : null)) }
    const outros = chaves.flatMap(c => porChave.get(c) ?? []).filter(o => o.key !== e.key && segue(o))
    return outros.sort((a, b) => (b.key > a.key ? 1 : -1))[0] ?? null
  }

  const classes = new Map<string, ClasseNoPotencial>()
  for (const e of epics) {
    const grupo = proprio.get(e.key) ?? null
    const mae = e.parentKey ? maes.get(e.parentKey) : undefined
    if (grupo) {
      const ajuste = grupo === 'validada' && !e.hipotese && !etapaValidada(mae?.status) ? ajusteDeHipotese(e.nome) : null
      classes.set(e.key, { grupo, fora: null, detalhe: ajuste ? `Ajuste: ${ajuste.motivo}` : null })
    } else if (cancelado(e)) {
      classes.set(e.key, { grupo: null, fora: 'cancelado', detalhe: `Status no Jira: ${e.status?.name}` })
    } else {
      const outro = cicloQueContinua(e)
      if (outro) classes.set(e.key, { grupo: 'outro_ciclo', fora: null, detalhe: `Continua em ${outro.key} (${outro.nome}), ${outro.status?.name}` })
      else classes.set(e.key, {
        grupo: null, fora: 'refutado',
        detalhe: `${mae ? `Iniciativa-mãe ${mae.key} em ${mae.status?.name}` : 'Concluído sem iniciativa-mãe'}; nenhum outro ciclo em aberto ou validado`,
      })
    }
  }
  return classes
}
