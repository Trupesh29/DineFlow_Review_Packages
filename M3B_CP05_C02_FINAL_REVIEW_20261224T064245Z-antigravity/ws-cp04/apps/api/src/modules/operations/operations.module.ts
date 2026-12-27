import { Module } from '@nestjs/common';
import { OpsWorkspaceController } from './ops-workspace.controller.js';

@Module({
  controllers: [OpsWorkspaceController],
})
export class OperationsModule {}
