import type { MetaCategoria } from './portfolio-classifier'
export type { MetaCategoria }

export interface JiraStatus {
  id: string
  name: string
  /** Coluna do board de Experimentação onde o status está (só nos épicos; anotada na leitura do Jira). */
  coluna?: string
}

export interface JiraIssueFields {
  summary: string
  status: JiraStatus
  issuetype: { name: string }
  parent?: {
    key: string
    fields: { summary: string; issuetype: { name: string } }
  }
  created?: string
  updated?: string
  description?: string                                // Descrição (texto livre)
  // Epics — board 2735
  customfield_30014?: string                          // Domínio (Empresarial / PME / outros) (was customfield_11661)
  customfield_13406?: unknown                         // Motivo de Bloqueio (opção, texto ou lista)
  customfield_10021?: unknown                         // Flagged: a API devolve uma LISTA de opções ([{ value: 'Impediment' }])
  customfield_30437?: unknown                         // Tipo de Impedimento
  // Preenchido pelo backend: campos de bloqueio/impedimento resolvidos pelo NOME (ver jira.ts), só os preenchidos
  bloqueioCampos?: { id: string; nome: string; valor: string }[]
  labels?: string[]
  issuelinks?: {
    type?: { name?: string; inward?: string; outward?: string }
    inwardIssue?: { key: string; fields?: { summary?: string; status?: { name?: string; statusCategory?: { key?: string } } } }
    outwardIssue?: { key: string }
  }[]
  customfield_30394?: string                          // Sponsor (was customfield_11662)
  customfield_30340?: string                          // BO (Business Owner) (was customfield_11663)
  customfield_30358?: string | { value: string }        // Complexidade (was customfield_11664)
  customfield_30357?: string                          // Time Responsável (Lab) (was customfield_16911, now textfield)
  customfield_31438?: { value: string }                 // Lab Responsável (option select, NOVO)
  customfield_30216?: number                          // Benefício Quantitativo (R$) (was customfield_13242)
  customfield_30222?: string                          // Benefício Qualitativo (was customfield_13243)
  customfield_11987?: { value: string; id: string }   // Domínio (was customfield_16400)
  customfield_11991?: { value: string }                 // PROP DOMINIO 01
  customfield_30021?: { value: string }                 // Domínio (option select) — NOVO
  customfield_30402?: number                          // Custo Estimado Experimento (R$) (was customfield_13571)
  customfield_30453?: string                          // Custo Realizado Experimento (was customfield_11668)
  customfield_30445?: { value: string }               // Segmento (was customfield_11378)
  customfield_30110?: { value: string }               // Portfólio (was customfield_15919)
  customfield_21499?: string                          // Diretoria (was customfield_10904)
  customfield_32432?: { value: string; id?: string } | null // Meta Estratégica (option: 50 - Margem / 70 - NPS / 70 - Receita)
  // Preenchido pelo backend com o valor do campo "Tecnologia" — customfield_ID
  // resolvido em runtime pelo NOME do campo (ver resolverCamposDinamicos em jira.ts)
  tecnologia?: { value: string } | string | null
  // Preenchido pelo backend com o valor do campo "Saída" (motivo de saída do experimento), resolvido pelo nome
  saida?: string | null
  // Preenchido pelo backend com o último comentário (texto plano)
  lastComment?: string | null
  // Prioridade padrão do Jira
  priority?: { id?: string; name?: string } | null
  // Data limite (campo padrão do Jira)
  duedate?: string | null
  // Anexos
  attachment?: { id: string; filename: string; content: string; mimeType: string; created: string }[]
  entrada?: string | null
}

export interface JiraIssue {
  key: string
  fields: JiraIssueFields
}

export interface JiraBoardStatus {
  id: string
  name: string
  description?: string
}

export interface JiraBoardColumn {
  name: string
  statuses: JiraBoardStatus[]
}

export interface JiraBoardConfiguration {
  id: number
  name: string
  type: string
  columnConfig: {
    columns: JiraBoardColumn[]
    constraintType?: string
  }
  /** O filtro (JQL) salvo que define o board. */
  filter?: { id: string | number; self?: string }
}

