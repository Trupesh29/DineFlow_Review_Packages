import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server } from 'socket.io';
import type { TestRecordCreatedEvent } from '@dineflow/contracts-test';

@WebSocketGateway({
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:5174'],
    credentials: true,
  },
})
export class EventsGateway {
  @WebSocketServer()
  server!: Server;

  emitRecordCreated(payload: TestRecordCreatedEvent): void {
    this.server?.emit('test_record.created', payload);
  }
}
