import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AuditModule } from './common/audit/audit.module';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import { RateLimitGuard } from './common/guards/rate-limit.guard';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware';
import { validateEnv } from './config/env.validation';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { RealtimeModule } from './realtime/realtime.module';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { VendorsModule } from './modules/vendors/vendors.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { ServiceRegistryModule } from './modules/service-registry/service-registry.module';
import { ServicesModule } from './modules/services/services.module';
import { ProductsModule } from './modules/products/products.module';
import { OrdersModule } from './modules/orders/orders.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AdminModule } from './modules/admin/admin.module';
import { SearchModule } from './modules/search/search.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { MembershipModule } from './modules/membership/membership.module';
import { CouponsModule } from './modules/coupons/coupons.module';
import { TrackingModule } from './modules/tracking/tracking.module';
import { SocialModule } from './modules/social/social.module';
import { AiModule } from './modules/ai/ai.module';
import { LocationsModule } from './modules/locations/locations.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { DocsModule } from './modules/docs/docs.module';
import { ProvidersModule } from './modules/providers/providers.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    PrismaModule,
    RedisModule,
    AuditModule,
    RealtimeModule,
    HealthModule,
    AuthModule,
    UsersModule,
    VendorsModule,
    CategoriesModule,
    ServiceRegistryModule,
    ServicesModule,
    ProductsModule,
    OrdersModule,
    PaymentsModule,
    NotificationsModule,
    AdminModule,
    SearchModule,
    WalletModule,
    MembershipModule,
    CouponsModule,
    TrackingModule,
    SocialModule,
    AiModule,
    LocationsModule,
    UploadsModule,
    DocsModule,
    ProvidersModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalHttpExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
