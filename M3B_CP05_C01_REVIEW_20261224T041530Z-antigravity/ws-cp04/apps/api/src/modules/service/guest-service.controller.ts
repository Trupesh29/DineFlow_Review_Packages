import { Body, Controller, Get, Headers, Inject, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createServiceRequestSchema,
  type CreateServiceRequestInput,
  type ServiceRequestDto,
  type ServiceRequestsResponseDto,
} from '@dineflow/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { CurrentGuest, GuestAuth, type AuthenticatedGuestContext } from '../auth/decorators/decorators.js';
import { ServiceService } from './service.service.js';

@ApiTags('guest-service-requests')
@Controller('guest/service-requests')
export class GuestServiceController {
  constructor(@Inject(ServiceService) private readonly serviceService: ServiceService) {}

  @Get()
  @GuestAuth('APPROVED')
  listRequests(@CurrentGuest() guest: AuthenticatedGuestContext): Promise<ServiceRequestsResponseDto> {
    return this.serviceService.listGuestRequests(guest);
  }

  @Post()
  @GuestAuth('APPROVED')
  createRequest(
    @CurrentGuest() guest: AuthenticatedGuestContext,
    @Body(new ZodValidationPipe(createServiceRequestSchema)) body: CreateServiceRequestInput,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<ServiceRequestDto> {
    return this.serviceService.createGuestRequest(guest, body, idempotencyKey);
  }
}
