import { createApi } from './app.js';
import { ConfigService } from '@nestjs/config';
import { apiCorsOptions } from '../../../libs/platform/cors.js';

const app = await createApi();
app.enableCors(apiCorsOptions(app.get(ConfigService).get<string>('CORS_ORIGINS')));
app.enableShutdownHooks();
await app.listen(app.get(ConfigService).getOrThrow<number>('PORT'));
