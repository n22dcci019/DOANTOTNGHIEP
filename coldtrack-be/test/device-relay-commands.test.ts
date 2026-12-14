import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { DeviceRelayCommandDto, DeviceTemperatureConfigDto } from '../apps/api/src/devices/devices.dto.js';
import { DevicesService } from '../apps/api/src/devices/devices.service.js';
import { telemetrySchema } from '../apps/ingest/src/schemas.js';
import { ApiError } from '../libs/api/errors.js';

describe('device relay commands & indefinite manual telemetry', () => {
  const baseTelemetry = {
    schema_version: 1,
    device_code: 'CT-001',
    message_id: randomUUID(),
    boot_id: randomUUID(),
    sequence_no: 1,
    monotonic_ms: 1000,
    measured_at_device: '2026-12-10T00:00:00Z',
    time_source: 'ntp',
    time_quality: 'good',
    is_backfill: false,
    config_version_no: null,
    temperature_c: 4.5,
    humidity_pct: null,
    door_open: null,
    gps: { fix: false, lat: null, lng: null },
    sensor_status: null,
  };

  it('telemetrySchema allows indefinite manual mode (manual_expires_at: null) and still rejects auto with deadline', () => {
    const manual = telemetrySchema.safeParse({
      ...baseTelemetry,
      relay_state: 'on',
      control_mode: 'manual',
      manual_expires_at: null,
    });
    expect(manual.success).toBe(true);

    const badAuto = telemetrySchema.safeParse({
      ...baseTelemetry,
      relay_state: 'off',
      control_mode: 'auto',
      manual_expires_at: '2026-12-10T00:10:00Z',
    });
    expect(badAuto.success).toBe(false);
  });

  it('DeviceRelayCommandDto validates manual and auto payloads', async () => {
    const validManual = plainToInstance(DeviceRelayCommandDto, { mode: 'manual', state: 'on' });
    expect(await validate(validManual)).toHaveLength(0);

    const validAuto = plainToInstance(DeviceRelayCommandDto, { mode: 'auto' });
    expect(await validate(validAuto)).toHaveLength(0);

    const missingState = plainToInstance(DeviceRelayCommandDto, { mode: 'manual' });
    expect((await validate(missingState)).length).toBeGreaterThan(0);

    const badMode = plainToInstance(DeviceRelayCommandDto, { mode: 'invalid' });
    expect((await validate(badMode)).length).toBeGreaterThan(0);
  });

  it('DevicesService.createRelayCommand rejects non-admin and invalid auto state combinations', async () => {
    const service = new DevicesService({} as never);
    const driver = { userId: randomUUID(), roleCode: 'driver', permissions: ['relay.control'] };
    await expect(service.createRelayCommand(driver, randomUUID(), { mode: 'manual', state: 'on' }))
      .rejects.toBeInstanceOf(ApiError);

    const admin = { userId: randomUUID(), roleCode: 'admin', permissions: ['relay.control'] };
    await expect(service.createRelayCommand(admin, randomUUID(), { mode: 'auto', state: 'on' }))
      .rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('DeviceTemperatureConfigDto validates bounds [-40, 60] and rejects out-of-range values', async () => {
    const validWide = plainToInstance(DeviceTemperatureConfigDto, { target_min: -40, target_max: 60 });
    expect(await validate(validWide)).toHaveLength(0);

    const validRoom = plainToInstance(DeviceTemperatureConfigDto, { target_min: 22, target_max: 26 });
    expect(await validate(validRoom)).toHaveLength(0);

    const tooLow = plainToInstance(DeviceTemperatureConfigDto, { target_min: -40.5, target_max: -18 });
    expect((await validate(tooLow)).length).toBeGreaterThan(0);

    const tooHigh = plainToInstance(DeviceTemperatureConfigDto, { target_min: 22, target_max: 60.5 });
    expect((await validate(tooHigh)).length).toBeGreaterThan(0);
  });

  it('DevicesService.createTemperatureConfig rejects non-admin, narrow width, inverted bounds, and non-half-degree steps', async () => {
    const service = new DevicesService({} as never);
    const driver = { userId: randomUUID(), roleCode: 'driver', permissions: ['temperature_configs.create'] };
    await expect(service.createTemperatureConfig(driver, randomUUID(), { target_min: 22, target_max: 26 }))
      .rejects.toMatchObject({ code: 'FORBIDDEN' });

    const admin = { userId: randomUUID(), roleCode: 'admin', permissions: ['temperature_configs.create'] };
    await expect(service.createTemperatureConfig(admin, randomUUID(), { target_min: 24, target_max: 25 }))
      .rejects.toMatchObject({ code: 'VALIDATION_FAILED' });

    await expect(service.createTemperatureConfig(admin, randomUUID(), { target_min: 26, target_max: 22 }))
      .rejects.toMatchObject({ code: 'VALIDATION_FAILED' });

    await expect(service.createTemperatureConfig(admin, randomUUID(), { target_min: 22.25, target_max: 26 }))
      .rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });
});
