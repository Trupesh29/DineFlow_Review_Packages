import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../modules/auth/auth.module.js';
import { RealtimeGateway } from './realtime.gateway.js';
import { RealtimeRevocationService } from './realtime-revocation.service.js';

@Global()
@Module({
  imports: [AuthModule],
  providers: [RealtimeRevocationService, RealtimeGateway],
  exports: [RealtimeRevocationService, RealtimeGateway],
})
export class RealtimeModule {}
