import { inventoryFaqItems } from '@/content/inventoryFaq';
import type { ServicePageContent } from '@/content/types';

const tomaInventarioFaq = {
  question: '¿Es lo mismo toma de inventario que inventario físico?',
  answer:
    'Sí. «Toma de inventario» es el nombre habitual del conteo físico de existencias. Lo que cambia entre proveedores es el método: cómo se planifica, cómo se cuenta por ubicación, cómo se validan las diferencias y qué se entrega al cierre.',
} as const;

export const inventariosFisicosContent: ServicePageContent = {
  kind: 'service',
  eyebrow: 'Servicio',
  h1: 'Servicio de inventario y toma de inventario físico para empresas',
  summary:
    'Dinamic Systems ofrece servicio de inventarios y toma de inventario físico para empresas: conteo físico de inventarios en depósitos, retail y logística, con planificación, supervisión en campo y entrega de informe para conciliar stock.',
  sections: [
    {
      id: 'toma-de-inventario',
      heading: 'Toma de inventario física tercerizada',
      body: [
        'La toma de inventario es el relevamiento físico de la mercadería para compararla con el stock del sistema. La hacemos con equipo propio y supervisión en campo: definimos el alcance, contamos por ubicación, validamos las diferencias con reconteos y entregamos el cierre listo para ajustar el stock o para auditoría.',
        'Como empresa de inventarios, ejecutamos servicio de inventario físico e inventario de depósitos con tercerización de inventarios cuando conviene delegar el conteo sin sumar carga al equipo interno. El servicio de conteo de stock se adapta a inventario físico para empresas con distintos layouts y volúmenes.',
      ],
    },
  ],
  benefits: [
    {
      title: 'Planificación',
      description:
        'Definimos alcance, ubicaciones, reglas de movimiento y dotación antes de ingresar al sitio.',
    },
    {
      title: 'Conteo por ubicación',
      description: 'Relevamiento sector a sector con captura asociada a cada posición o pasillo.',
    },
    {
      title: 'Reconteos',
      description: 'Validación acotada de diferencias antes de cerrar el inventario físico.',
    },
    {
      title: 'Supervisión',
      description: 'Coordinación en campo del avance, la calidad del registro y el orden del relevamiento.',
    },
    {
      title: 'Captura digital',
      description: 'Registro digital trazable para conciliar y auditar el resultado del conteo.',
    },
    {
      title: 'Informe',
      description: 'Cierre con resultados consolidables y evidencia para ajustar stock o auditoría.',
    },
  ],
  steps: [
    {
      title: 'Diagnóstico',
      description: 'Relevamos operación, layout y requisitos del servicio de inventarios.',
    },
    {
      title: 'Plan',
      description: 'Cronograma, recursos y criterios de ejecución acordados con la empresa.',
    },
    {
      title: 'Campo',
      description: 'Toma de inventario físico con conteo, supervisión y reconteos cuando corresponde.',
    },
    {
      title: 'Conciliación',
      description: 'Análisis de diferencias y validación antes del informe final.',
    },
    {
      title: 'Entrega',
      description: 'Informe y cierre listos para decisiones de stock y control interno.',
    },
  ],
  faq: [tomaInventarioFaq, ...inventoryFaqItems],
  relatedLinks: [
    {
      label: 'Inventarios para depósitos y centros de distribución',
      to: '/industrias/depositos-centros-distribucion/',
      description: 'Cómo se adapta el inventario físico a racks, pallets y posiciones.',
    },
    {
      label: 'Inventarios con drones',
      to: '/servicios/inventarios-con-drones/',
      description: 'Modalidad complementaria para posiciones en altura.',
    },
    {
      label: 'Inventarios cíclicos',
      to: '/servicios/inventarios-ciclicos/',
      description: 'Conteos periódicos por criticidad o rotación.',
    },
    {
      label: 'Auditoría de inventarios',
      to: '/servicios/auditoria-de-inventarios/',
      description: 'Control independiente y evidencia documentada.',
    },
  ],
  cta: {
    title: 'Solicitá una evaluación',
    description: 'Completá el formulario con datos de tu operación y te respondemos con una evaluación.',
    primaryLabel: 'Solicitá una evaluación',
    primaryTo: '#contacto',
  },
};