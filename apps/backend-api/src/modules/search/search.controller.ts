import { Controller, Get, Query } from '@nestjs/common';
import { SearchQueryDto, SearchSuggestQueryDto, SearchTrendingQueryDto } from './dto/search.dto';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  async search(@Query() query: SearchQueryDto) {
    return {
      success: true,
      data: await this.searchService.searchAll(query),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('suggest')
  async suggest(@Query() query: SearchSuggestQueryDto) {
    const limit = Number.parseInt(query.limit ?? '10', 10) || 10;
    return {
      success: true,
      data: await this.searchService.suggest(query.q ?? '', {
        city: query.city,
        categoryId: query.categoryId,
        lat: query.lat ?? query.latitude,
        lng: query.lng ?? query.longitude,
        sessionId: query.sessionId,
        limit,
      }),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('trending')
  async trending(@Query() query: SearchTrendingQueryDto) {
    return {
      success: true,
      data: await this.searchService.getTrending(query.city),
      timestamp: new Date().toISOString(),
    };
  }
}
