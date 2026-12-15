import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { resolve } from 'node:path';
import { validateEnvironment } from '../../../libs/config/environment.js';
import { DatabaseModule } from '../../../libs/database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { ShipmentsModule } from './shipments/shipments.module.js';
import { TripsModule } from './trips/trips.module.js';
import { DevicesModule } from './devices/devices.module.js';
import { ApiModule, configureApi } from '../../../libs/api/api.module.js';
import { AccountsModule } from './accounts/accounts.module.js';
import { TemperatureConfigsModule } from './temperature-configs/temperature-configs.module.js';
import { RelayCommandsModule } from './relay-commands/relay-commands.module.js';
import { AlertsModule } from './alerts/alerts.module.js';
import { AssistantModule } from './assistant/assistant.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [resolve('..', '.env'), resolve('secrets/network.env'), resolve('secrets/assistant.env')],
      validate: validateEnvironment,
    }),
    DatabaseModule,
    ApiModule,
    AccountsModule,
    HealthModule,
    ShipmentsModule,
    TripsModule,
    TemperatureConfigsModule,
    RelayCommandsModule,
    AlertsModule,
    DevicesModule,
    AssistantModule,
  ],
})
export class AppModule {}

export async function createApi() {
  const app = await NestFactory.create(AppModule);
  configureApi(app);
  return app;
}