export interface EpicDetail {
  key: string
  nome: string
  status: JiraStatus
  parentKey: string | null
  tecnologia: string | null
  sponsor: string | null
  bo: string | null
  complexidade: string | null
  timeResponsavel: string | null
  beneficioQuantitativo: number | null
  /** Valor informado no Jira quando o benefício é repetido de outro épico (ciclo/cópia): fica fora das somas. */
  beneficioInformado?: number | null
  /** Épico cujo benefício conta no lugar deste (lib/metricas/beneficio-repetido.ts). */
  beneficioRepetidoDe?: string | null
  beneficioQualitativo: string | null
  dominio: string | null
  custoEstimado: number | null
  custoRealizado: string | null
  segmento: string | null
  portfolio: string | null
  diretoria: string | null
  metaCategoria: string | null
  /** Rótulo do campo "Meta Estratégica" do Jira (ex.: "50 - Margem (Eficiência)"), quando preenchido. */
  metaEstrategica?: string | null
  /** De onde veio a meta: campo do Epic, campo da Iniciativa-mãe ou classificação por IA. */
  metaOrigem?: 'epic' | 'iniciativa' | 'ia' | null
  tipo: string | null
  mercado: string
  descricao: string | null
  motivoBloqueio: string | null
  flagged?: boolean | null
  tipoImpedimento?: string | null
  /** Por que o Epic está bloqueado: flag, campos de bloqueio, status, etiquetas, vínculos (ver lib/bloqueio.ts). */
  sinaisBloqueio?: string[] | null
  statusDetalhado?: string | null
  /** Campo "Saída": por que o experimento saiu (motivo do cancelamento). */
  saida?: string | null
  /** Campo "Hipótese" do épico no Jira (customfield_33647): a fonte de validada/refutada (lib/hipoteses.ts). */
  hipotese?: 'Validada' | 'Refutada' | null
  /** Issues vinculadas a este Epic no Jira (chaves). */
  conectadas?: string[]
  prioridade?: string | null
  duedate?: string | null
  criadoEm?: string | null
  concluidoEm?: string | null
  /** Última vez que o status foi para Cancelado (pelo histórico). */
  canceladoEm?: string | null
  /** Exceção de período (lib/metricas/periodo-ajustado.ts): a data que decide o período, no lugar da regra. */
  dataNoPeriodo?: string | null
  anexos?: { filename: string; url: string }[] | null
  entrada?: string | null
}

export interface Iniciativa {
  key: string
  nome: string
  status: JiraStatus
  metaCategoria: MetaCategoria | null
  epics: EpicDetail[]
  beneficioQuantitativo: number | null     // da própria Iniciativa (customfield_30216)
  beneficioQuantitativoTotal: number       // soma dos Epics filhos
  dominios: string[]
  sponsors: string[]
  segmentos: string[]
  timeResponsavel: string | null
  sponsor: string | null
  criadoEm: string | null
  /** Última atualização da Iniciativa no Jira (campo updated). */
  atualizadoEm?: string | null
  descricao: string | null                  // Solução (description da Iniciativa)
  bo: string | null                         // Business Owner da própria Iniciativa
  dominio: string | null                    // Domínio da própria Iniciativa
  /** Responsável no Jira (assignee), pelo nome de exibição. */
  responsavel?: string | null
  /** Diretoria da própria Iniciativa (campo Diretoria). */
  diretoria?: string | null
  /** Campo "Saída" da Iniciativa (Experimento, outra esteira, motivo do cancelamento). */
  saida?: string | null
  entrada?: string | null
  /** Último comentário da Iniciativa (situação atual / observação no deck Semanal). */
  statusDetalhado?: string | null
  /** Iniciativas vinculadas a esta no Jira (chaves): "Iniciativas conectadas" no deck. */
  conectadas?: string[]
}

export interface PipelineCount {
  BACKLOG: number
  'EM REFINAMENTO': number
  'PRONTO PARA EXECUÇÃO': number
  'EM EXPERIMENTAÇÃO': number
  'AGUARDANDO PILOTO': number
  'EM PILOTO': number
  'EM ESCALA': number
  FINALIZADO: number
  CANCELADO: number
}

export interface MercadoAgregado {
  nome: string
  qtdExperimentos: number
  valorPotencial: number
  dominios: { nome: string; count: number; pct: number }[]
  epics: EpicDetail[]
  alertas: {
    bloqueadosIA: number        // têm Motivo de Bloqueio preenchido
    aguardandoDelivery: number  // status PRONTO PARA EXECUÇÃO (10067)
    semSponsor: number          // sem sponsor indicado
  }
}

export interface LeadTimeStats {
  leadtimeTotalDias: number       // média de dias desde criação até hoje (iniciativas ativas)
  leadtimeConcluidasDias: number  // média de dias desde criação até updated (iniciativas FINALIZADO)
  leadtimePorEstagio: Partial<Record<keyof PipelineCount, number>>  // lead time médio até cada estágio
  cycleTimeExperimentacaoDias: number  // média de dias que os Epics ficam em "EM EXPERIMENTAÇÃO" (já descontado o tempo bloqueado)
  blockedTimeDias: number         // média de dias no status atual para Epics com motivoBloqueio preenchido
  blockedTimeExperimentacaoDias: number  // média de dias bloqueados dos Epics que estão em experimentação
}

