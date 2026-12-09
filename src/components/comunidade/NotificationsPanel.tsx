'use client'

// Painel de notificações que sobe do canto inferior direito. Substitui o sino da navbar: o botão redondo
// flutuante fica sempre visível e, ao clicar, a lista sobe como uma folha (bottom sheet no celular).

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, MessageCircle, Settings2, X } from 'lucide-react'
import type { CommunityNotification } from '@/lib/community/model'
import { AUTOMACAO_RADAR } from '@/lib/community/automacao'
import { api, errorMessage } from './api'
import { useCommunity } from './CommunityProvider'
import { tempoRelativo } from './format'
import { Avatar, CountBadge, EmptyState, ErrorState, Skeleton, cx, focusRing } from '@/components/ui'

interface NotificationsResponse {
  itens: CommunityNotification[]
  naoLidas: number
  mensagensNaoLidas: number
}

/** Botão redondo flutuante + painel que sobe com as notificações. */
export function NotificationsFab({ onPrefs }: { onPrefs: () => void }) {
  const { counts, patchProfile, refreshCounts, member } = useCommunity()
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<NotificationsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const painel = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await api<NotificationsResponse>('/community/notifications')
      setData(res)
      // Abrir a lista marca tudo como visto; os itens continuam destacados nesta abertura.
      if (res.naoLidas > 0) await patchProfile({ marcarNotificacoesVistas: true })
      refreshCounts()
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [patchProfile, refreshCounts])

  useEffect(() => {
    if (open) { setData(null); load() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Esc fecha e o clique fora também; o foco volta para o botão.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); botao.current?.focus() } }
    const onClick = (e: MouseEvent) => {
      const alvo = e.target as Node
      if (!painel.current?.contains(alvo) && !botao.current?.contains(alvo)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick) }
  }, [open])

  const naoLidas = counts.notificacoes

  return (
    <>
      {/* Painel que sobe */}
      <div
        ref={painel}
        role="dialog"
        aria-label="Notificações"
        aria-hidden={!open}
        className={cx(
          'fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 flex w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[26px] border border-beon-line bg-white shadow-[0_28px_60px_-24px_rgba(10,12,18,0.45)] transition-all duration-300 ease-out md:bottom-24 md:right-6',
          open ? 'pointer-events-auto translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-6 scale-95 opacity-0',
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-beon-line px-5 py-4">
          <div>
            <p className="text-[15px] font-semibold tracking-tight text-beon-ink">Notificações</p>
            <p className="mt-0.5 text-xs text-beon-muted">Respostas às suas publicações e as notícias do beOn Radar.</p>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => { setOpen(false); onPrefs() }} aria-label="Preferências de notificação"
              className={cx('inline-flex h-8 w-8 items-center justify-center rounded-full text-beon-muted hover:bg-beon-soft hover:text-beon-ink', focusRing)}>
              <Settings2 className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fechar notificações"
              className={cx('inline-flex h-8 w-8 items-center justify-center rounded-full text-beon-muted hover:bg-beon-soft hover:text-beon-ink', focusRing)}>
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="max-h-[min(60dvh,26rem)] overflow-y-auto overscroll-contain px-2 py-2">
          {error ? <ErrorState message={error} onRetry={load} /> : !data ? (
            <div className="space-y-4 px-3 py-3" aria-busy>
              {[0, 1, 2].map(i => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="h-9 w-9 rounded-full" />
                  <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3 w-1/3" /></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1">
              {data.mensagensNaoLidas > 0 && (
                <Link href="/comunidade/mensagens" onClick={() => setOpen(false)}
                  className={cx('mb-1 flex items-center gap-3 rounded-xl bg-beon-tint px-3 py-2.5 text-sm text-beon-ink', focusRing)}>
                  <MessageCircle className="h-4 w-4 text-beon-red" aria-hidden />
                  Você tem {data.mensagensNaoLidas} {data.mensagensNaoLidas === 1 ? 'mensagem não lida' : 'mensagens não lidas'}
                </Link>
              )}
              {data.itens.length === 0 ? (
                <EmptyState icon={Bell} title="Tudo em dia">
                  Quando alguém comentar suas publicações ou responder você, ou quando o beOn Radar trouxer as notícias do dia, o aviso aparece aqui.
                </EmptyState>
              ) : data.itens.map(n => (
                <Link
                  key={n.id}
                  href={`/comunidade/post/${n.postId}`}
                  onClick={() => setOpen(false)}
                  className={cx('flex gap-3 rounded-xl px-3 py-2.5 hover:bg-beon-soft', !n.lida && 'bg-beon-soft/60', focusRing)}
                >
                  <Avatar nome={n.atorNome} src={n.tipo === 'noticia' ? AUTOMACAO_RADAR.avatar : member(n.ator)?.avatar} size={34} />
                  <span className="min-w-0 flex-1 text-sm leading-snug text-beon-body">
                    <strong className="font-semibold text-beon-ink">{n.tipo === 'noticia' ? 'beOn Radar' : n.atorNome}</strong>{' '}
                    {n.tipo === 'noticia' ? 'trouxe uma notícia para discutir:' : n.tipo === 'resposta' ? 'respondeu seu comentário em' : 'comentou em'}{' '}
                    <span className="font-medium text-beon-ink">“{n.postTitulo}”</span>
                    <span className="mt-0.5 block text-xs text-beon-muted">{tempoRelativo(n.createdAt)}</span>
                  </span>
                  {!n.lida && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-beon-red" aria-label="Nova" />}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Botão redondo flutuante */}
      <button
        ref={botao}
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label={naoLidas ? `Notificações (${naoLidas} não lidas)` : 'Notificações'}
        className={cx(
          'fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-beon-ink text-white shadow-[0_16px_34px_-12px_rgba(10,12,18,0.7)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-beon-ink/90 md:bottom-6 md:right-6',
          open && 'bg-beon-red hover:bg-beon-redhi',
          focusRing,
        )}
      >
        {open ? <X className="h-5 w-5" aria-hidden /> : <Bell className="h-5 w-5" aria-hidden />}
        {!!naoLidas && !open && <CountBadge n={naoLidas} className="absolute -right-0.5 -top-0.5 ring-2 ring-white" />}
        <span className="sr-only">{naoLidas ? `${naoLidas} não lidas` : ''}</span>
      </button>
    </>
  )
}
