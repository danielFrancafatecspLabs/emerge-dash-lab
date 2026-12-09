'use client'

// Atalhos pessoais do menu, guardados neste navegador: as telas fixadas (estrela) e as visitadas por último (busca rápida).
// O menu e a busca leem a mesma lista; um evento avisa os dois quando ela muda.

import { useCallback, useEffect, useState } from 'react'

const CHAVE_FIXOS = 'beon:menu-fixados'
const CHAVE_RECENTES = 'beon:menu-recentes'
const EVENTO = 'beon:atalhos'
const MAX_FIXOS = 6
const MAX_RECENTES = 8

function ler(chave: string): string[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(chave) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch { return [] }
}

function gravar(chave: string, valor: string[]) {
  try { window.localStorage.setItem(chave, JSON.stringify(valor)) } catch { /* sem armazenamento */ }
  window.dispatchEvent(new Event(EVENTO))
}

export function useAtalhos() {
  const [fixos, setFixos] = useState<string[]>([])
  const [recentes, setRecentes] = useState<string[]>([])
  useEffect(() => {
    const sync = () => { setFixos(ler(CHAVE_FIXOS)); setRecentes(ler(CHAVE_RECENTES)) }
    sync()
    window.addEventListener(EVENTO, sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener(EVENTO, sync); window.removeEventListener('storage', sync) }
  }, [])
  const alternarFixo = useCallback((href: string) => {
    const atual = ler(CHAVE_FIXOS)
    gravar(CHAVE_FIXOS, atual.includes(href) ? atual.filter(h => h !== href) : [...atual, href].slice(-MAX_FIXOS))
  }, [])
  return { fixos, recentes, alternarFixo }
}

/** Guarda a tela visitada no topo dos recentes. */
export function registrarVisita(href: string) {
  const atual = ler(CHAVE_RECENTES)
  if (atual[0] === href) return
  gravar(CHAVE_RECENTES, [href, ...atual.filter(h => h !== href)].slice(0, MAX_RECENTES))
}
