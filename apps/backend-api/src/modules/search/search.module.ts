import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { SUPER_SEARCH_PROVIDERS } from './interfaces/search-provider.interface';
import { DatabaseCatalogSearchProvider } from './providers/catalog-db.provider';
import { UnifiedIndexSearchProvider } from './providers/unified-index.provider';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  imports: [CategoriesModule],
  controllers: [SearchController],
  providers: [
    DatabaseCatalogSearchProvider,
    UnifiedIndexSearchProvider,
    {
      provide: SUPER_SEARCH_PROVIDERS,
      inject: [DatabaseCatalogSearchProvider, UnifiedIndexSearchProvider],
      useFactory: (
        catalogProvider: DatabaseCatalogSearchProvider,
        unifiedIndexProvider: UnifiedIndexSearchProvider,
      ) => [catalogProvider, unifiedIndexProvider],
    },
    SearchService,
  ],
  exports: [SearchService],
})
export class SearchModule {}
