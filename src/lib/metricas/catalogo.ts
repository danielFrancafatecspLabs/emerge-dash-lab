// Mapa de Métricas: o catálogo de todas as métricas de experimentação do beOn Labs, com o que cada uma mede, de que
// dados ela se compõe e como é calculada. O texto segue as regras do app (Semanal, Estratégia, Comparativo, Exploração):
// quando uma regra muda lá, a ficha muda aqui. Os valores atuais saem de `valores.ts`.
//
// GOVERNANÇA: as regras de conta compartilhadas (média, mediana, outliers, status, série mensal) ficam em `regras.ts`.
// Antes de mudar uma métrica, reaproveitar uma em outra tela ou criar uma parecida, revise juntos: a ficha aqui,
// a regra em `regras.ts`, todas as telas listadas em `ondeAparece` e os testes. Uma métrica, uma regra, uma ficha.

export type GrupoId = 'funil' | 'conversao' | 'tempo' | 'capacidade' | 'valor' | 'qualidade' | 'exploracao'

export interface GrupoMetricas {
  id: GrupoId
  nome: string
  /** Uma linha sobre o que o grupo responde. */
  pergunta: string
  cor: string
}

export interface Metrica {
  id: string
  grupo: GrupoId
  nome: string
  /** Rótulo curto, para a ponta do mapa. */
  curto: string
  oQueE: string
  /** Os dados que entram na conta. */
  composicao: string[]
  /** A conta, em uma ou duas frases. */
  calculo: string
  /** Telas do app em que o número aparece. */
  ondeAparece: string[]
  /** Qual direção é boa (null quando não há lado bom). */
  melhor: 'maior' | 'menor' | null
}

export const GRUPOS: GrupoMetricas[] = [
  { id: 'funil', nome: 'Funil e volume', pergunta: 'Quantos experimentos temos e onde estão?', cor: '#C0282D' },
  { id: 'tempo', nome: 'Tempo', pergunta: 'Quanto tempo cada etapa leva?', cor: '#2F6FB3' },
  { id: 'exploracao', nome: 'Exploração', pergunta: 'O que está chegando para virar experimento?', cor: '#6B0E0E' },
  { id: 'conversao', nome: 'Conversão e resultado', pergunta: 'Quantos experimentos viram valor?', cor: '#D9772B' },
  { id: 'capacidade', nome: 'Capacidade', pergunta: 'Quanto o time entrega?', cor: '#0E9AA7' },
  { id: 'valor', nome: 'Valor', pergunta: 'Quanto valor está em jogo?', cor: '#2E7D46' },
  { id: 'qualidade', nome: 'Qualidade do dado', pergunta: 'O cadastro sustenta os números?', cor: '#A87A0C' },
]

const BOARD_EXP = 'Experimentos do board de Experimentação no Jira (os arquivados ficam fora de todas as contas)'
const STATUS_EXP = 'Status de cada experimento e a coluna do board em que ele está'
const HISTORICO = 'Histórico de status de cada experimento (quando entrou e saiu de cada coluna)'
const STATUS_INI = 'Status da iniciativa-mãe no board de Ideação'

