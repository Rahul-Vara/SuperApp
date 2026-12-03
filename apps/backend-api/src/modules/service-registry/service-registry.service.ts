import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { INITIAL_SERVICE_REGISTRY } from '@superapp/config';
import { IntegrationType, ServiceStatus, type ServiceRegistryEntry } from '@superapp/types';
import { PrismaService } from '../../prisma/prisma.module';
import type { RegisterServiceModuleDto } from './dto/service-registry.dto';

@Injectable()
export class ServiceRegistryService {
  constructor(private readonly prisma: PrismaService) {}

  async listModules(): Promise<{
    items: ServiceRegistryEntry[];
    source: 'database' | 'foundation-config';
  }> {
    if (!this.prisma.isConnected) {
      return { items: INITIAL_SERVICE_REGISTRY, source: 'foundation-config' };
    }

    const modules = await this.prisma.serviceModule.findMany({
      include: { category: true },
      orderBy: { createdAt: 'asc' },
    });

    if (modules.length === 0) {
      return { items: INITIAL_SERVICE_REGISTRY, source: 'foundation-config' };
    }

    return {
      source: 'database',
      items: modules.map((m) => ({
        id: m.id,
        key: m.key,
        name: m.name,
        categorySlug: m.category.slug,
        description: m.description,
        integrationType: m.integrationType as IntegrationType,
        status: m.status as ServiceStatus,
        routePath: m.routePath,
        apiPrefix: m.apiPrefix,
        version: m.version,
        capabilities: m.capabilities,
      })),
    };
  }

  async registerModule(dto: RegisterServiceModuleDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException(
        'PostgreSQL connection required to register service modules',
      );
    }

    const category = await this.prisma.category.findUnique({
      where: { slug: dto.categorySlug },
    });
    if (!category) {
      throw new NotFoundException(`Category '${dto.categorySlug}' does not exist`);
    }

    return this.prisma.serviceModule.create({
      data: {
        key: dto.key,
        name: dto.name,
        description: dto.description,
        categoryId: category.id,
        integrationType: dto.integrationType,
        routePath: dto.routePath,
        apiPrefix: dto.apiPrefix,
        capabilities: dto.capabilities,
      },
    });
  }
}
