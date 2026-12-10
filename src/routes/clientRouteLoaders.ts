import type { ComponentType } from 'react';
import type { RouteId } from '@/routes';

type Loader = () => Promise<{ default: ComponentType }>;

const interior = (): Promise<typeof import('@/pages/interiorPages')> => import('@/pages/interiorPages');

export const clientRouteLoaders: Record<RouteId, Loader> = {
  home: () => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })),
  'inventory-faq': () => import('@/pages/InventoryFaqPage').then((m) => ({ default: m.InventoryFaqPage })),
  'hub-servicios': () => interior().then((m) => ({ default: m.ServiciosHubPage })),
  'hub-industrias': () => interior().then((m) => ({ default: m.IndustriasHubPage })),
  'hub-recursos': () => interior().then((m) => ({ default: m.RecursosHubPage })),
  'service-inventarios-fisicos': () => interior().then((m) => ({ default: m.InventariosFisicosPage })),
  'service-inventarios-drones': () => interior().then((m) => ({ default: m.InventariosConDronesPage })),
  'service-inventarios-ciclicos': () => interior().then((m) => ({ default: m.InventariosCiclicosPage })),
  'service-auditoria-inventarios': () => interior().then((m) => ({ default: m.AuditoriaInventariosPage })),
  'industry-depositos': () => interior().then((m) => ({ default: m.DepositosCdPage })),
  'industry-retail': () => interior().then((m) => ({ default: m.RetailCadenasPage })),
  'industry-operadores-logisticos': () => interior().then((m) => ({ default: m.OperadoresLogisticosPage })),
  'resource-inventario-fisico': () => interior().then((m) => ({ default: m.ComoRealizarInventarioFisicoPage })),
  'resource-preparar-deposito': () => interior().then((m) => ({ default: m.ComoPrepararDepositoPage })),
  'resource-general-vs-ciclico': () => interior().then((m) => ({ default: m.InventarioGeneralVsCiclicoPage })),
  'resource-como-funcionan-drones': () => interior().then((m) => ({ default: m.ComoFuncionaInventarioDronesPage })),
  'resource-por-que-no-coincide': () => interior().then((m) => ({ default: m.interiorPage('resource-por-que-no-coincide') })),
  'resource-cuanto-tarda': () => interior().then((m) => ({ default: m.interiorPage('resource-cuanto-tarda') })),
  'resource-interno-vs-tercerizado': () =>
    interior().then((m) => ({ default: m.interiorPage('resource-interno-vs-tercerizado') })),
  'resource-elegir-empresa': () => interior().then((m) => ({ default: m.interiorPage('resource-elegir-empresa') })),
  'resource-cuanto-cuesta': () => interior().then((m) => ({ default: m.interiorPage('resource-cuanto-cuesta') })),
  'resource-cotizar': () => interior().then((m) => ({ default: m.interiorPage('resource-cotizar') })),
  'resource-sin-detener': () => interior().then((m) => ({ default: m.interiorPage('resource-sin-detener') })),
  'resource-reducir-diferencias': () =>
    interior().then((m) => ({ default: m.interiorPage('resource-reducir-diferencias') })),
  'resource-manual-vs-tecnologico': () =>
    interior().then((m) => ({ default: m.interiorPage('resource-manual-vs-tecnologico') })),
  'resource-checklist': () => interior().then((m) => ({ default: m.interiorPage('resource-checklist') })),
  'resource-calcular-personal': () => interior().then((m) => ({ default: m.interiorPage('resource-calcular-personal') })),
  'hub-buenas-practicas': () => interior().then((m) => ({ default: m.interiorPage('hub-buenas-practicas') })),
  'practice-reconteos': () => interior().then((m) => ({ default: m.interiorPage('practice-reconteos') })),
  'practice-posiciones': () => interior().then((m) => ({ default: m.interiorPage('practice-posiciones') })),
  'practice-comunicacion': () => interior().then((m) => ({ default: m.interiorPage('practice-comunicacion') })),
  'practice-resultados-auditables': () =>
    interior().then((m) => ({ default: m.interiorPage('practice-resultados-auditables') })),
  'practice-planificacion': () => interior().then((m) => ({ default: m.interiorPage('practice-planificacion') })),
  'practice-equipos': () => interior().then((m) => ({ default: m.interiorPage('practice-equipos') })),
  'practice-duplicados': () => interior().then((m) => ({ default: m.interiorPage('practice-duplicados') })),
  'practice-adaptado': () => interior().then((m) => ({ default: m.interiorPage('practice-adaptado') })),
  'practice-stock-movimiento': () => interior().then((m) => ({ default: m.interiorPage('practice-stock-movimiento') })),
  'practice-trazabilidad-conteo': () =>
    interior().then((m) => ({ default: m.interiorPage('practice-trazabilidad-conteo') })),
  'hub-innovacion': () => interior().then((m) => ({ default: m.interiorPage('hub-innovacion') })),
  'innovation-tecnologia-aplicada': () =>
    interior().then((m) => ({ default: m.interiorPage('innovation-tecnologia-aplicada') })),
  'innovation-ia': () => interior().then((m) => ({ default: m.interiorPage('innovation-ia') })),
  'innovation-drones': () => interior().then((m) => ({ default: m.interiorPage('innovation-drones') })),
  'innovation-vision': () => interior().then((m) => ({ default: m.interiorPage('innovation-vision') })),
  'innovation-ocr': () => interior().then((m) => ({ default: m.interiorPage('innovation-ocr') })),
  'innovation-etiquetas': () => interior().then((m) => ({ default: m.interiorPage('innovation-etiquetas') })),
  'innovation-mobile-offline': () => interior().then((m) => ({ default: m.interiorPage('innovation-mobile-offline') })),
  'innovation-tiempo-real': () => interior().then((m) => ({ default: m.interiorPage('innovation-tiempo-real') })),
  'research-metodologia': () => interior().then((m) => ({ default: m.interiorPage('research-metodologia') })),
};