import { PortalPage } from '@/components/shell/PortalPage'
import FunilInovacao from '@/components/indicadores/FunilInovacao'
import { JiraIndisponivel } from '@/components/jira/JiraIndisponivel'
import { fetchDashboardRaw } from '@/lib/jira'
import { buildDashboardData } from '@/lib/mappers'
import { metasJaClassificadas } from '@/lib/portfolio-classifier'
import { loadNormalizedPosts } from '@/lib/community/server'
import { montarVisaoCdo, type VisaoCdo } from '@/lib/indicadores/areas'

export const dynamic = 'force-dynamic'
export const revalidate = 300

const DIA = 86_400_000

/** Sinais propostos na Comunidade (Future Thinking): a entrada contínua do Strategic Foresight. */
function contarSinais(agora: Date) {
  try {
    const sinais = loadNormalizedPosts().filter(p => p.kind === 'sinal')
    return { total: sinais.length, ultimos90: sinais.filter(p => agora.getTime() - Date.parse(p.createdAt) <= 90 * DIA).length }
  } catch {
    return null
  }
}

export default async function IndicadoresPage() {
  const agora = new Date()
  let visao: VisaoCdo | null = null
  let erro: string | null = null
  try {
    const raw = await fetchDashboardRaw()
    // Direcionador: a meta já classificada de cada experimento (a mesma da Estratégia), sem chamar a IA aqui.
    const data = buildDashboardData(raw.iniciativas, raw.epics, metasJaClassificadas(), {}, raw.board2734Config, raw.epicChangelogs, raw.iniciativaChangelogs)
    visao = montarVisaoCdo(data, raw.board2734Config, agora)
  } catch (e) {
    erro = String(e)
  }
  return (
    <PortalPage title="Indicadores" description="Visão do CDO: o portfólio de inovação em uma tela" refreshable>
      {visao ? (
        <FunilInovacao visao={visao} sinais={contarSinais(agora)} jiraUrl={process.env.JIRA_BASE_URL ?? null}
          lidoEm={agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} />
      ) : (
        <div className="flex justify-center px-4 py-10"><JiraIndisponivel detalhe={erro} /></div>
      )}
    </PortalPage>
  )
}
