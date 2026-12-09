'use client'

// Sino de notificações flutuante, no canto inferior direito (fora do menu). Sem novidade é um botão escuro e discreto;
// com notificação nova fica vermelho, com um halo pulsando, o contador num selo âmbar e o sino "tocando" (balança, sem
// som) de tempos em tempos — e com mais força quando uma notificação chega com a pessoa na tela. Ao clicar, o painel
// "explode" para cima a partir do botão, com as notificações entrando em sequência. Movimento reduzido desliga as animações.

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, BellRing, MessageCircle, MessageSquareReply, MessagesSquare, Newspaper, Settings2, X } from 'lucide-react'
import type { CommunityNotification } from '@/lib/community/model'
import { AUTOMACAO_RADAR } from '@/lib/community/automacao'
import { api, errorMessage } from './api'
import { useCommunity } from './CommunityProvider'
import { tempoRelativo } from './format'
import { Avatar, EmptyState, ErrorState, Skeleton, cx, focusRing } from '@/components/ui'

interface NotificationsResponse {
  itens: CommunityNotification[]
  naoLidas: number
  mensagensNaoLidas: number
}

const TIPO = {
  noticia: { icone: Newspaper, cor: '#2563EB', frase: 'trouxe uma notícia para discutir:' },
  resposta: { icone: MessageSquareReply, cor: '#16A34A', frase: 'respondeu seu comentário em' },
  comentario: { icone: MessagesSquare, cor: '#C0282D', frase: 'comentou em' },
} as const