export interface CycleTimeEstagio {
  estagio: string           // nome do estágio (ex.: "BACKLOG", "EM REFINAMENTO")
  label: string             // label curto para exibição
  mediaDias: number         // média de dias que as iniciativas ficam nesse estágio
  medianaDias: number       // mediana de dias
  qtdIniciativas: number    // quantas iniciativas passaram por esse estágio
  blockedTimeDias?: number  // média de dias bloqueados nesse estágio (opcional)
  /** Quantos ficaram de fora da média por serem outliers (lib/metricas/regras.ts). */
  outliersRemovidos?: number
}

export interface LeadTimeJornadaFase {
  fase: string           // nome da fase: "Exploração", "Experimentação", "Transição para Piloto", "Piloto", "Escala"
  dias: number           // dias gastos nessa fase
  pct: number            // percentual do lead time total
  cor: string            // cor do bloco na timeline
  destaque?: boolean     // true para fase de Experimentação (laranja)
}

export interface LeadTimeJornada {
  totalDias: number                    // lead time total (Exploração → Escala)
  fases: LeadTimeJornadaFase[]         // fases da jornada
  bottleneck: { fase: string; dias: number; pct: number }  // fase que mais consome tempo
  tempoExploracaoDias: number          // tempo de backlog + refinamento (exploração inicial)
  tempoGeracaoValorDias: number        // tempo de experimentação + piloto (geração de valor)
  tempoEsperaTransicaoDias: number     // tempo de transições (espera)
  tempoImplantacaoEscalaDias: number   // tempo em escala
  blockedTimeDias: number              // média de dias bloqueados dos experimentos concluídos
  blockedTimePct: number               // % do blocked time sobre o total de dias dos concluídos
  insights: string[]                   // bullets de insight executivo
  /** Tempo de experimentação (sem bloqueio e sem outliers) mês a mês, pelos experimentos que terminaram em cada mês. */
  /** Média acumulada de experimentação mês a mês (todos os concluídos até o fim de cada mês). */
  experimentacaoMensal?: { mes: string; ano: number; dias: number | null; experimentos: number; noMes: number }[]
  /** A conta da régua, experimento por experimento (concluídos), para conferir o número. */
  experimentacaoDetalhe?: ExperimentacaoDetalhe[]
}

export interface CycleTimeDiagnostico {
  totalEpics: number        // total de Epics no board
  analisados: number        // Epics com changelog que tiveram períodos em experimentação
  semChangelog: number      // Epics sem changelog (pulados)
  semPeriodo: number        // Epics com changelog mas sem período em experimentação
  naoConcluidos: number     // Epics ainda não concluídos
  semPorte: { key: string; nome: string; cycleTimeDias: number }[]  // Epics analisados sem complexidade definida
}

export interface DashboardData {
  iniciativas: Iniciativa[]
  allEpics: EpicDetail[]
  /** Classe de cada experimento no benefício potencial, calculada com todos os experimentos antes do filtro de período
   * (lib/metricas/potencial.ts). Sem o campo, a tela calcula na hora. */
  classesNoPotencial?: Record<string, import('./metricas/potencial').ClasseNoPotencial>
  /** Período do filtro que gerou estes dados (filtrarDashboardData); sem o campo, todo o período. */
  periodo?: import('./periodo-filter').PeriodoFiltro
  totalEpicsAtivos: number
  beneficioTotal: number
  beneficioMedio: number
  pipeline: PipelineCount
  iniciativasAguardandoPiloto: number
  iniciativasEmPiloto: number
  mercados: MercadoAgregado[]
  mercadosSegmento: MercadoAgregado[]
  top5Epics: EpicDetail[]
  topSponsors: { nome: string; count: number }[]
  statusDistribuicao: { name: string; value: number; color: string }[]
  metasAgregadas: Record<'EBITDA' | 'NPS' | 'Receita', { count: number; valor: number }>
  epicsPorMeta: Record<'EBITDA' | 'NPS' | 'Receita', EpicDetail[]>
  leadTime: LeadTimeStats
  cycleTimeIdeacao: CycleTimeEstagio[]
  cycleTimeExperimentacao: CycleTimeEstagio[]       // quebrado por porte (P/M/G)
  cycleTimeExperimentacaoGeral: CycleTimeEstagio    // agregado geral (visão antiga)
  cycleTimeDiagnostico: CycleTimeDiagnostico
  leadTimeJornada: LeadTimeJornada
  /** Status IDs da coluna "EM PILOTO" no board 2734 */
  pilotoStatusIds: string[]
  /** Status IDs da coluna "EM ESCALA" no board 2734 */
  escalaStatusIds: string[]
}

