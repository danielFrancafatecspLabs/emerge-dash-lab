import { NextResponse } from 'next/server'
import { carregarSemanal } from '@/lib/semanal-source'
import { lerFiltrosSemanal } from '@/lib/semanal-filtros'
import { gerarPptxSemanal } from '@/lib/semanal-pptx'
import { lerFasePptx } from '@/lib/semanal-deck'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Deck da Semanal em PPTX editável, com o mesmo design da aba e os dados atuais do Jira. Com ?fase=exploracao,
 * experimentacao, piloto ou escala, só os slides daquela fase (o ícone ao lado do DETALHES de cada cartão).
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  const filtros = lerFiltrosSemanal(params)
  const fase = lerFasePptx(params.get('fase'))
  let data
  try { data = await carregarSemanal(filtros) } catch (err) {
    console.error('[semanal pptx] Jira indisponível:', err)
    return NextResponse.json({ error: 'jira-indisponivel', detalhe: String(err) }, { status: 503 })
  }
  const pptx = await gerarPptxSemanal(data, fase)
  const dia = data.geradoEm.slice(0, 10)
  return new NextResponse(new Uint8Array(pptx), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'Content-Disposition': `attachment; filename="report-beon-labs-${fase ? `${fase}-` : ''}${dia}.pptx"`,
      'Cache-Control': 'no-store',
    },
  })
}
