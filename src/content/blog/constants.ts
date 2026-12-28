/** Public blog index SEO copy (single source for prerender + client). */
export const BLOG_INDEX_SEO = {
  metaTitle: 'Blog de inventarios y control de stock | Dinamic Systems',
  metaDescription:
    'Artículos de Dinamic Systems sobre inventarios físicos, control de stock, preparación de depósitos, reconteos y tecnología aplicada al conteo. Sin relleno: solo contenido editorial aprobado.',
  h1: 'Blog',
  summary:
    'Notas y análisis sobre inventarios físicos, trazabilidad de conteos y buenas prácticas operativas para depósitos y empresas.',
} as const;

export const BLOG_INDEX_LOC = '/blog/';
export const BLOG_INDEX_PATH = '/blog';

export const BLOG_EMPTY_STATE = {
  title: 'Próximamente, nuevas publicaciones',
  body:
    'Estamos preparando artículos sobre inventarios físicos y control de stock. Mientras tanto, podés solicitar una evaluación de inventario para tu operación.',
  ctaLabel: 'Solicitar evaluación de inventario',
  ctaTo: '/#contacto',
} as const;