// ── Tipos para o Dashboard de Monitoramento Estratégico ──

export interface MesValor {
  mes: string   // ex.: "Jan", "Fev", ...
  ano: number
  valor: number
}

export interface SerieMensal {
  meta?: number            // meta anual (opcional, configurável)
  realizado: MesValor[]    // valores acumulados mês a mês (concluídos)
  beneficio: MesValor[]    // benefício potencial acumulado mês a mês (R$)
  anteriores?: number      // concluídos antes do primeiro mês (o ponto de partida do acumulado)
  noPeriodo?: number       // concluídos dentro dos meses do gráfico
  /** Avaliados (experimentos criados) mês a mês, acumulado dentro do período: a outra leitura do crescimento. */
  avaliados?: (MesValor & { epics?: EpicDetail[] })[]
  avaliadosNoPeriodo?: number
  avaliadosAnteriores?: number
}

export interface SerieMensalComEpics extends SerieMensal {
  realizado: (MesValor & { epics?: EpicDetail[] })[]
}

export interface BeneficioPorArea {
  area: string             // ex.: "Marketing", "Tecnologia", "Operações"
  valor: number            // benefício total em R$
  percentual: number       // % do total
}

export interface FunilEtapa {
  etapa: string            // ex.: "Ideias", "Em avaliação"
  quantidade: number
  taxaConversao: number    // % para a próxima etapa (0-100)
}

export interface ConclusaoMensal {
  mes: string
  quantidade: number       // experimentos concluídos no mês
  beneficio: number        // benefício gerado no mês (R$)
}

export interface MaturidadeEstagio {
  estagio: string          // "Discovery", "MVP", "Piloto", "Escala"
  quantidade: number
  cor: string
}

export interface InsightExecutivo {
  texto: string
  tipo: 'positivo' | 'neutro' | 'alerta'
}

export interface IniciativaLab {
  key: string
  nome: string
  status: string        // nome do status
  timeResponsavel: string | null
  sponsor: string | null
  criadoEm: string | null
}

export interface MonitoramentoData {
  // KPI cards
  beneficioPotencial: number
  experimentosConcluidos: number
  taxaConversao: number          // % concluídos / total pipeline
  pipelineAtivo: number
  custoTotal: number             // soma dos custos estimados
  roi: number | null             // beneficio / custo (se custo > 0)

  // Gráficos
  burnup: SerieMensalComEpics
  beneficioPorArea: BeneficioPorArea[]
  funil: FunilEtapa[]
  conclusoesMensais: ConclusaoMensal[]
  maturidade: MaturidadeEstagio[]
  insights: InsightExecutivo[]
  iniciativasPorLab: IniciativaLab[]
  cycleTimeExperimentacao?: CycleTimeEstagio[]
  cycleTimeExperimentacaoGeral?: CycleTimeEstagio
  leadTimeJornada?: LeadTimeJornada
}

export type PeriodoFiltro =
  | { tipo: 'ultimos12' }
  | { tipo: 'semestre'; ano: number; semestre: 1 | 2 }
  | { tipo: 'ano'; ano: number }
  | { tipo: 'tudo' }

// ── Tipos para os Slides do Report ──

export interface IniciativaSlideRow {
  key: string
  nome: string
  fase: string
  dataLimite: string | null
  bloqueado: boolean
  motivoBloqueio: string | null
  descricao: string
  sponsor: string
  diretoria: string
  beneficioLabel: string
  labResponsavel: string
}

export interface IniciativaCandidataRow {
  key: string
  nome: string
  experimento: 'Sim' | 'Não'
  situacaoBadge: 'CONCLUÍDO' | 'EM ANDAMENTO' | 'NOVO CICLO' | 'N/A'
  situacaoTexto: string
  proximosPassos: string
  sponsor: string
  diretoria: string
  beneficioQuantitativo: number | null
  labResponsavel: string
  concluidoEm: string | null
}

export interface BloqueadoSlideRow {
  key: string
  nome: string
  fase: string
  motivoBloqueio: string
  dataLimite: string | null
  descricao: string
  sponsor: string
  diretoria: string
  beneficioLabel: string
  labResponsavel: string
}

export interface IniciativaDelivery {
  nome: string
  experimento: string
  situacaoAtual: string
  proximosPassos: string
  sponsor: string
  dominio: string
}

/** Tempo de experimentação de um experimento concluído: dias em Em andamento e em Em validação, os bloqueados e o líquido. */
export interface ExperimentacaoDetalhe {
  key: string
  nome: string
  porte: string
  andamento: number
  validacao: number
  bloqueado: number
  /** Em andamento + Em validação − bloqueado. */
  dias: number
  fim: string
  /** Fora da curva (Tukey): não entra na média. */
  outlier: boolean
}
