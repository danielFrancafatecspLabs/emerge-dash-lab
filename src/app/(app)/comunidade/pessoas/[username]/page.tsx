'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowLeft, MessageCircle, PenLine, UserX, Inbox } from 'lucide-react'
import { POST_KIND_LABEL, type PostKind } from '@/lib/community/model'
import { topicLabel } from '@/lib/community/topics'
import { useCommunity } from '@/components/comunidade/CommunityProvider'
import { FollowButton } from '@/components/comunidade/DiscoveryRail'
import { tempoRelativo } from '@/components/comunidade/format'
import { PostItem } from '@/components/comunidade/PostItem'
import { Avatar, EmptyState, ErrorState, Skeleton, cx, focusRing } from '@/components/ui'
import { topicIcon } from '@/components/comunidade/visuals'

type Aba = 'todas' | PostKind

export default function PerfilPage({ params }: { params: { username: string } }) {
  const username = decodeURIComponent(params.username)
  const { me, member, members, posts, reloadMembers } = useCommunity()
  const [aba, setAba] = useState<Aba>('todas')
  const m = member(username)
  const souEu = me?.username === username

  const publicacoes = useMemo(() => (posts.data ?? []).filter(p => p.authorUsername === username), [posts.data, username])
  const contagem = useMemo(() => {
    const c: Partial<Record<PostKind, number>> = {}
    for (const p of publicacoes) c[p.kind] = (c[p.kind] ?? 0) + 1
    return c
  }, [publicacoes])
  const abas: Aba[] = ['todas', ...(Object.keys(contagem) as PostKind[])]
  const visiveis = aba === 'todas' ? publicacoes : publicacoes.filter(p => p.kind === aba)

  if (members.error && !members.data) return <ErrorState message={members.error} onRetry={reloadMembers} />
  if (members.loading && !members.data) {
    return <div className="max-w-[760px] space-y-4 px-6 lg:px-8 py-10" aria-busy><Skeleton className="h-24 w-24 rounded-full" /><Skeleton className="h-6 w-60" /><Skeleton className="h-4 w-96 max-w-full" /></div>
  }
  if (!m) {
    return <EmptyState icon={UserX} title="Perfil não encontrado" action={<Link href="/comunidade/pessoas" className="text-sm font-medium text-beon-red hover:underline">Ver todas as pessoas</Link>}>A pessoa pode ter saído da comunidade.</EmptyState>
  }

  const interesses = souEu ? (me?.profile.interesses ?? []) : m.interesses

  return (
    <div className="max-w-[760px]">
      <div className="px-2 pt-3 sm:px-4">
        <Link href="/comunidade/pessoas" className={cx('inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-beon-body hover:bg-beon-soft', focusRing)}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> Pessoas
        </Link>
      </div>

      <header className="border-b border-beon-line px-4 pb-8 pt-4 sm:px-6">
        <div className="flex flex-wrap items-start gap-5">
          <Avatar nome={m.nome} src={m.avatar} size={88} ativo={m.ativoAgora} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{m.nome}</h1>
            <p className="mt-1 text-[15px] text-beon-body">{[m.cargo, m.especialidade].filter(Boolean).join(' · ') || (souEu ? 'Conte à comunidade o que você faz' : 'Membro da comunidade')}</p>
            <p className="mt-0.5 text-sm text-beon-muted">
              {m.laboratorio || 'Laboratório não informado'}
              {m.ativoAgora ? ' · ativo agora' : m.ultimoAcesso ? ` · visto ${tempoRelativo(m.ultimoAcesso)}` : ''}
            </p>
          </div>
          <div className="flex gap-2">
            {souEu ? (
              <Link href="/comunidade/perfil" className={cx('inline-flex h-10 items-center gap-2 rounded-full border border-beon-line bg-white px-4 text-sm font-medium text-beon-ink hover:bg-beon-soft', focusRing)}>
                <PenLine className="h-4 w-4" aria-hidden /> Editar perfil
              </Link>
            ) : (
              <>
                <Link href={`/comunidade/mensagens?com=${encodeURIComponent(m.username)}`}
                  className={cx('inline-flex h-10 items-center gap-2 rounded-full bg-beon-red px-4 text-sm font-medium text-white hover:bg-beon-redhi', focusRing)}>
                  <MessageCircle className="h-4 w-4" aria-hidden /> Mensagem
                </Link>
                <FollowButton username={m.username} nome={m.nome} />
              </>
            )}
          </div>
        </div>

        {(
          <>
            {m.bio && <p className="mt-5 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-beon-body">{m.bio}</p>}
            {interesses.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2" aria-label="Interesses">
                {interesses.map(t => {
                  const Icon = topicIcon(t)
                  return (
                    <li key={t}>
                      <Link href={`/comunidade?topico=${t}`} className={cx('inline-flex h-8 items-center gap-1.5 rounded-full bg-beon-soft px-3 text-[13px] font-medium text-beon-body hover:text-beon-ink', focusRing)}>
                        <Icon className="h-3.5 w-3.5" aria-hidden /> {topicLabel(t)}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
            {souEu && !m.bio && interesses.length === 0 && (
              <p className="mt-5 rounded-xl bg-beon-soft px-4 py-3 text-sm text-beon-body">
                Perfis com especialidade e interesses recebem e geram melhores conexões. <Link href="/comunidade/perfil" className="font-medium text-beon-red hover:underline">Completar agora</Link>
              </p>
            )}
          </>
        )}
      </header>

      <section aria-label="Contribuições">
        <div className="flex gap-5 overflow-x-auto border-b border-beon-line px-4 [scrollbar-width:none] sm:px-6" role="tablist">
          {abas.map(a => (
            <button key={a} type="button" role="tab" aria-selected={aba === a} onClick={() => setAba(a)}
              className={cx('shrink-0 border-b-2 py-3 text-sm', aba === a ? 'border-beon-red font-semibold text-beon-ink' : 'border-transparent text-beon-muted hover:text-beon-ink')}>
              {a === 'todas' ? `Contribuições (${publicacoes.length})` : `${POST_KIND_LABEL[a]} (${contagem[a]})`}
            </button>
          ))}
        </div>
        {visiveis.length === 0 ? (
          <EmptyState icon={Inbox} title={souEu ? 'Você ainda não publicou' : 'Nenhuma contribuição ainda'}>
            {souEu ? 'Compartilhe uma pergunta, uma pesquisa ou o aprendizado de um experimento.' : 'Quando esta pessoa publicar, as contribuições aparecem aqui.'}
          </EmptyState>
        ) : <div className="space-y-4 px-4 py-4 sm:px-6">{visiveis.map(p => <PostItem key={p.id} post={p} />)}</div>}
      </section>
    </div>
  )
}
