// O @tailwindcss/vite gerencia o Tailwind diretamente — não use o plugin PostCSS.
const config = {
  plugins: {
    autoprefixer: {},
  },
}

export default config