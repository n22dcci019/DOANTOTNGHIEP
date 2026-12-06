import { assertSim, runLocal, syncBroker } from './mqtt-local.js';
import { provisionDeviceCredential } from './device-provisioning.js';

await runLocal('--rotate', async (db, rotate) => {
  const devices = (await db.query<{ id: string; device_code: string }>(
    'select id, device_code from public.devices where is_simulated order by device_code')).rows;
  devices.forEach(d => assertSim(d.device_code));
  for (const { device_code: code } of devices) {
    await provisionDeviceCredential(db, { code, simulated: true, rotate });
  }
  await syncBroker(db, true);
});