function ItemNotificacao({ n, ordem, onAbrir }: { n: CommunityNotification; ordem: number; onAbrir: () => void }) {
  const { member } = useCommunity()
  const t = TIPO[n.tipo as keyof typeof TIPO] ?? TIPO.comentario
  const Icone = t.icone
  return (
    <Link href={`/comunidade/post/${n.postId}`} onClick={onAbrir} style={{ animationDelay: `${60 + ordem * 45}ms` }}
      className={cx('sino-item group relative flex gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-beon-soft', !n.lida && 'bg-[#FFF6F5]', focusRing)}>
      {!n.lida && <span className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-beon-red" aria-hidden />}
      <span className="relative flex-shrink-0">
        <Avatar nome={n.atorNome} src={n.tipo === 'noticia' ? AUTOMACAO_RADAR.avatar : member(n.ator)?.avatar} size={38} />
        <span className="absolute -bottom-1 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full text-white ring-2 ring-white" style={{ background: t.cor }}>
          <Icone className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden />
        </span>
      </span>
      <span className="min-w-0 flex-1 text-[13px] leading-snug text-beon-body">
        <strong className="font-semibold text-beon-ink">{n.tipo === 'noticia' ? 'beOn Radar' : n.atorNome}</strong>{' '}
        {t.frase}{' '}
        <span className="font-medium text-beon-ink">“{n.postTitulo}”</span>
        <span className="mt-1 flex items-center gap-1.5 text-[11px] text-beon-muted">
          {tempoRelativo(n.createdAt)}
          {!n.lida && <span className="rounded-full bg-beon-red px-1.5 py-px text-[9.5px] font-bold uppercase tracking-wide text-white">nova</span>}
        </span>
      </span>
    </Link>
  )
}

/** Botão flutuante + painel que sobe. Aberto/fechado controlado pelo shell. */
export function NotificationsFab({ open, onOpenChange, onPrefs, elevado }: {
  open: boolean
  onOpenChange: (aberto: boolean) => void
  onPrefs: () => void
  /** No celular, quando o botão de publicar ocupa o canto, o sino sobe para ficar acima dele. */
  elevado?: boolean
}) {
  const { counts, patchProfile, refreshCounts } = useCommunity()
  const [data, setData] = useState<NotificationsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [chegou, setChegou] = useState(false)
  const painel = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const anterior = useRef(counts.notificacoes)
  const naoLidas = counts.notificacoes

  // Chegou notificação nova com a pessoa na tela: o sino toca com mais força uma vez.
  useEffect(() => {
    if (naoLidas > anterior.current) {
      setChegou(true)
      const t = setTimeout(() => setChegou(false), 1600)
      anterior.current = naoLidas
      return () => clearTimeout(t)
    }
    anterior.current = naoLidas
  }, [naoLidas])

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
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { onOpenChange(false); botao.current?.focus() } }
    const onClick = (e: MouseEvent) => {
      const alvo = e.target as Node
      if (!painel.current?.contains(alvo) && !botao.current?.contains(alvo)) onOpenChange(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick) }
  }, [open, onOpenChange])

  const novas = data?.itens.filter(n => !n.lida) ?? []
  const anteriores = data?.itens.filter(n => n.lida) ?? []
  const fechar = () => onOpenChange(false)
  const posicao = elevado ? 'bottom-[calc(9.25rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(5rem+env(safe-area-inset-bottom))]'

  return (
    <>
      {/* Painel que "explode" para cima a partir do botão */}
      <div
        ref={painel}
        role="dialog"
        aria-label="Notificações"
        aria-hidden={!open}
        className={cx(
          'fixed right-4 z-40 flex w-[min(25rem,calc(100vw-2rem))] origin-bottom-right flex-col overflow-hidden rounded-[28px] border border-black/[0.06] bg-white shadow-[0_32px_70px_-28px_rgba(10,12,18,0.55),0_2px_8px_rgba(10,12,18,0.06)] md:bottom-[6.25rem] md:right-6',
          elevado ? 'bottom-[calc(13.5rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(9.25rem+env(safe-area-inset-bottom))]',
          'transition-[transform,opacity] duration-[420ms] [transition-timing-function:cubic-bezier(0.34,1.45,0.64,1)] motion-reduce:transition-none',
          open ? 'pointer-events-auto translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-4 scale-[0.6] opacity-0',
        )}
      >
        {/* Cabeçalho com um brilho vermelho discreto */}
        <div className="relative overflow-hidden px-5 pb-3.5 pt-4">
          <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-beon-red/[0.08] blur-2xl" aria-hidden />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[16px] font-semibold tracking-tight text-beon-ink">
                Notificações
                {novas.length > 0 && <span className="rounded-full bg-beon-red px-2 py-0.5 text-[10.5px] font-bold text-white">{novas.length} nova{novas.length === 1 ? '' : 's'}</span>}
              </p>
              <p className="mt-0.5 text-[11.5px] text-beon-muted">Respostas às suas publicações e as notícias do beOn Radar.</p>
            </div>
            <div className="flex items-center gap-0.5">
              <button type="button" onClick={() => { fechar(); onPrefs() }} aria-label="Preferências de notificação"
                className={cx('inline-flex h-8 w-8 items-center justify-center rounded-full text-beon-muted hover:bg-beon-soft hover:text-beon-ink', focusRing)}>
                <Settings2 className="h-4 w-4" aria-hidden />
              </button>
              <button type="button" onClick={fechar} aria-label="Fechar notificações"
                className={cx('inline-flex h-8 w-8 items-center justify-center rounded-full text-beon-muted hover:bg-beon-soft hover:text-beon-ink', focusRing)}>
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        <div className="max-h-[min(58dvh,28rem)] overflow-y-auto overscroll-contain border-t border-black/[0.05] px-2 py-2">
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
            <div className="space-y-0.5">
              {data.mensagensNaoLidas > 0 && (
                <Link href="/comunidade/mensagens" onClick={fechar} style={{ animationDelay: '40ms' }}
                  className={cx('sino-item mb-1.5 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#FFF1EF] to-white px-3 py-2.5 text-[13px] text-beon-ink ring-1 ring-inset ring-beon-red/10', focusRing)}>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-beon-red/10 text-beon-red"><MessageCircle className="h-4 w-4" aria-hidden /></span>
                  <span>Você tem <strong>{data.mensagensNaoLidas}</strong> {data.mensagensNaoLidas === 1 ? 'mensagem não lida' : 'mensagens não lidas'}</span>
                </Link>
              )}
              {data.itens.length === 0 ? (
                <EmptyState icon={Bell} title="Tudo em dia">
                  Quando alguém comentar suas publicações ou responder você, ou quando o beOn Radar trouxer as notícias do dia, o aviso aparece aqui.
                </EmptyState>
              ) : (
                <>
                  {novas.length > 0 && <p className="px-3 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-beon-red">Novas</p>}
                  {novas.map((n, i) => <ItemNotificacao key={n.id} n={n} ordem={i} onAbrir={fechar} />)}
                  {anteriores.length > 0 && <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-beon-muted">Anteriores</p>}
                  {anteriores.map((n, i) => <ItemNotificacao key={n.id} n={n} ordem={novas.length + i} onAbrir={fechar} />)}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Botão flutuante */}
      <button
        ref={botao}
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        aria-label={naoLidas ? `Notificações (${naoLidas} não lidas)` : 'Notificações'}
        className={cx(
          'group fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full text-white transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5 active:scale-95 md:bottom-6 md:right-6',
          posicao,
          open ? 'bg-beon-ink shadow-[0_14px_30px_-12px_rgba(10,12,18,0.7)]'
            : naoLidas ? 'bg-gradient-to-br from-[#E2382B] to-[#A80F05] shadow-[0_16px_34px_-10px_rgba(211,24,9,0.75)]'
            : 'bg-gradient-to-br from-[#2A2B31] to-[#121317] shadow-[0_16px_34px_-14px_rgba(10,12,18,0.75)]',
          focusRing,
        )}
      >
        {/* Halo pulsando enquanto houver novidade */}
        {!!naoLidas && !open && <span className="sino-halo absolute inset-0 rounded-full bg-beon-red/40" aria-hidden />}
        {/* Brilho interno, para o botão não parecer chapado */}
        <span className="pointer-events-none absolute inset-[2px] rounded-full bg-gradient-to-b from-white/20 to-transparent opacity-70" aria-hidden />
        <span className={cx('relative', !open && naoLidas ? (chegou ? 'sino-chegou' : 'sino-tocando') : '')}>
          {open ? <X className="h-5 w-5" aria-hidden />
            : naoLidas ? <BellRing className="h-[22px] w-[22px]" strokeWidth={2} aria-hidden />
            : <Bell className="h-[22px] w-[22px]" strokeWidth={1.9} aria-hidden />}
        </span>
        {!!naoLidas && !open && (
          <span className={cx('absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-[#FBBF24] px-1.5 text-[11px] font-extrabold tabular-nums text-[#3B1D02] shadow-[0_4px_10px_-2px_rgba(251,191,36,0.7)] ring-[2.5px] ring-white', chegou && 'sino-selo')}>
            {naoLidas > 9 ? '9+' : naoLidas}
          </span>
        )}
        <span className="sr-only">{naoLidas ? `${naoLidas} não lidas` : ''}</span>
      </button>
    </>
  )
}
