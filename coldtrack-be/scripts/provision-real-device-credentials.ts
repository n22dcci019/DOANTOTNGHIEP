import { parseRealProvisionArgs, provisionDeviceCredential } from './device-provisioning.js';
import { runLocal } from './mqtt-local.js';

try {
  const { code, rotate } = parseRealProvisionArgs(process.argv.slice(2));
  await runLocal('--rotate', async (db, rotating) => {
    await provisionDeviceCredential(db, { code, simulated: false, rotate: rotating });
    // Intentionally do not sync ACL or restart the broker here.
    console.log('Real device credential prepared locally. Broker sync is a separate operation.');
  }, rotate ? ['--rotate'] : []);
} catch {
  console.error('Usage: device:provision:real -- --device CODE [--rotate]');
  process.exitCode = 1;
}
