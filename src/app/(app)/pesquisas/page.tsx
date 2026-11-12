import { PortalPage } from '@/components/shell/PortalPage'
import { ResearchExplorer } from '@/components/research/ResearchExplorer'

export default function PesquisasPage() {
  return (
    <PortalPage
      title="Acervo de pesquisas"
      description="Navegação pelo conhecimento produzido no beOn Labs"
      fit
    >
      <ResearchExplorer />
    </PortalPage>
  )
}