export const METRICAS: Metrica[] = [
  // ── Funil e volume ──────────────────────────────────────────────────────────
  {
    id: 'total', grupo: 'funil', nome: 'Experimentos no portfólio', curto: 'Experimentos no portfólio',
    oQueE: 'Todos os experimentos que o beOn Labs já abriu: em exploração, em andamento, concluídos e cancelados.',
    composicao: [BOARD_EXP],
    calculo: 'Contagem de todos os experimentos do board de Experimentação. As cinco fatias do funil (exploração, andamento, validadas, refutadas e cancelados) somam este total.',
    ondeAparece: ['Semanal', 'Weekly', 'Estratégia'], melhor: null,
  },
  {
    id: 'avaliados', grupo: 'funil', nome: 'Experimentos no período', curto: 'Experimentos no período',
    oQueE: 'Quantos experimentos o portfólio teve no período: os que terminaram nele e os que estão em aberto.',
    composicao: [BOARD_EXP, 'Data de conclusão, de cancelamento ou de criação de cada experimento'],
    calculo: 'Concluído conta pela data de conclusão; cancelado, pela de cancelamento; em aberto, pela de criação (lib/concluido.ts, dataDoExperimento). Exceção: os itens da lista em lib/metricas/periodo-ajustado.ts (ativos hoje no board, criados ou concluídos num ano anterior) contam inteiros no ano indicado e saem do original, em todas as telas. Contagem mês a mês e acumulada. É o mesmo total do Funil da Estratégia e do Semanal.',
    ondeAparece: ['Estratégia', 'Monitoramento', 'Mapa de Métricas'], melhor: 'maior',
  },
  {
    id: 'exploracao', grupo: 'funil', nome: 'Em exploração', curto: 'Em exploração',
    oQueE: 'Experimentos já aprovados como experimento, mas que ainda não começaram: estão no Backlog.',
    composicao: [STATUS_EXP, 'Coluna Backlog do board de Experimentação'],
    calculo: 'Contagem dos experimentos na coluna Backlog (Em refinamento já conta como Em andamento).',
    ondeAparece: ['Semanal', 'Exploração', 'Comparativo'], melhor: null,
  },
  {
    id: 'andamento', grupo: 'funil', nome: 'Em andamento', curto: 'Em andamento',
    oQueE: 'Experimentos em execução: sendo refinados com a área, construídos ou validados.',
    composicao: [STATUS_EXP],
    calculo: 'Contagem dos experimentos em Em refinamento, Em andamento e Em validação, sem os cancelados (regra única em regras.ts).',
    ondeAparece: ['Semanal', 'Weekly', 'Estratégia', 'Comparativo', 'Operacional', 'Portfólio'], melhor: null,
  },
  {
    id: 'validadas', grupo: 'funil', nome: 'Hipóteses validadas', curto: 'Hipóteses validadas',
    oQueE: 'Experimentos concluídos cuja hipótese se confirmou e a iniciativa seguiu adiante.',
    composicao: [STATUS_EXP, STATUS_INI],
    calculo: 'Experimentos concluídos com o campo "Hipótese" do experimento = Validada no Jira. Com o campo vazio, vale a regra antiga: a iniciativa-mãe em Aguardando piloto, Em piloto ou Em escala.',
    ondeAparece: ['Semanal', 'Estratégia', 'Comparativo', 'Portfólio'], melhor: 'maior',
  },
  {
    id: 'refutadas', grupo: 'funil', nome: 'Hipóteses refutadas', curto: 'Hipóteses refutadas',
    oQueE: 'Experimentos concluídos que geraram aprendizado, mas não avançaram para piloto.',
    composicao: [STATUS_EXP, STATUS_INI],
    calculo: 'Experimentos concluídos com o campo "Hipótese" do experimento = Refutada no Jira. Com o campo vazio, vale a regra antiga: a iniciativa-mãe fora de Aguardando piloto, Em piloto e Em escala.',
    ondeAparece: ['Semanal', 'Comparativo'], melhor: null,
  },
  {
    id: 'cancelados', grupo: 'funil', nome: 'Experimentos cancelados', curto: 'Cancelados',
    oQueE: 'Experimentos encerrados antes de concluir.',
    composicao: [STATUS_EXP],
    calculo: 'Contagem dos experimentos com status Cancelado (pelo nome do status, que vale mais que o id).',
    ondeAparece: ['Semanal', 'Weekly', 'Comparativo'], melhor: 'menor',
  },

  // ── Tempo ───────────────────────────────────────────────────────────────────
  {
    id: 'leadExploracao', grupo: 'tempo', nome: 'Lead time da Exploração', curto: 'Lead time da Exploração',
    oQueE: 'Quanto tempo uma ideia leva da entrada no board de Ideação até começar a ser experimentada.',
    composicao: ['Data de criação da iniciativa', 'Histórico de status da iniciativa (entrada em Experimentação)'],
    calculo: 'Dias entre a criação da iniciativa e a entrada em Experimentação. O número do período é a mediana das iniciativas que entraram em Experimentação nele.',
    ondeAparece: ['Comparativo', 'Estratégia'], melhor: 'menor',
  },
  {
    id: 'leadExperimentacao', grupo: 'tempo', nome: 'Lead time da Experimentação', curto: 'Lead time da Experimentação',
    oQueE: 'Tempo total de execução de um experimento, do início ao fim, incluindo os períodos parado.',
    composicao: [HISTORICO, 'Períodos bloqueados de cada experimento'],
    calculo: 'Soma do tempo em Em andamento e Em validação dos experimentos concluídos, contando os bloqueios. O número do período é a mediana.',
    ondeAparece: ['Comparativo'], melhor: 'menor',
  },
  {
    id: 'cycleExperimentacao', grupo: 'tempo', nome: 'Cycle time da Experimentação', curto: 'Cycle time da Experimentação',
    oQueE: 'Tempo em que o experimento andou de fato: o lead time sem os períodos bloqueados.',
    composicao: [HISTORICO, 'Períodos bloqueados de cada experimento'],
    calculo: 'Lead time da Experimentação menos os dias bloqueados. No Comparativo, o número do período é a mediana dos experimentos concluídos nele. Na Estratégia (Jornada de Adoção), é a média de dias em Em andamento + Em validação − dias bloqueados dos concluídos, sem os fora da curva (Tukey sobre todos os concluídos, regras.ts); a mesma população vale para cada complexidade e para a evolução dos últimos 12 meses (em cada mês, a média de todos os concluídos até ali; o último ponto é a régua). O botão "Ver a conta" mostra experimento por experimento.',
    ondeAparece: ['Comparativo', 'Estratégia'], melhor: 'menor',
  },
  {
    id: 'cyclePorComplexidade', grupo: 'tempo', nome: 'Cycle time por complexidade', curto: 'Cycle time por complexidade',
    oQueE: 'O cycle time da experimentação separado por porte do experimento: baixa, média e alta complexidade.',
    composicao: [HISTORICO, 'Campo Complexidade de cada experimento (Baixa, Média, Alta)'],
    calculo: 'Média de dias em Em andamento + Em validação − dias bloqueados dos concluídos de cada complexidade, sem os fora da curva (os mesmos excluídos da régua da Jornada).',
    ondeAparece: ['Estratégia'], melhor: 'menor',
  },
  {
    id: 'tempoBloqueado', grupo: 'tempo', nome: 'Tempo bloqueado', curto: 'Tempo bloqueado',
    oQueE: 'Quanto do tempo de execução os experimentos passaram parados por bloqueio ou impedimento.',
    composicao: [HISTORICO, 'Sinais de bloqueio no histórico: flag de impedimento, Motivo de Bloqueio, Tipo de Impedimento e status de bloqueio'],
    calculo: 'Dias bloqueados dos experimentos concluídos ÷ dias totais de execução deles, em %.',
    ondeAparece: ['Estratégia', 'Comparativo'], melhor: 'menor',
  },
  {
    id: 'aguardandoPiloto', grupo: 'tempo', nome: 'Cycle time de Aguardando piloto', curto: 'Aguardando piloto',
    oQueE: 'Quanto tempo uma hipótese validada espera até o piloto começar.',
    composicao: ['Histórico de status da iniciativa no board de Ideação'],
    calculo: 'Dias que a iniciativa ficou em Aguardando piloto (somando as passagens; a que ainda está lá conta até hoje). No Comparativo, o número do período é a mediana das que saíram nele; na Estratégia, a média vira a fase Transição para piloto da Jornada.',
    ondeAparece: ['Comparativo', 'Estratégia'], melhor: 'menor',
  },
  {
    id: 'piloto', grupo: 'tempo', nome: 'Cycle time do Piloto', curto: 'Cycle time do Piloto',
    oQueE: 'Quanto dura um piloto em campo com a área de negócio.',
    composicao: ['Histórico de status da iniciativa no board de Ideação'],
    calculo: 'Dias que a iniciativa ficou Em piloto (somando as passagens; a que ainda está lá conta até hoje). No Comparativo, o número do período é a mediana das que saíram nele; na Estratégia, a média vira a fase Piloto da Jornada.',
    ondeAparece: ['Comparativo', 'Estratégia'], melhor: 'menor',
  },
  {
    id: 'leadJornada', grupo: 'tempo', nome: 'Lead time da jornada', curto: 'Lead time da jornada',
    oQueE: 'O caminho completo de uma ideia: exploração, experimentação, transição para piloto, piloto e escala.',
    composicao: ['Histórico de status dos experimentos e das iniciativas', 'Períodos bloqueados'],
    calculo: 'Soma do tempo médio de cada fase: exploração; experimentação sem os períodos bloqueados e sem outliers; transição para piloto (tempo em Aguardando piloto); piloto (tempo Em piloto); e escala. Mostra também a fase que mais consome tempo (o gargalo).',
    ondeAparece: ['Estratégia'], melhor: 'menor',
  },

  // ── Exploração ──────────────────────────────────────────────────────────────
  {
    id: 'oportunidades', grupo: 'exploracao', nome: 'Oportunidades em exploração', curto: 'Oportunidades em exploração',
    oQueE: 'Tudo o que está na porta de entrada: ideias em estruturação mais as já direcionadas para experimentação.',
    composicao: ['Iniciativas do board de Ideação em Backlog ou Em refinamento, sem experimento aberto', 'Experimentos nas colunas Backlog e Refinamento'],
    calculo: 'Iniciativas em estruturação + experimentos direcionados.',
    ondeAparece: ['Exploração'], melhor: null,
  },
  {
    id: 'emEstruturacao', grupo: 'exploracao', nome: 'Em estruturação', curto: 'Em estruturação',
    oQueE: 'Ideias novas que ainda estão sendo entendidas e estruturadas antes do Gate 1.',
    composicao: [STATUS_INI, 'Se a iniciativa já tem experimento aberto'],
    calculo: 'Iniciativas em Backlog ou Em refinamento (ou numa etapa de 1 a 5 da exploração) que ainda não têm experimento.',
    ondeAparece: ['Exploração'], melhor: null,
  },
  {
    id: 'direcionadas', grupo: 'exploracao', nome: 'Direcionadas para Experimentação', curto: 'Direcionadas',
    oQueE: 'Ideias que passaram pelo Gate 1 e já viraram experimento, aguardando o início.',
    composicao: [STATUS_EXP],
    calculo: 'Experimentos na coluna Backlog do board de Experimentação (Em refinamento já conta como Em andamento).',
    ondeAparece: ['Exploração', 'Semanal'], melhor: null,
  },

  // ── Conversão e resultado ───────────────────────────────────────────────────
  {
    id: 'taxaValidacao', grupo: 'conversao', nome: 'Taxa de validação', curto: 'Taxa de validação',
    oQueE: 'De cada experimento que termina, quantos confirmam a hipótese.',
    composicao: ['Hipóteses validadas', 'Hipóteses refutadas'],
    calculo: 'Validadas ÷ (validadas + refutadas), em %.',
    ondeAparece: ['Comparativo'], melhor: 'maior',
  },
  {
    id: 'conversaoPiloto', grupo: 'conversao', nome: 'Conversão para piloto', curto: 'Conversão para piloto',
    oQueE: 'Quanto do portfólio de experimentos já chegou a piloto ou escala.',
    composicao: [STATUS_INI, 'Total de experimentos no portfólio'],
    calculo: 'Iniciativas em Em piloto ou Em escala ÷ experimentos no portfólio, em %.',
    ondeAparece: ['Weekly', 'Semanal', 'Estratégia'], melhor: 'maior',
  },
  {
    id: 'conversaoEscala', grupo: 'conversao', nome: 'Conversão para escala', curto: 'Conversão para escala',
    oQueE: 'Quanto do portfólio virou solução em escala na operação.',
    composicao: [STATUS_INI, 'Total de experimentos no portfólio'],
    calculo: 'Iniciativas Em escala ÷ experimentos no portfólio, em %.',
    ondeAparece: ['Weekly', 'Semanal', 'Estratégia'], melhor: 'maior',
  },
  {
    id: 'taxaCancelamento', grupo: 'conversao', nome: 'Taxa de cancelamento', curto: 'Taxa de cancelamento',
    oQueE: 'Quanto do portfólio foi encerrado antes de concluir.',
    composicao: ['Experimentos cancelados', 'Total de experimentos no portfólio'],
    calculo: 'Cancelados ÷ experimentos no portfólio, em %.',
    ondeAparece: ['Semanal'], melhor: 'menor',
  },
  {
    id: 'motivoCancelamento', grupo: 'conversao', nome: 'Principal motivo de cancelamento', curto: 'Motivo de cancelamento',
    oQueE: 'Por que os experimentos são encerrados antes de concluir.',
    composicao: ['Campo Saída de cada experimento cancelado (na falta dele, o motivo de bloqueio)'],
    calculo: 'Ranking dos motivos registrados no campo Saída; mostra o mais frequente e quanto ele representa dos cancelados.',
    ondeAparece: ['Semanal'], melhor: null,
  },

  // ── Capacidade ──────────────────────────────────────────────────────────────
  {
    id: 'vazao', grupo: 'capacidade', nome: 'Vazão mensal', curto: 'Vazão (concluídos por mês)',
    oQueE: 'Quantos experimentos o time conclui por mês, em média.',
    composicao: ['Data de conclusão de cada experimento (pelo histórico)'],
    calculo: 'Experimentos concluídos no ano ÷ meses do ano até hoje.',
    ondeAparece: ['Comparativo'], melhor: 'maior',
  },
  {
    id: 'concluidos', grupo: 'capacidade', nome: 'Experimentos concluídos', curto: 'Concluídos no ano',
    oQueE: 'Experimentos que terminaram, com a hipótese validada ou refutada.',
    composicao: ['Data de conclusão de cada experimento (pelo histórico)'],
    calculo: 'Contagem dos experimentos que chegaram a Concluído no período (aqui, o ano atual).',
    ondeAparece: ['Comparativo', 'Estratégia', 'Monitoramento'], melhor: 'maior',
  },
  {
    id: 'concluidosPorComplexidade', grupo: 'capacidade', nome: 'Concluídos por complexidade', curto: 'Concluídos por complexidade',
    oQueE: 'O mix de entregas do time: quantos experimentos de baixa, média e alta complexidade foram concluídos.',
    composicao: ['Experimentos concluídos', 'Campo Complexidade (Baixa, Média, Alta)'],
    calculo: 'Contagem dos experimentos concluídos agrupados pela complexidade; os sem complexidade ficam à parte.',
    ondeAparece: ['Estratégia'], melhor: null,
  },

  // ── Valor ───────────────────────────────────────────────────────────────────
  {
    id: 'beneficio', grupo: 'valor', nome: 'Benefício potencial', curto: 'Benefício potencial',
    oQueE: 'O valor que as áreas de negócio estimam para os experimentos em jogo.',
    composicao: ['Campo Benefício Quantitativo (R$) de cada experimento', 'Situação do experimento'],
    calculo: 'O potencial é o que ainda não foi validado: experimentos validados pelo Financeiro (lib/estrategia/validados.ts) saem do potencial e entram no Validado, a partir do ano da validação (antes dele, ainda eram potencial). Soma do benefício de tudo o que não foi cancelado nem teve a hipótese refutada: exploração, andamento, outras fases em aberto (como Pronto para execução), hipóteses validadas (inclusive por ajuste confirmado pelo time) e concluídos cujo experimento continua em outro ciclo. Regra única em lib/metricas/potencial.ts. O mesmo experimento repetido em vários ciclos ou cópias conta uma vez só (beneficio-repetido.ts). Na Estratégia, "Fora do potencial" lista o que ficou de fora e o motivo (cancelado, refutado, repetido) e o que entra por regra especial.',
    ondeAparece: ['Semanal', 'Estratégia', 'Comparativo'], melhor: 'maior',
  },
  {
    id: 'beneficioPorPilar', grupo: 'valor', nome: 'Benefício por pilar e por área', curto: 'Pilar 70-70-50 e áreas',
    oQueE: 'Quantos experimentos ativos e quanto benefício cada pilar da ambição 70-70-50 e cada grupo de áreas tem.',
    composicao: ['Itens dos cartões Exploração, Experimentação, Piloto e Escala do painel da Semanal', 'Benefício de cada item no cartão', 'Campo Meta Estratégica (NPS, Receita, Margem)', 'Campo Domínio'],
    calculo: 'Ativos: exatamente os itens dos quatro cartões do painel (experimentos em Exploração e Experimentação; iniciativas em Aguardando piloto, Piloto e Escala, como os cartões contam), então a soma bate com o painel. Benefício: o mesmo valor do item no cartão, com ✓ quando validado pelo Financeiro. Pilar pela Meta Estratégica do experimento ou da iniciativa (sem a classificação por IA); área pelo Domínio, agrupado em Digital, Atendimento e Comercial, Operações Técnicas, Financeiro e GE e Demais áreas. Regra em lib/semanal-onde.ts.',
    ondeAparece: ['Semanal'], melhor: 'maior',
  },
  {
    id: 'culturaArea', grupo: 'valor', nome: 'Cultura de experimentação da área', curto: 'Cultura da área',
    oQueE: 'Em que estágio cada grupo de áreas está: autônomo, em adoção ou inicial.',
    composicao: ['Laboratório responsável dos experimentos ativos', 'Benefício mapeado dos experimentos ativos'],
    calculo: 'Autônoma: metade ou mais dos experimentos ativos do grupo conduzidos por um laboratório próprio da área (não o beOn Labs nem Área de Negócio). Em adoção: pelo menos 2 experimentos com benefício mapeado e pelo menos 1 em cada 4. Inicial: o resto. Regra em lib/semanal-onde.ts (culturaDoGrupo).',
    ondeAparece: ['Semanal'], melhor: null,
  },
  {
    id: 'potencialControle', grupo: 'valor', nome: 'Potencial no controle financeiro', curto: 'Potencial (Financeiro)',
    oQueE: 'O benefício potencial que o Financeiro acompanha: todo experimento com benefício informado, menos os cancelados.',
    composicao: ['Campo Benefício Quantitativo (R$) de cada experimento', 'Situação do experimento'],
    calculo: 'Soma do benefício dos experimentos não cancelados (refutados continuam na conta, como na Estratégia), contando uma vez só o mesmo experimento repetido em vários ciclos ou cópias. Regras em lib/beneficios-resumo.ts e beneficio-repetido.ts.',
    ondeAparece: ['Benefícios'], melhor: 'maior',
  },
  {
    id: 'validadoFinanceiro', grupo: 'valor', nome: 'Benefício validado pelo Financeiro', curto: 'Validado pelo Financeiro',
    oQueE: 'O valor que o Financeiro confirmou no controle de benefícios do portal.',
    composicao: ['Status de validação registrado pelo Financeiro', 'Valor validado informado (ou o potencial, sem ele)'],
    calculo: 'Soma do valor validado dos experimentos com status Validado, sem os cancelados. Taxa de validação = validado ÷ potencial no controle.',
    ondeAparece: ['Benefícios'], melhor: 'maior',
  },
  {
    id: 'beneficioValidadas', grupo: 'valor', nome: 'Benefício das hipóteses validadas', curto: 'Benefício validado',
    oQueE: 'O valor potencial dos experimentos que confirmaram a hipótese.',
    composicao: ['Campo Benefício Quantitativo (R$)', 'Hipóteses validadas'],
    calculo: 'Soma do benefício dos experimentos com hipótese validada.',
    ondeAparece: ['Comparativo'], melhor: 'maior',
  },
  {
    id: 'custo', grupo: 'valor', nome: 'Custo estimado', curto: 'Custo estimado',
    oQueE: 'O investimento previsto para executar os experimentos.',
    composicao: ['Campo Custo Estimado Experimento (R$)'],
    calculo: 'Soma do custo estimado dos experimentos não cancelados.',
    ondeAparece: ['Monitoramento'], melhor: null,
  },
  {
    id: 'roi', grupo: 'valor', nome: 'Retorno potencial (benefício ÷ custo)', curto: 'Benefício ÷ custo',
    oQueE: 'Quantos reais de benefício potencial cada real de custo estimado traz.',
    composicao: ['Benefício potencial', 'Custo estimado'],
    calculo: 'Benefício dos experimentos com custo estimado ÷ custo estimado deles.',
    ondeAparece: ['Monitoramento'], melhor: 'maior',
  },

  // ── Qualidade do dado ───────────────────────────────────────────────────────
  {
    id: 'semBeneficio', grupo: 'qualidade', nome: 'Experimentos sem benefício', curto: 'Sem benefício',
    oQueE: 'Experimentos ativos sem o benefício potencial preenchido: sem ele, não dá para priorizar.',
    composicao: ['Campo Benefício Quantitativo (R$)', 'Experimentos em exploração, em andamento e validados'],
    calculo: 'Experimentos sem benefício ÷ experimentos considerados, em %.',
    ondeAparece: ['Semanal', 'Auditor'], melhor: 'menor',
  },
  {
    id: 'semSponsor', grupo: 'qualidade', nome: 'Experimentos sem diretor', curto: 'Sem diretor (sponsor)',
    oQueE: 'Experimentos ativos sem o diretor responsável preenchido.',
    composicao: ['Campo Sponsor', 'Experimentos em exploração, em andamento e validados'],
    calculo: 'Experimentos sem sponsor ÷ experimentos considerados, em %.',
    ondeAparece: ['Semanal', 'Auditor'], melhor: 'menor',
  },
  {
    id: 'semComplexidade', grupo: 'qualidade', nome: 'Experimentos sem complexidade', curto: 'Sem complexidade',
    oQueE: 'Experimentos sem o porte definido: ficam fora do cycle time e da capacidade por complexidade.',
    composicao: ['Campo Complexidade', 'Experimentos não cancelados'],
    calculo: 'Experimentos sem complexidade ÷ experimentos não cancelados, em %.',
    ondeAparece: ['Estratégia'], melhor: 'menor',
  },
]

