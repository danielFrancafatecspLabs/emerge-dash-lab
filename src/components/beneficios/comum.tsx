// Peças comuns do controle financeiro de benefícios: tipo da linha, cores dos status, formatação e gravação.

import { CheckCircle2, Clock, HelpCircle, XCircle } from 'lucide-react'
import type { StatusValidacao, ValidacaoBeneficio } from '@/lib/beneficios'
import type { SituacaoExecucao } from '@/lib/beneficios-resumo'

export interface BeneficioEpicRow {
  key: string
  nome: string
  status: string
  situacao: SituacaoExecucao
  dominio: string | null
  segmento: string | null
  sponsor: string | null
  labResponsavel: string
  prioridade: string | null
  beneficioPotencial: number | null
  beneficioQualitativo: string | null
  custoEstimado: number | null
  custoRealizado: string | null
  criadoEm: string | null
  concluidoEm: string | null
  validacao: ValidacaoBeneficio | null
}

export const STATUS_CONFIG: Record<StatusValidacao, { label: string; bg: string; text: string; border: string; barra: string; icon: typeof CheckCircle2; dica: string }> = {
  nao_validado: { label: 'Não validado', bg: '#F3F4F6', text: '#4B5563', border: '#E5E7EB', barra: '#9CA3AF', icon: HelpCircle, dica: 'Ainda não passou pelo Financeiro' },
  em_validacao: { label: 'Em validação', bg: '#FEF3C7', text: '#92400E', border: '#FDE68A', barra: '#F59E0B', icon: Clock, dica: 'O Financeiro está conferindo o valor' },
  validado: { label: 'Validado', bg: '#DCFCE7', text: '#166534', border: '#BBF7D0', barra: '#16A34A', icon: CheckCircle2, dica: 'Valor confirmado pelo Financeiro' },
  rejeitado: { label: 'Rejeitado', bg: '#FEE2E2', text: '#991B1B', border: '#FECACA', barra: '#DC2626', icon: XCircle, dica: 'O Financeiro não reconheceu o benefício' },
}

export const SITUACAO_CONFIG: Record<SituacaoExecucao, { label: string; bg: string; text: string }> = {
  andamento: { label: 'Em andamento', bg: '#DBEAFE', text: '#1E40AF' },
  nao_iniciado: { label: 'Não iniciado', bg: '#F3F4F6', text: '#4B5563' },
  concluido: { label: 'Concluído', bg: '#DCFCE7', text: '#166534' },
  cancelado: { label: 'Cancelado', bg: '#F3F4F6', text: '#6B7280' },
}

export const reaisCheio = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export function PilulaStatus({ status, pequena }: { status: StatusValidacao; pequena?: boolean }) {
  const c = STATUS_CONFIG[status]
  const Icone = c.icon
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border font-semibold ${pequena ? 'px-1.5 py-px text-[9.5px]' : 'px-2 py-0.5 text-[10.5px]'}`}
      style={{ background: c.bg, color: c.text, borderColor: c.border }}>
      <Icone size={pequena ? 9 : 10} aria-hidden /> {c.label}
    </span>
  )
}

export function PilulaSituacao({ situacao }: { situacao: SituacaoExecucao }) {
  const c = SITUACAO_CONFIG[situacao]
  return <span className="whitespace-nowrap rounded-full px-1.5 py-px text-[9.5px] font-semibold" style={{ background: c.bg, color: c.text }}>{c.label}</span>
}

/** Grava a mudança de status de validação (só Financeiro e admin; a API confere o perfil). */
export async function gravarStatus(epicKey: string, statusValidacao: StatusValidacao): Promise<ValidacaoBeneficio> {
  const res = await fetch('/jira/api/beneficios', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ epicKey, statusValidacao }),
  })
  const corpo = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(corpo?.error ?? 'Não foi possível salvar.')
  return corpo as ValidacaoBeneficio
}
