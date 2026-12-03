import { NoticeBanner } from '@superapp/ui';

export function DemoCategoryNotice() {
  return (
    <NoticeBanner
      tone="warning"
      title="Demo category catalog"
      description="Showing local sample categories until the live category API returns database data."
    />
  );
}

