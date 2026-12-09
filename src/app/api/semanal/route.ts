import { NextResponse } from 'next/server'
import { carregarSemanal } from '@/lib/semanal-source'
import { lerFiltrosSemanal } from '@/lib/semanal-filtros'
import { talvezRodarAgenteAnalitico } from '@/lib/analytics/agente'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(req: Request) {
  const filtros = lerFiltrosSemanal(new URL(req.url).searchParams)
  try {
    const semanal = await carregarSemanal(filtros)
    talvezRodarAgenteAnalitico()
    return NextResponse.json(semanal)
  } catch (err) {
    console.error('[semanal] Jira indisponível:', err)
    return NextResponse.json({ error: 'jira-indisponivel', detalhe: String(err) }, { status: 503 })
  }
}
