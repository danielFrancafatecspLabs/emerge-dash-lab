'use client'

import { useEffect, useState } from 'react'
import type { NotificationPrefs } from '@/lib/community/model'
import { BotaoAlertas } from '@/components/newsletter/Alertas'
import { useCommunity } from './CommunityProvider'
import { Button, Dialog } from '@/components/ui'

const PREF_LABEL: Record<keyof NotificationPrefs, [string, string]> = {
  comentarios: ['Comentários nas minhas publicações', 'Avise quando alguém comentar o que publiquei.'],
  respostas: ['Respostas aos meus comentários', 'Avise quando alguém responder diretamente a mim.'],
  mensagens: ['Mensagens diretas', 'Mostre o contador de mensagens não lidas.'],
  noticias: ['Notícias do beOn Radar', 'As notícias mais relevantes do dia nesta lista e uma por entrada como push (ou cartão no app).'],
}

export function NotificationPrefsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, patchProfile, refreshCounts, toast } = useCommunity()
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (open && me) setPrefs(me.profile.notificacoes) }, [open, me])

  async function save() {
    if (!prefs) return
    setSaving(true)
    const ok = await patchProfile({ notificacoes: prefs })
    setSaving(false)
    if (ok) { refreshCounts(); toast('Preferências salvas.'); onClose() }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Preferências de notificação" description="Escolha o que merece sua atenção. Nada é enviado por e-mail.">
      {prefs && (
        <div className="space-y-1">
          {(Object.keys(PREF_LABEL) as (keyof NotificationPrefs)[]).map(key => (
            <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-3 hover:bg-beon-soft">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#D31809]" checked={prefs[key]}
                onChange={e => setPrefs({ ...prefs, [key]: e.target.checked })} />
              <span>
                <span className="block text-sm font-medium text-beon-ink">{PREF_LABEL[key][0]}</span>
                <span className="block text-xs text-beon-muted">{PREF_LABEL[key][1]}</span>
              </span>
            </label>
          ))}
          <div className="mt-2 rounded-2xl border border-beon-line p-4">
            <p className="text-sm font-medium text-beon-ink">Push do beOn Radar neste navegador</p>
            <p className="mb-3 mt-0.5 text-xs leading-relaxed text-beon-muted">
              Uma notícia por vez, quando você entra (no máximo uma a cada 6 horas), com foto, fonte e a provocação da discussão.
            </p>
            <BotaoAlertas compacto />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button variant="primary" loading={saving} onClick={save}>Salvar</Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
