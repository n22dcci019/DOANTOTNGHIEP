import { sql, type Transaction } from 'kysely';
import type { DB } from '../../../../libs/database/schema.js';

// A device can change cargo between trips. Only a config from this trip
// can override the range entered on its shipment.
export function tripsWithTemperature(tx: Transaction<DB>) {
  return tx.selectFrom('trips')
    .innerJoin('shipments as cargo', 'cargo.id', 'trips.shipment_id')
    .leftJoinLateral(
      eb => eb.selectFrom('temperature_config_versions as tc')
        .select(['tc.target_min', 'tc.target_max'])
        .whereRef('tc.trip_id', '=', 'trips.id')
        .whereRef('tc.device_id', '=', 'trips.device_id')
        .where('tc.status', 'in', ['approved', 'sent', 'applied'])
        .orderBy('tc.config_version_no', 'desc')
        .limit(1).as('cfg'),
      join => join.onTrue(),
    )
    .select([
      'cargo.product_type',
      sql<number>`coalesce(cfg.target_min, cargo.temp_min)::float8`.as('target_min'),
      sql<number>`coalesce(cfg.target_max, cargo.temp_max)::float8`.as('target_max'),
    ]);
}
