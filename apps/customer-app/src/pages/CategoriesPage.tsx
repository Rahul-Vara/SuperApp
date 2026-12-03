import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Search, ShieldCheck } from 'lucide-react';
import { INITIAL_SERVICE_REGISTRY } from '@superapp/config';
import type { CategoryDomainKind } from '@superapp/types';
import { Badge, Card, CategoryIcon, Input, NoticeBanner } from '@superapp/ui';
import { DemoCategoryNotice } from '@/components/DemoCategoryNotice';
import { useCategoryCatalog, useServiceRegistryQuery } from '@/hooks/useSuperAppQueries';

const DOMAIN_FILTERS: Array<{ key: 'ALL' | CategoryDomainKind; label: string }> = [
  { key: 'ALL', label: 'All Domains' },
  { key: 'COMMERCE', label: 'Shopping & Grocery' },
  { key: 'BOOKING', label: 'Mobility, Services & Events' },
  { key: 'HEALTHCARE', label: 'Healthcare & Pharmacy' },
  { key: 'OTT', label: 'OTT & Streaming' },
  { key: 'FINANCE', label: 'Banking & Finance' },
  { key: 'INSURANCE', label: 'Insurance' },
  { key: 'JOBS', label: 'Jobs & Networking' },
  { key: 'UTILITY', label: 'Bills & Wallet' },
  { key: 'TRAVEL', label: 'Travel' },
  { key: 'CIVIC', label: 'Govt & Civic' },
  { key: 'PROFESSIONAL', label: 'Legal, Tax & B2B' },
];

export function CategoriesPage() {
  const [domainFilter, setDomainFilter] = useState<'ALL' | CategoryDomainKind>('ALL');
  const [filterText, setFilterText] = useState('');

  const { categories: tree, isDemoFallback } = useCategoryCatalog();
  const { data: regRes } = useServiceRegistryQuery();

  const registry = regRes?.data ?? INITIAL_SERVICE_REGISTRY;

  const q = filterText.trim().toLowerCase();
  const filteredRoots = tree.filter((root) => {
    if (domainFilter !== 'ALL' && root.domainKind !== domainFilter) return false;
    if (!q) return true;
    const matchesRoot =
      root.name.toLowerCase().includes(q) || root.description.toLowerCase().includes(q);
    const matchesChild = root.children?.some(
      (sub) => sub.name.toLowerCase().includes(q) || sub.slug.toLowerCase().includes(q),
    );
    return matchesRoot || Boolean(matchesChild);
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-stone-900 dark:text-stone-50">
            Service Category Hierarchy ({tree.length} Top-Level Ecosystems)
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Database-driven parent categories &amp; configurable subdomains routed into independent
            backend modules.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
          <Input
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter categories or subdomains..."
            className="pl-9"
          />
        </div>
      </div>

      {isDemoFallback && <DemoCategoryNotice />}

      <NoticeBanner
        title="Hierarchical & Regulated Taxonomy"
        description="Categories and subcategories load dynamically from /api/v1/categories?tree=true. Banking/Finance (RBI/SEBI), Insurance (IRDAI), Healthcare (CDSCO/NMC), and Govt portals display statutory disclosures."
      />

      <div className="flex flex-wrap gap-1.5">
        {DOMAIN_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setDomainFilter(f.key)}
            className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
              domainFilter === f.key
                ? 'border-orange-500 bg-orange-50 text-orange-700 dark:border-orange-500/50 dark:bg-orange-500/15 dark:text-orange-300'
                : 'border-[#EAE2D6] bg-[#FFFDF9] text-stone-700 hover:border-orange-300 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredRoots.map((cat) => (
          <Card
            key={cat.id}
            className="flex h-full flex-col justify-between p-5 transition-all hover:border-orange-300 hover:shadow-elevated dark:hover:border-orange-500/40"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                  <CategoryIcon name={cat.iconName} className="h-5 w-5" />
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  {cat.regulatoryBody && cat.regulatoryBody !== 'NONE' && (
                    <Badge variant="warning">
                      <ShieldCheck className="mr-1 h-3 w-3" />
                      {cat.regulatoryBody.replace('_', '/')}
                    </Badge>
                  )}
                  <Badge variant={cat.isActive ? 'success' : 'secondary'}>
                    {cat.isActive ? 'Active' : 'Paused'}
                  </Badge>
                </div>
              </div>

              <Link to={`/categories/${cat.slug}`} className="group block">
                <h2 className="mt-4 font-display text-base font-bold text-stone-900 group-hover:text-orange-600 dark:text-stone-50 dark:group-hover:text-orange-400">
                  {cat.name}
                </h2>
              </Link>
              <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                {cat.description}
              </p>

              {cat.children && cat.children.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    Subcategories ({cat.children.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cat.children.map((sub) => (
                      <Link
                        key={sub.id}
                        to={`/categories/${sub.slug}`}
                        className="rounded-lg border border-[#EAE2D6] bg-[#FAF7F2] px-2 py-1 text-[11px] font-semibold text-stone-700 hover:border-orange-400 hover:text-orange-600 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-200 dark:hover:text-orange-300"
                      >
                        {sub.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#EAE2D6] pt-3 text-xs font-semibold text-orange-600 dark:border-[#2B252E] dark:text-orange-400">
              <span className="font-mono text-[11px] text-stone-400">#{cat.displayOrder}</span>
              <Link to={`/categories/${cat.slug}`} className="inline-flex items-center gap-1 hover:underline">
                Open Module <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-orange-600 dark:text-orange-400" />
          <h2 className="font-display text-lg font-bold text-stone-900 dark:text-stone-50">
            Active Backend Service Registry Foundations
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {registry.map((mod) => (
            <Card key={mod.id} className="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-orange-600 dark:text-orange-400">
                  {mod.key}
                </span>
                <Badge variant="outline">{mod.integrationType}</Badge>
              </div>
              <h3 className="mt-2 font-display text-base font-bold text-stone-900 dark:text-stone-50">
                {mod.name}
              </h3>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{mod.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {mod.capabilities.map((cap) => (
                  <Badge key={cap} variant="secondary">
                    {cap}
                  </Badge>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
