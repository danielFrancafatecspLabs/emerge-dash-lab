// Exporta um trecho da página como imagem (PNG ou JPG). Uma regra só para todas as telas com "Baixar imagem".
//
// - O html2canvas 1.4 mede a linha de base da fonte com uma imagem de amostra (um GIF 1×1) no documento da página;
//   o reset do Tailwind (img em display:block) estraga essa medida e todo texto sai deslocado para baixo, cortado
//   nas caixas com overflow. Durante a captura, só essa imagem de amostra volta a ser inline.
// - Elementos com o atributo `data-html2canvas-ignore` (ex.: o próprio botão) ficam fora da imagem.
// - O arquivo sai por Blob + URL temporária: um link `data:` grande falha em silêncio em alguns navegadores.

const AMOSTRA_DE_FONTE = 'img[src^="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP"]'

export async function exportarImagem(
  alvo: HTMLElement,
  nomeArquivo: string,
  formato: 'png' | 'jpg' = 'png',
  /** Ajuste do texto deslocado. Os slides do Weekly já foram montados contornando o html2canvas e ficam sem ele. */
  { ajustarTexto = true }: { ajustarTexto?: boolean } = {},
): Promise<void> {
  const html2canvas = (await import('html2canvas')).default
  const ajuste = document.createElement('style')
  ajuste.textContent = `${AMOSTRA_DE_FONTE} { display: inline !important; }`
  if (ajustarTexto) document.head.appendChild(ajuste)
  let canvas: HTMLCanvasElement
  try {
    canvas = await html2canvas(alvo, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      // Captura o elemento inteiro, mesmo com a página rolada.
      scrollX: 0,
      scrollY: -window.scrollY,
      windowWidth: document.documentElement.scrollWidth,
    })
  } finally {
    ajuste.remove()
  }

  const mime = formato === 'png' ? 'image/png' : 'image/jpeg'
  const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, mime, 0.95))
  if (!blob) throw new Error('Não foi possível gerar a imagem (canvas vazio ou grande demais).')

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${nomeArquivo}.${formato}`
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
