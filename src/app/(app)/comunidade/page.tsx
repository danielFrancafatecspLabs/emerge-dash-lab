'use client'

import { Fragment, Suspense, useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { BookOpen, FlaskConical, HelpCircle, Inbox, PenSquare, Radar, Search, X, Check, Plus } from 'lucide-react'
import { FEED_FILTER_LABEL, filterFeed, matchesSearch, type FeedFilter, type PostKind } from '@/lib/community/model'
import { COMMUNITY_TOPICS, isKnownTopic } from '@/lib/community/topics'
import { useCommunity } from '@/components/comunidade/CommunityProvider'
import { PageColumns } from '@/components/comunidade/Page'
import { DiscoveryRail } from '@/components/comunidade/DiscoveryRail'
import { PostItem, PostSkeleton } from '@/components/comunidade/PostItem'
import { StoriesRail } from '@/components/comunidade/Stories'
import { Panorama, PanoramaDoMundo } from '@/components/comunidade/panorama/Panorama'
import { Avatar, Button, EmptyState, ErrorState, cx, focusRing, inputClass } from '@/components/ui'
import { topicIcon } from '@/components/comunidade/visuals'
import { primeiroNome } from '@/components/comunidade/format'

const FILTROS = Object.keys(FEED_FILTER_LABEL) as FeedFilter[]
const PAGE = 15
/** O panorama (mundo, pesquisa, experimentos, OSINT) entra depois das primeiras discussões da comunidade. */
const PANORAMA_DEPOIS_DE = 4

const ATALHOS: { kind: PostKind; label: string; icon: typeof HelpCircle; cor: string }[] = [
  { kind: 'pergunta', label: 'Pergunta', icon: HelpCircle, cor: 'bg-amber-50 text-amber-700' },
  { kind: 'pesquisa', label: 'Pesquisa', icon: BookOpen, cor: 'bg-sky-50 text-sky-700' },
  { kind: 'experimento', label: 'Experimento', icon: FlaskConical, cor: 'bg-beon-tint text-beon-red' },
  { kind: 'sinal', label: 'Sinal', icon: Radar, cor: 'bg-teal-50 text-teal-700' },
]

/** Saudação pela hora do dia (calculada no navegador, para não divergir do servidor). */
function useSaudacao() {
  const [s, setS] = useState({ saudacao: 'Olá', hoje: '' })
  useEffect(() => {
    const agora = new Date()
    const h = agora.getHours()
    const hoje = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    setS({ saudacao: h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite', hoje: hoje.charAt(0).toUpperCase() + hoje.slice(1) })
  }, [])
  return s
}

const CARTAO = 'rounded-[24px] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04),0_0_0_1px_rgba(28,25,23,0.07)]'

const VAZIO: Record<FeedFilter, [string, string]> = {
  'para-voce': ['Nada por aqui ainda', 'Seja a primeira pessoa a compartilhar algo com a comunidade.'],
  recentes: ['Nenhuma publicação ainda', 'Que tal começar com uma pergunta ou uma descoberta recente?'],
  'em-alta': ['Nada em alta nos últimos 14 dias', 'Publicações com comentários e marcações de “Útil” aparecem aqui.'],
  'sem-resposta': ['Todas as perguntas foram respondidas', 'Boa! Quando surgir uma pergunta sem resposta, ela aparece aqui.'],
  pesquisas: ['Nenhuma pesquisa compartilhada', 'Compartilhe um artigo, benchmark ou relatório que ajudou você.'],
  experimentos: ['Nenhum experimento compartilhado', 'Conte o que você testou e o que aprendeu — inclusive o que não deu certo.'],
  seguindo: ['Você ainda não segue ninguém', 'Siga pessoas e tópicos para montar um feed só com o que importa para você.'],
}

function Feed() {
  const { me, posts, reloadPosts, openComposer, patchProfile } = useCommunity()
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const [filtro, setFiltro] = useState<FeedFilter>('recentes')
  const [busca, setBusca] = useState('')
  const [buscaAberta, setBuscaAberta] = useState(false)
  const [limite, setLimite] = useState(PAGE)
  const { saudacao, hoje } = useSaudacao()

  const topico = params.get('topico')
  const topicoValido = topico && isKnownTopic(topico) ? topico : null

  const resultado = useMemo(() => {
    if (!me || !posts.data) return null
    const base = topicoValido ? posts.data.filter(p => p.tags.includes(topicoValido)) : posts.data
    const r = filterFeed(base, filtro, {
      username: me.username,
      interesses: me.profile.interesses,
      topicosSeguidos: me.profile.topicosSeguidos,
      pessoasSeguidas: me.profile.pessoasSeguidas,
    })
    // Sempre na ordem de publicação (as mais novas em cima), sem dar prioridade a nenhum tipo de autor.
    return { ...r, posts: r.posts.filter(p => matchesSearch(p, busca)) }
  }, [me, posts.data, filtro, busca, topicoValido])

  // Panorama só na home "pura": feed Mais recentes, sem tópico nem busca.
  const comPanorama = filtro === 'recentes' && !topicoValido && !busca

  const escolher = (f: FeedFilter) => { setFiltro(f); setLimite(PAGE) }
  const limparTopico = () => router.push(pathname)
  const topicInfo = COMMUNITY_TOPICS.find(t => t.id === topicoValido)
  const seguindoTopico = !!topicoValido && !!me?.profile.topicosSeguidos.includes(topicoValido)
  const TopicIcon = topicoValido ? topicIcon(topicoValido) : null

  return (
    <PageColumns aside={<DiscoveryRail />}>
      <h1 className="sr-only">Comunidade beOn Labs</h1>
      <StoriesRail />

      {/* Saudação e criar publicação */}
      <div className="px-4 pt-5 sm:px-6 md:pt-7">
        {me && (
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[13px] font-medium text-beon-muted">{saudacao},</p>
              <p className="text-[26px] font-extrabold leading-tight tracking-tight text-beon-ink sm:text-[28px]">{primeiroNome(me.nome)}<span className="text-beon-red">.</span></p>
            </div>
            {hoje && <p className="inline-flex items-center gap-2 rounded-full bg-stone-100/80 px-3 py-1.5 text-[12.5px] font-medium text-beon-body"><span className="h-1.5 w-1.5 rounded-full bg-beon-red" aria-hidden />{hoje}</p>}
          </div>
        )}
        <div className={cx(CARTAO, 'p-4 sm:p-5')}>
          <div className="flex items-center gap-3">
            {me && <Avatar nome={me.nome} src={me.avatar} size={44} />}
            <button type="button" onClick={() => openComposer()}
              className={cx('h-12 min-w-0 flex-1 truncate rounded-full bg-stone-100/80 px-5 text-left text-[15px] text-beon-muted transition-colors hover:bg-stone-100', focusRing)}>
              <span className="sm:hidden">Compartilhe com a comunidade…</span>
              <span className="hidden sm:inline">Compartilhe uma descoberta, pergunta ou aprendizado…</span>
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-beon-line/70 pt-4">
            {ATALHOS.map(({ kind, label, icon: Icon, cor }) => (
              <button key={kind} type="button" onClick={() => openComposer({ kind, tags: topicoValido ? [topicoValido] : [] })}
                className={cx('group inline-flex h-9 items-center gap-2 rounded-full pl-1 pr-3.5 text-[13px] font-semibold text-beon-body transition-colors hover:bg-stone-100 hover:text-beon-ink', focusRing)}>
                <span className={cx('flex h-7 w-7 items-center justify-center rounded-full transition-transform group-hover:scale-105', cor)}><Icon className="h-[15px] w-[15px]" aria-hidden /></span>
                {label}
              </button>
            ))}
            <button type="button" onClick={() => openComposer({ tags: topicoValido ? [topicoValido] : [] })}
              className={cx('ml-auto hidden h-9 items-center gap-2 rounded-full bg-beon-ink px-4 text-[13px] font-semibold text-white transition-colors hover:bg-beon-red sm:inline-flex', focusRing)}>
              <PenSquare className="h-4 w-4" aria-hidden />Publicar
            </button>
          </div>
        </div>
      </div>

      {topicInfo && TopicIcon && (
        <div className="mx-4 mt-4 flex items-center gap-3 rounded-[24px] bg-beon-tint/60 px-4 py-4 ring-1 ring-inset ring-beon-red/10 sm:mx-6 sm:px-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-beon-red shadow-sm"><TopicIcon className="h-5 w-5" aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-beon-ink">{topicInfo.label}</p>
            <p className="truncate text-sm text-beon-muted">{topicInfo.descricao}</p>
          </div>
          <Button size="sm" variant={seguindoTopico ? 'secondary' : 'primary'} icon={seguindoTopico ? Check : Plus}
            onClick={() => patchProfile({ toggleTopico: topicInfo.id }, p => ({
              ...p, topicosSeguidos: seguindoTopico ? p.topicosSeguidos.filter(t => t !== topicInfo.id) : [...p.topicosSeguidos, topicInfo.id],
            }))}>
            {seguindoTopico ? 'Acompanhando' : 'Acompanhar'}
          </Button>
          <button type="button" onClick={limparTopico} aria-label="Remover filtro de tópico"
            className={cx('rounded-full p-2 text-beon-muted hover:bg-white hover:text-beon-ink', focusRing)}>
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      {/* Filtros */}
      <div className="sticky top-14 z-10 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6 md:top-0">
        <div className="flex items-center gap-2">
          <div role="tablist" aria-label="Filtrar o feed" className="flex flex-1 gap-1 overflow-x-auto rounded-full bg-stone-100/80 p-1 [scrollbar-width:none]">
            {FILTROS.map(f => (
              <button key={f} type="button" role="tab" aria-selected={filtro === f} onClick={() => escolher(f)}
                className={cx(
                  'h-8 shrink-0 rounded-full px-3.5 text-[13px] transition-all',
                  filtro === f ? 'bg-white font-semibold text-beon-ink shadow-[0_1px_3px_rgba(28,25,23,0.12)]' : 'font-medium text-beon-muted hover:text-beon-ink',
                  focusRing,
                )}>
                {FEED_FILTER_LABEL[f]}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => { setBuscaAberta(o => !o); if (buscaAberta) setBusca('') }}
            aria-label={buscaAberta ? 'Fechar busca' : 'Buscar no feed'} aria-expanded={buscaAberta}
            className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-beon-muted transition-colors', buscaAberta ? 'bg-beon-ink text-white' : 'bg-stone-100/80 hover:bg-stone-200/70 hover:text-beon-ink', focusRing)}>
            {buscaAberta ? <X className="h-4 w-4" aria-hidden /> : <Search className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        {buscaAberta && (
          <div className="pt-2.5">
            <label htmlFor="feed-busca" className="sr-only">Buscar publicações</label>
            <input id="feed-busca" autoFocus type="search" value={busca} onChange={e => setBusca(e.target.value)}
              placeholder="Buscar por texto, pessoa ou tópico" className={cx(inputClass, 'h-10 rounded-full py-2')} />
          </div>
        )}
      </div>

      <div role="tabpanel" aria-busy={posts.loading && !posts.data} className="space-y-4 px-4 pb-10 pt-1 sm:px-6">
        {/* O mundo vem primeiro: as notícias do dia abrem a home, antes das publicações. */}
        {comPanorama && <PanoramaDoMundo />}
        {posts.error && !posts.data ? (
          <ErrorState message={posts.error} onRetry={reloadPosts} />
        ) : !resultado ? (
          <>{[0, 1, 2].map(i => <PostSkeleton key={i} />)}</>
        ) : resultado.posts.length === 0 ? (
          busca ? (
            <EmptyState icon={Search} title="Nada encontrado">Nenhuma publicação corresponde a “{busca}”.</EmptyState>
          ) : (
            <><EmptyState icon={Inbox} title={VAZIO[filtro][0]}
              action={filtro === 'seguindo'
                ? <Button variant="secondary" onClick={() => router.push('/comunidade/pessoas')}>Descobrir pessoas</Button>
                : <Button variant="primary" onClick={() => openComposer({ kind: filtro === 'pesquisas' ? 'pesquisa' : filtro === 'experimentos' ? 'experimento' : filtro === 'sem-resposta' ? 'pergunta' : 'discussao' })}>Criar publicação</Button>}>
              {VAZIO[filtro][1]}
            </EmptyState>
            {comPanorama && <Panorama />}</>
          )
        ) : (
          <>
            {resultado.fallback && filtro === 'para-voce' && (
              <p className="rounded-2xl bg-stone-50 px-4 py-3 text-sm text-beon-muted ring-1 ring-inset ring-beon-line/70">
                Ainda não há publicações dos seus interesses — mostrando as mais recentes.
              </p>
            )}
            {resultado.posts.slice(0, limite).map((p, i) => (
              <Fragment key={p.id}>
                <PostItem post={p} onTopic={t => router.push(`${pathname}?topico=${t}`)} />
                {comPanorama && i === Math.min(PANORAMA_DEPOIS_DE, resultado.posts.length) - 1 && <Panorama />}
              </Fragment>
            ))}
            {resultado.posts.length > limite && (
              <div className="flex justify-center pt-2">
                <Button onClick={() => setLimite(l => l + PAGE)}>Carregar mais</Button>
              </div>
            )}
          </>
        )}
      </div>
    </PageColumns>
  )
}

export default function ComunidadePage() {
  return (
    <Suspense fallback={null}>
      <Feed />
    </Suspense>
  )
}
