import { describe, expect, it } from '@jest/globals';
import { resolve } from 'node:path';
import { ingestOptions } from '../apps/ingest/src/mqtt.js';
import { publisherTransport } from '../apps/worker/src/publisher.js';
import { resolveServiceMqttConfig } from '../libs/platform/mqtt-tls.js';

describe('MQTT TLS transport configuration (HiveMQ Cloud & local Mosquitto)', () => {
  const localCa = resolve('infra/mosquitto/certs/ca.crt');
  const cloudUrl = 'mqtts://demo-cluster.s1.eu.hivemq.cloud:8883';

  it('supports HiveMQ Cloud without MQTT_CA_FILE using system root CAs and explicit SNI', () => {
    const ingest = ingestOptions({
      MQTT_URL: cloudUrl,
      MQTT_CA_FILE: '',
      SERVICE_USER: 'svc-ingest',
      SERVICE_PASSWORD: 'cloud-ingest-secret',
    });
    expect(ingest.url).toBe(cloudUrl);
    expect(ingest.options.ca).toBeUndefined();
    expect(ingest.options.rejectUnauthorized).toBe(true);
    expect(ingest.options.servername).toBe('demo-cluster.s1.eu.hivemq.cloud');
    expect(ingest.options.connectTimeout).toBe(10000);
    expect(ingest.syncAckTimeoutMs).toBe(10000);

    const publisher = publisherTransport({
      MQTT_URL: cloudUrl,
      MQTT_PUBLISHER_USERNAME: 'cloud-worker-user',
      MQTT_PUBLISHER_PASSWORD: 'cloud-publisher-secret',
    });
    expect(publisher.url).toBe(cloudUrl);
    expect(publisher.ca).toBeUndefined();
    expect(publisher.servername).toBe('demo-cluster.s1.eu.hivemq.cloud');
    expect(publisher.username).toBe('cloud-worker-user');
    expect(publisher.connectTimeout).toBe(10000);
    expect(publisher.publishTimeout).toBe(12000);
  });

  it('preserves strict local Mosquitto CA and svc-* validation', () => {
    const local = ingestOptions({
      MQTT_URL: 'mqtts://127.0.0.1:8883',
      MQTT_CA_FILE: localCa,
      SERVICE_USER: 'svc-ingest',
      SERVICE_PASSWORD: 'local-secret',
    });
    expect(local.options.ca).toBeInstanceOf(Buffer);
    expect(local.options.servername).toBeUndefined();
    expect(local.options.connectTimeout).toBe(2000);
    expect(local.syncAckTimeoutMs).toBe(2500);

    expect(() =>
      ingestOptions({
        MQTT_URL: 'mqtts://127.0.0.1:8883',
        SERVICE_USER: 'svc-ingest',
        SERVICE_PASSWORD: 'local-secret',
      }),
    ).toThrow('svc-ingest');

    expect(() =>
      publisherTransport({
        MQTT_URL: 'mqtts://127.0.0.1:8883',
        MQTT_CA_FILE: localCa,
        SERVICE_USER: 'svc-ingest',
        SERVICE_PASSWORD: 'local-secret',
      }),
    ).toThrow('svc-publisher');
  });

  it('rejects cross-service names, plaintext URLs, embedded credentials, and placeholder values', () => {
    expect(() =>
      publisherTransport({
        MQTT_URL: cloudUrl,
        SERVICE_USER: 'svc-ingest',
        SERVICE_PASSWORD: 'secret',
      }),
    ).toThrow('svc-publisher');

    expect(() =>
      resolveServiceMqttConfig('ingest', {
        MQTT_URL: 'mqtt://demo-cluster.s1.eu.hivemq.cloud:1883',
        SERVICE_USER: 'svc-ingest',
        SERVICE_PASSWORD: 'secret',
      }),
    ).toThrow('svc-ingest');

    expect(() =>
      resolveServiceMqttConfig('ingest', {
        MQTT_URL: 'mqtts://user:pass@demo-cluster.s1.eu.hivemq.cloud:8883',
        SERVICE_USER: 'svc-ingest',
        SERVICE_PASSWORD: 'secret',
      }),
    ).toThrow('svc-ingest');

    expect(() =>
      resolveServiceMqttConfig('ingest', {
        MQTT_URL: 'mqtts://REPLACE_WITH_YOUR_CLUSTER.s1.eu.hivemq.cloud:8883',
        SERVICE_USER: 'svc-ingest',
        SERVICE_PASSWORD: 'secret',
      }),
    ).toThrow('placeholder');

    expect(() =>
      resolveServiceMqttConfig('ingest', {
        MQTT_URL: cloudUrl,
        SERVICE_USER: 'svc-ingest',
        SERVICE_PASSWORD: 'REPLACE_WITH_HIVEMQ_INGEST_PASSWORD',
      }),
    ).toThrow('placeholder');
  });
});
