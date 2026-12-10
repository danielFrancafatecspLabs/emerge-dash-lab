import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { SAMPLE_SEMANAL_DATA } from './semanal'
import { FASES_PPTX, lerFasePptx, montarPaginas, paginasDaFase, type FasePptx } from './semanal-deck'
import { gerarPptxSemanal } from './semanal-pptx'

const data = SAMPLE_SEMANAL_DATA
const slidesNoZip = (zip: JSZip) => Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).length

describe('PowerPoint de uma fase do painel', () => {
  it('cada fase leva o divisor e as listas das próprias seções, na ordem do deck', () => {
    const todas = montarPaginas(data)
    for (const fase of Object.keys(FASES_PPTX) as FasePptx[]) {
      const secoes = FASES_PPTX[fase].secoes
      const pgs = paginasDaFase(todas, fase)
      expect(pgs.length).toBeGreaterThan(0)
      expect(pgs.every(p => (p.tipo === 'lista' ? secoes.includes(p.secao) : p.tipo === 'divisor'))).toBe(true)
      for (const s of secoes) expect(pgs.some(p => p.key === `div-${s}`)).toBe(true)
      expect(pgs.map(p => p.key)).toEqual(todas.filter(p => pgs.includes(p)).map(p => p.key))
    }
    // Piloto junta Aguardando piloto e Em piloto, como o cartão do painel.
    expect(paginasDaFase(todas, 'piloto').filter(p => p.tipo === 'lista').map(p => p.tipo === 'lista' && p.secao))
      .toEqual(expect.arrayContaining(['aguardando', 'piloto']))
  })

  it('o PPTX da fase tem só esses slides; sem fase, o deck inteiro', async () => {
    const todas = montarPaginas(data)
    const completo = await JSZip.loadAsync(await gerarPptxSemanal(data))
    expect(slidesNoZip(completo)).toBe(todas.length)
    const escala = await JSZip.loadAsync(await gerarPptxSemanal(data, 'escala'))
    expect(slidesNoZip(escala)).toBe(paginasDaFase(todas, 'escala').length)
  })

  it('lê a fase da URL; o que não reconhece é o deck inteiro', () => {
    expect(lerFasePptx('piloto')).toBe('piloto')
    for (const v of [null, '', 'resumo', 'toString']) expect(lerFasePptx(v)).toBeNull()
  })
})
