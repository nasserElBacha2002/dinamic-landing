import type { IndustryPageContent } from '@/content/types';

export const retailCadenasSucursalesContent: IndustryPageContent = {
  kind: 'industry',
  eyebrow: 'Industria',
  h1: 'Inventarios para supermercados, retail y cadenas de sucursales',
  summary:
    'Dinamic Systems organiza inventarios físicos en salón de ventas y depósitos internos, con coordinación por local y consolidación de resultados para cadenas de sucursales.',
  sections: [
    {
      id: 'contexto',
      heading: 'Retail con múltiples puntos de venta',
      body: [
        'En retail el inventario suele abarcar piso de venta y depósito interno. Cuando hay varias sucursales, la coordinación de fechas, equipos y criterios de conteo es parte del servicio.',
        'Trabajamos con la operación del cliente para definir alcance por local, horarios de menor impacto y reglas de movimiento durante el conteo.',
      ],
    },
    {
      id: 'supermercados',
      heading: 'Inventarios en supermercados',
      body: [
        'En un supermercado el inventario se cuenta por góndola, depósito y cámaras, en general con el local cerrado o en ventanas nocturnas. Planificamos el operativo por sector, definimos el corte de ventas y recepciones, contamos por ubicación con captura digital y validamos las diferencias con reconteos antes de entregar el cierre por sucursal y el consolidado de la cadena.',
      ],
    },
    {
      id: 'operativo',
      heading: 'Conteos, reconteos y horarios',
      body: [
        'El operativo combina conteo ciego o controlado según acuerdo, supervisión y reconteos en ítems o zonas con diferencias. El objetivo es un cierre consistente por sucursal.',
        'La trazabilidad por local permite consolidar resultados y analizar desvíos sin mezclar evidencias entre puntos de venta.',
      ],
    },
    {
      id: 'entrega',
      heading: 'Consolidación de resultados',
      body: [
        'Entregamos información orientada a auditoría y control de stock. La lectura de resultados ayuda a priorizar ajustes y mejorar el proceso para próximos inventarios.',
        'El servicio principal para este tipo de operación es el inventario físico profesional; otras tecnologías se evalúan solo si el entorno lo justifica.',
      ],
    },
  ],
  benefits: [
    {
      title: 'Salón y depósito',
      description: 'Alcance definido para piso de venta y reserva interna.',
    },
    {
      title: 'Coordinación multi-local',
      description: 'Planificación por sucursal con criterios homogéneos de conteo.',
    },
    {
      title: 'Resultados por punto de venta',
      description: 'Trazabilidad que permite consolidar sin perder el detalle local.',
    },
  ],
  faq: [
    {
      question: '¿Qué zonas cubre un inventario en una sucursal?',
      answer:
        'Salón de ventas y depósito interno, con reglas de movimiento durante el conteo. El alcance por local se acuerda antes del operativo.',
    },
    {
      question: '¿Cómo se consolida el resultado cuando hay varias sucursales?',
      answer:
        'Cada local cierra con su propia trazabilidad. Después se consolidan resultados sin mezclar evidencias entre puntos de venta.',
    },
    {
      question: '¿Hacen inventarios en supermercados con el local cerrado?',
      answer:
        'Sí. Coordinamos la ventana horaria con la cadena, normalmente después del cierre o antes de la apertura, y dimensionamos el equipo para terminar dentro de ese margen.',
    },
  ],
  relatedLinks: [
    {
      label: 'Inventarios físicos',
      to: '/servicios/inventarios-fisicos/',
      description: 'Metodología de conteo y conciliación para retail.',
    },
    {
      label: 'Cómo realizar un inventario físico',
      to: '/recursos/como-realizar-un-inventario-fisico/',
      description: 'Pasos de preparación, ejecución y cierre.',
    },
  ],
  cta: {
    title: '¿Necesitás inventariar una o varias sucursales?',
    description: 'Revisamos alcance, calendario y coordinación operativa con tu equipo.',
    primaryLabel: 'Solicitar evaluación de inventario',
    primaryTo: '/#contacto',
    secondaryLabel: 'Ver inventarios físicos',
    secondaryTo: '/servicios/inventarios-fisicos/',
  },
};
