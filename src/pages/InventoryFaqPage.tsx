import { Breadcrumbs } from '@/components/navigation/Breadcrumbs';
import { CtaSection } from '@/components/sections/CtaSection';
import { FaqSection } from '@/components/sections/FaqSection';
import { inventoryFaqContent } from '@/content/inventoryFaq';
import { getRouteById } from '@/routes';
import { SeoHead } from '@/seo/SeoHead';
import { buildUiBreadcrumbs, toPageSeo } from '@/seo/pageSeo';

const route = getRouteById('inventory-faq');
if (!route) throw new Error('Inventory FAQ route missing from publishedRoutes');
const seo = toPageSeo(route, inventoryFaqContent);
const breadcrumbs = buildUiBreadcrumbs(route);

export function InventoryFaqPage() {
  return (
    <>
      <SeoHead seo={seo} />
      <Breadcrumbs items={breadcrumbs} />
      <FaqSection
        items={inventoryFaqContent.faq}
        title={inventoryFaqContent.h1}
        subtitle={inventoryFaqContent.summary}
      />
      <CtaSection contactHref="/#contacto" />
    </>
  );
}
