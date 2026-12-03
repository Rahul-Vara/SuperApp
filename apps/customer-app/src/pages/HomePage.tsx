import { useState } from 'react';
import { DemoCategoryNotice } from '@/components/DemoCategoryNotice';
import { useCategoryCatalog } from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';
import type { EntertainmentEventItem, HomePreviewItem } from '@/data/homeFeed';
import { HeroBannerCarousel } from '@/components/HeroBannerCarousel';
import { SeatBookingModal } from '@/components/SeatBookingModal';
import { QuickBookingModal } from '@/components/QuickBookingModal';
import { UniversalSearchHero } from '@/components/home/UniversalSearchHero';
import { QuickUtilitiesBar } from '@/components/home/QuickUtilitiesBar';
import { CategoryBentoGrid } from '@/components/home/CategoryBentoGrid';
import { QuickCommerceGrid } from '@/components/home/QuickCommerceGrid';
import { RestaurantDiscoveryGrid } from '@/components/home/RestaurantDiscoveryGrid';
import { EntertainmentCarousel } from '@/components/home/EntertainmentCarousel';
import { ServicesAndEcosystemsSection } from '@/components/home/ServicesAndEcosystemsSection';

export function HomePage() {
  const { selectedLocation } = useCustomerStore();
  const [activeShow, setActiveShow] = useState<EntertainmentEventItem | null>(null);
  const [activeService, setActiveService] = useState<HomePreviewItem | null>(null);

  const { categories, isDemoFallback } = useCategoryCatalog();
  const rootCategories = categories.filter((category) => !category.parentId);

  return (
    <div className="space-y-11">
      <UniversalSearchHero />
      <HeroBannerCarousel />
      <QuickUtilitiesBar />
      {isDemoFallback && <DemoCategoryNotice />}
      <CategoryBentoGrid categories={rootCategories} cityName={selectedLocation.city} />
      <QuickCommerceGrid />
      <RestaurantDiscoveryGrid cityName={selectedLocation.city} />
      <EntertainmentCarousel onSelectShow={setActiveShow} />
      <ServicesAndEcosystemsSection
        cityName={selectedLocation.city}
        areaName={selectedLocation.area}
        onSelectService={setActiveService}
      />

      <SeatBookingModal eventItem={activeShow} onClose={() => setActiveShow(null)} />
      <QuickBookingModal item={activeService} onClose={() => setActiveService(null)} />
    </div>
  );
}
