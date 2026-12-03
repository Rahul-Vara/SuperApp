import { useEffect, useState } from 'react';
import { Eye, EyeOff, Plus } from 'lucide-react';
import type { CategoryDomainKind, RegulatoryBody } from '@superapp/types';
import { slugify } from '@superapp/utils';
import { Badge, Button, Card, CategoryIcon, Input, NoticeBanner } from '@superapp/ui';
import { adminApi } from '@/lib/api';
import { useAdminStore } from '@/store/useAdminStore';

export function CategoriesPage() {
  const {
    categories,
    setCategoriesFromApi,
    toggleCategoryActive,
    toggleCategoryVisible,
  } = useAdminStore();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [commissionRate, setCommissionRate] = useState('10');
  const [parentId, setParentId] = useState<string>('');
  const [domainKind, setDomainKind] = useState<CategoryDomainKind>('COMMERCE');
  const [regulatoryBody, setRegulatoryBody] = useState<RegulatoryBody>('NONE');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void adminApi.categories
      .list({ includeSubcategories: true, includeHidden: true })
      .then((res) => {
        if (Array.isArray(res.data)) {
          setCategoriesFromApi(res.data);
        }
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch categories.');
      });
  }, [setCategoriesFromApi]);

  const rootCategories = categories.filter((c) => !c.parentId && (c.depth ?? 0) === 0);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSyncNotice(null);
    setErrorMsg(null);

    const slug = slugify(name);
    const parentCat = categories.find((c) => c.id === parentId);
    const payload = {
      slug,
      name: name.trim(),
      description: description.trim() || 'Modular vertical ready for provider onboarding.',
      iconName: 'Sparkles',
      accentColor: 'orange',
      isActive: true,
      isVisible: true,
      commissionRate: Number(commissionRate) || 10,
      parentId: parentId || null,
      parentSlug: parentCat?.slug ?? null,
      depth: parentId ? 1 : 0,
      domainKind,
      regulatoryBody,
    };

    try {
      await adminApi.categories.create(payload);
      const refreshed = await adminApi.categories.list({
        includeSubcategories: true,
        includeHidden: true,
      });
      setCategoriesFromApi(refreshed.data);
      setSyncNotice(`Category "${payload.name}" saved to PostgreSQL.`);
      setName('');
      setDescription('');
      setParentId('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to create category in PostgreSQL.',
      );
    }
  };

  const handleToggleActive = async (id: string, currentActive: boolean) => {
    setErrorMsg(null);
    try {
      await adminApi.categories.update(id, { isActive: !currentActive });
      toggleCategoryActive(id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update category active status.',
      );
    }
  };

  const handleToggleVisible = async (id: string, currentVisible: boolean) => {
    setErrorMsg(null);
    try {
      await adminApi.categories.update(id, { isVisible: !currentVisible });
      toggleCategoryVisible(id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update category visibility.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Hierarchical Category &amp; Visibility Management
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Configure root categories, parent-child subcategories, visibility, activation status, and
          regulatory classifications.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}
      {syncNotice && <NoticeBanner title="Category Registry" description={syncNotice} />}

      <Card className="p-5">
        <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-6">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category or subcategory name"
            className="sm:col-span-2"
          />
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description..."
            className="sm:col-span-2"
          />
          <select
            value={parentId}
            aria-label="Parent category"
            onChange={(e) => setParentId(e.target.value)}
            className="h-10 rounded-xl border border-stone-200 bg-[#FFFDF9] px-3 text-xs font-semibold dark:border-[#2F2836] dark:bg-[#171419]"
          >
            <option value="">Root Category (Depth 0)</option>
            {rootCategories.map((root) => (
              <option key={root.id} value={root.id}>
                Child of: {root.name}
              </option>
            ))}
          </select>
          <select
            value={domainKind}
            aria-label="Domain kind"
            onChange={(e) => setDomainKind(e.target.value as CategoryDomainKind)}
            className="h-10 rounded-xl border border-stone-200 bg-[#FFFDF9] px-3 text-xs font-semibold dark:border-[#2F2836] dark:bg-[#171419]"
          >
            <option value="COMMERCE">Commerce</option>
            <option value="BOOKING">Booking / Services</option>
            <option value="HEALTHCARE">Healthcare</option>
            <option value="OTT">OTT &amp; Streaming</option>
            <option value="FINANCE">Banking &amp; Finance</option>
            <option value="INSURANCE">Insurance</option>
            <option value="JOBS">Jobs &amp; Networking</option>
            <option value="UTILITY">Utilities &amp; Bills</option>
            <option value="TRAVEL">Travel</option>
            <option value="CIVIC">Govt &amp; Civic</option>
            <option value="PROFESSIONAL">Legal &amp; B2B</option>
            <option value="COMMUNITY">Community &amp; NGOs</option>
          </select>

          <select
            value={regulatoryBody}
            aria-label="Regulatory body"
            onChange={(e) => setRegulatoryBody(e.target.value as RegulatoryBody)}
            className="h-10 rounded-xl border border-stone-200 bg-[#FFFDF9] px-3 text-xs font-semibold sm:col-span-2 dark:border-[#2F2836] dark:bg-[#171419]"
          >
            <option value="NONE">Regulator: None</option>
            <option value="RBI">RBI</option>
            <option value="SEBI">SEBI</option>
            <option value="RBI_SEBI">RBI &amp; SEBI</option>
            <option value="IRDAI">IRDAI</option>
            <option value="CDSCO_NMC">CDSCO &amp; NMC</option>
            <option value="NPCI_BBPS">NPCI / BBPS</option>
            <option value="GOV_INDIA">Gov.in Official Redirect</option>
          </select>

          <Input
            type="number"
            value={commissionRate}
            onChange={(e) => setCommissionRate(e.target.value)}
            placeholder="% Fee"
          />

          <Button type="submit" className="sm:col-span-3">
            <Plus className="h-4 w-4" /> Save Category Node
          </Button>
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => {
          const isVisible = cat.isVisible ?? true;
          return (
            <Card key={cat.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                    <CategoryIcon name={cat.iconName} className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-bold text-stone-900 dark:text-stone-50">
                      {cat.name}
                    </h2>
                    <div className="font-mono text-[11px] text-stone-400">
                      /{cat.slug} • #{cat.displayOrder}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge variant={cat.isActive ? 'success' : 'secondary'}>
                    {cat.isActive ? 'Active' : 'Disabled'}
                  </Badge>
                  {cat.parentSlug && (
                    <span className="text-[10px] font-semibold text-orange-600">
                      Child of {cat.parentSlug}
                    </span>
                  )}
                </div>
              </div>

              <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">{cat.description}</p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                  {cat.domainKind ?? 'COMMERCE'} • {cat.commissionRate}%
                </span>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={isVisible ? `Hide ${cat.name}` : `Show ${cat.name}`}
                    onClick={() => void handleToggleVisible(cat.id, isVisible)}
                  >
                    {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </Button>
                  <Button
                    size="sm"
                    variant={cat.isActive ? 'outline' : 'default'}
                    onClick={() => void handleToggleActive(cat.id, cat.isActive)}
                  >
                    {cat.isActive ? 'Disable' : 'Activate'}
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
