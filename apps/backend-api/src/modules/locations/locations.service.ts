import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { Request } from 'express';
import { SUPPORTED_LOCATIONS } from '@superapp/config';
import { AuditService } from '../../common/audit/audit.module';
import { PrismaService } from '../../prisma/prisma.module';
import type {
  CheckServiceabilityQueryDto,
  ListLocationsQueryDto,
  UpsertLocationZoneDto,
} from './dto/locations.dto';

export interface LocationZoneView {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  country: string;
  pincodes: string[];
  latitude: number;
  longitude: number;
  serviceRadiusKm: number;
  isServiceable: boolean;
  timezone: string;
  displayOrder: number;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 100) / 100;
}

@Injectable()
export class LocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private getFallbackZones(): LocationZoneView[] {
    return SUPPORTED_LOCATIONS.map((loc, idx) => ({
      id: loc.id,
      slug: loc.id,
      name: `${loc.city} — ${loc.area}`,
      city: loc.city,
      state: loc.state,
      country: 'India',
      pincodes: [],
      latitude: loc.latitude,
      longitude: loc.longitude,
      serviceRadiusKm: 25,
      isServiceable: true,
      timezone: 'Asia/Kolkata',
      displayOrder: idx + 1,
    }));
  }

  async listZones(query?: ListLocationsQueryDto): Promise<{
    items: LocationZoneView[];
    source: 'database' | 'config-fallback';
  }> {
    if (!this.prisma.isConnected) {
      const items = this.getFallbackZones().filter((z) => {
        if (query?.serviceableOnly && !z.isServiceable) return false;
        if (query?.city && !z.city.toLowerCase().includes(query.city.trim().toLowerCase())) {
          return false;
        }
        return true;
      });
      return { items, source: 'config-fallback' };
    }

    const items = await this.prisma.locationZone.findMany({
      where: {
        ...(query?.serviceableOnly ? { isServiceable: true } : {}),
        ...(query?.city
          ? { city: { contains: query.city.trim(), mode: 'insensitive' } }
          : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { city: 'asc' }],
    });

    if (items.length === 0 && !query?.city) {
      return { items: this.getFallbackZones(), source: 'config-fallback' };
    }

    return { items, source: 'database' };
  }

  async findNearestZone(lat: number, lng: number) {
    const { items, source } = await this.listZones({ serviceableOnly: true });
    const ranked = items
      .map((zone) => {
        const distanceKm = haversineDistanceKm(lat, lng, zone.latitude, zone.longitude);
        return {
          ...zone,
          distanceKm,
          withinServiceRadius: distanceKm <= zone.serviceRadiusKm,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const nearest = ranked[0] ?? null;
    return {
      source,
      coordinates: { lat, lng },
      nearest,
      withinServiceRadius: nearest ? nearest.withinServiceRadius : false,
      distanceKm: nearest ? nearest.distanceKm : null,
      alternatives: ranked.slice(0, 5),
    };
  }

  async checkServiceability(query: CheckServiceabilityQueryDto) {
    if (query.lat !== undefined && query.lng !== undefined) {
      const nearestResult = await this.findNearestZone(query.lat, query.lng);
      return {
        serviceable: nearestResult.withinServiceRadius,
        matchedBy: 'coordinates',
        zone: nearestResult.nearest,
        distanceKm: nearestResult.distanceKm,
      };
    }

    if (query.city?.trim()) {
      const { items } = await this.listZones({
        city: query.city.trim(),
        serviceableOnly: true,
      });
      const exactOrPartial = items[0] ?? null;
      return {
        serviceable: Boolean(exactOrPartial),
        matchedBy: 'city',
        zone: exactOrPartial,
        distanceKm: null,
      };
    }

    const { items } = await this.listZones({ serviceableOnly: true });
    return {
      serviceable: items.length > 0,
      matchedBy: 'global',
      activeZoneCount: items.length,
    };
  }

  async upsertZone(dto: UpsertLocationZoneDto, actorId: string, req?: Request) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to manage location zones');
    }

    const slug = dto.slug.trim().toLowerCase();
    const zone = await this.prisma.locationZone.upsert({
      where: { slug },
      update: {
        name: dto.name.trim(),
        city: dto.city.trim(),
        state: dto.state.trim(),
        latitude: dto.latitude,
        longitude: dto.longitude,
        ...(dto.serviceRadiusKm !== undefined ? { serviceRadiusKm: dto.serviceRadiusKm } : {}),
        ...(dto.pincodes !== undefined ? { pincodes: dto.pincodes } : {}),
        ...(dto.isServiceable !== undefined ? { isServiceable: dto.isServiceable } : {}),
        ...(dto.timezone ? { timezone: dto.timezone.trim() } : {}),
      },
      create: {
        slug,
        name: dto.name.trim(),
        city: dto.city.trim(),
        state: dto.state.trim(),
        latitude: dto.latitude,
        longitude: dto.longitude,
        serviceRadiusKm: dto.serviceRadiusKm ?? 25,
        pincodes: dto.pincodes ?? [],
        isServiceable: dto.isServiceable ?? true,
        timezone: dto.timezone?.trim() ?? 'Asia/Kolkata',
      },
    });

    await this.auditService.logFromRequest(
      req,
      actorId,
      'LOCATION_ZONE_UPSERTED',
      'LocationZone',
      zone.id,
      { slug: zone.slug, city: zone.city, isServiceable: zone.isServiceable },
    );

    return zone;
  }
}