export const metricasDo = (g: GrupoId) => METRICAS.filter(m => m.grupo === g)

/** A conta de cada métrica como uma equação curta (a ficha mostra em destaque). */
export const FORMULAS: Record<string, string> = {
  total: 'Σ experimentos no board de Experimentação',
  exploracao: 'Σ experimentos em Backlog',
  andamento: 'Σ experimentos em Em refinamento + Em andamento + Em validação',
  validadas: 'Σ concluídos com iniciativa em Aguardando piloto, Piloto ou Escala',
  refutadas: 'Σ concluídos − hipóteses validadas',
  cancelados: 'Σ experimentos com status Cancelado',
  leadExploracao: 'mediana( entrada em Experimentação − criação da iniciativa )',
  leadExperimentacao: 'mediana( dias em Em andamento + Em validação )',
  cycleExperimentacao: 'mediana( lead time da Experimentação − dias bloqueados )',
  cyclePorComplexidade: 'mediana( cycle time ) por Baixa · Média · Alta',
  tempoBloqueado: 'Σ dias bloqueados ÷ Σ dias de execução',
  aguardandoPiloto: 'mediana( saída − entrada em Aguardando piloto )',
  piloto: 'mediana( saída − entrada em Em piloto )',
  leadJornada: 'Exploração + Experimentação + Transição + Piloto + Escala',
  oportunidades: 'em estruturação + direcionadas',
  emEstruturacao: 'Σ iniciativas em análise sem experimento',
  direcionadas: 'Σ experimentos em Backlog',
  taxaValidacao: 'validadas ÷ ( validadas + refutadas )',
  conversaoPiloto: '( em piloto + em escala ) ÷ experimentos no portfólio',
  conversaoEscala: 'em escala ÷ experimentos no portfólio',
  taxaCancelamento: 'cancelados ÷ experimentos no portfólio',
  motivoCancelamento: 'moda( campo Saída dos cancelados )',
  vazao: 'concluídos no ano ÷ meses decorridos',
  concluidos: 'Σ experimentos que chegaram a Concluído no ano',
  concluidosPorComplexidade: 'Σ concluídos por Baixa · Média · Alta',
  beneficio: 'Σ benefício ( exploração + andamento + validadas )',
  beneficioValidadas: 'Σ benefício das hipóteses validadas',
  custo: 'Σ custo estimado dos não cancelados',
  roi: 'Σ benefício ÷ Σ custo ( experimentos com custo )',
  semBeneficio: 'sem benefício ÷ experimentos considerados',
  semSponsor: 'sem sponsor ÷ experimentos considerados',
  semComplexidade: 'sem complexidade ÷ experimentos não cancelados',
}

/** Os números da faixa de destaque, no topo do mapa. */
export const DESTAQUES = ['total', 'vazao', 'cycleExperimentacao', 'taxaValidacao', 'beneficio']
