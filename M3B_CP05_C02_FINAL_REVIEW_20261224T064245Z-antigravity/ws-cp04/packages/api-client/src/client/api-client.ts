import type {
  AdminAuditEntryDto,
  AdminKitchenStationDto,
  AdminMenuCatalogDto,
  AdminStaffMemberDto,
  ApiErrorEnvelope,
  AuthSessionResponse,
  BeginCheckoutInput,
  BillingBillDetailDto,
  BillingBillsResponseDto,
  BillStatusDto,
  BlockKitchenTaskInput,
  CancelOrderItemInput,
  CancelOrderItemResponseDto,
  CloseSessionInput,
  CloseSessionResponseDto,
  CorrectPaymentMethodInput,
  CreateBillAdjustmentInput,
  CreateDiningAreaInput,
  CreateKitchenStationInput,
  CreateMenuCategoryInput,
  CreateMenuItemInput,
  CreateMenuVariantInput,
  CreateModifierGroupInput,
  CreateServiceRequestInput,
  CreateTableInput,
  DiningAreaDto,
  DiningSessionDetailDto,
  DismissServiceRequestInput,
  FinalizeBillInput,
  GuestBillResponseDto,
  GuestBootstrapInput,
  GuestInitialOrderInput,
  GuestInitialOrderResponseDto,
  GuestOrderCreateInput,
  GuestOrderReconcileInput,
  OrderReconciliationDto,
  GuestOrderWithdrawInput,
  GuestOrdersResponseDto,
  GuestQuoteRequestInput,
  GuestReceiptResponseDto,
  GuestRecoverInput,
  GuestReplacementRequestInput,
  GuestSessionStatusDto,
  HealthLiveResponse,
  HealthReadyResponse,
  KitchenStationsResponseDto,
  KitchenTaskActionInput,
  KitchenTaskDto,
  KitchenTasksResponseDto,
  MarkTableCleanInput,
  MarkTableCleanResponseDto,
  MenuCategoryDto,
  MenuItemDto,
  MenuVariantDto,
  ModifierGroupDto,
  OpenDiningSessionInput,
  OrderDecisionStatusDto,
  ReceiptDto,
  ReopenBillInput,
  ResolveUncertaintyInput,
  ReverseSettlementInput,
  SettleBillInput,
  SettleBillResponseDto,
  UnblockKitchenTaskInput,
  OrderDto,
  OrderQuotationDto,
  GuestAddressDto,
  GuestClaimInput,
  GuestClaimResponseDto,
  PublicMenuResponseDto,
  PublicTableResolutionDto,
  ReadyItemsResponseDto,
  RestaurantConfigDto,
  RestaurantTableDto,
  RotateTableQrInput,
  ServeReadyItemInput,
  ServiceRequestActionInput,
  ServiceRequestDto,
  ServiceRequestsResponseDto,
  ServiceRequestStatusDto,
  StaffFloorResponseDto,
  StaffGuestVerificationInput,
  StaffLoginInput,
  StaffMenuResponseDto,
  StaffOrderAcceptInput,
  StaffOrderRejectInput,
  StaffOrdersResponseDto,
  StaffPosOrderCreateInput,
  StaffPosQuoteRequestInput,
  StaffRevokeGuestInput,
  ToggleMenuAvailabilityInput,
  UpdateDiningAreaInput,
  UpdateKitchenStationInput,
  UpdateMenuCategoryInput,
  UpdateMenuItemInput,
  UpdateMenuVariantInput,
  UpdateRestaurantTaxInput,
  UpdateStaffStationsInput,
  UpdateTableInput,
  WorkspaceProbeResponse,
} from '@dineflow/contracts';
import { DineFlowApiError } from '../errors/api-error.js';

export class DineFlowApiClient {
  private csrfToken: string | null = null;

  constructor(private readonly baseUrl = '/api/v1') {}

  setCsrfToken(token: string | null): void {
    this.csrfToken = token;
  }

  getCsrfToken(): string | null {
    return this.csrfToken;
  }

  async request<T>(path: string, init?: RequestInit): Promise<T> {
    const method = (init?.method ?? 'GET').toUpperCase();
    const isMutating = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      ...((init?.headers as Record<string, string> | undefined) ?? {}),
    };

    if (isMutating && this.csrfToken && !headers['x-csrf-token']) {
      headers['x-csrf-token'] = this.csrfToken;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      credentials: 'include',
      ...init,
      headers,
    });

    if (!res.ok) {
      let envelope: ApiErrorEnvelope | undefined;
      try {
        envelope = (await res.json()) as ApiErrorEnvelope;
      } catch {
        // Non-JSON error response; fall back to HTTP status message.
      }
      throw new DineFlowApiError(
        res.status,
        envelope?.error?.code ?? 'HTTP_ERROR',
        envelope?.error?.message ?? `Request failed (${res.status})`,
        envelope?.error?.requestId,
      );
    }

    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }

  getHealthLive(): Promise<HealthLiveResponse> {
    return this.request<HealthLiveResponse>('/health/live');
  }

  getHealthReady(): Promise<HealthReadyResponse> {
    return this.request<HealthReadyResponse>('/health/ready');
  }

  async loginStaff(input: StaffLoginInput): Promise<AuthSessionResponse> {
    const res = await this.request<AuthSessionResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    this.csrfToken = res.csrfToken;
    return res;
  }

  async getAuthMe(): Promise<AuthSessionResponse> {
    const res = await this.request<AuthSessionResponse>('/auth/me');
    this.csrfToken = res.csrfToken;
    return res;
  }

  async logoutStaff(): Promise<void> {
    try {
      await this.request<void>('/auth/logout', { method: 'POST' });
    } finally {
      this.csrfToken = null;
    }
  }

  getWaiterWorkspace(): Promise<WorkspaceProbeResponse> {
    return this.request<WorkspaceProbeResponse>('/ops/workspace/waiter');
  }

  getKitchenStationWorkspace(stationId: string): Promise<WorkspaceProbeResponse> {
    return this.request<WorkspaceProbeResponse>(`/ops/workspace/kitchen/stations/${encodeURIComponent(stationId)}`);
  }

  getCashierWorkspace(): Promise<WorkspaceProbeResponse> {
    return this.request<WorkspaceProbeResponse>('/ops/workspace/cashier');
  }

  getOwnerWorkspace(): Promise<WorkspaceProbeResponse> {
    return this.request<WorkspaceProbeResponse>('/ops/workspace/owner');
  }

  getAdminConfig(): Promise<{
    restaurant: RestaurantConfigDto;
    areas: DiningAreaDto[];
    tables: RestaurantTableDto[];
    stations: AdminKitchenStationDto[];
    staff: AdminStaffMemberDto[];
    recentAudit: AdminAuditEntryDto[];
    guestAddress: GuestAddressDto | null;
  }> {
    return this.request('/admin/config');
  }

  updateDemoTaxSettings(input: UpdateRestaurantTaxInput): Promise<RestaurantConfigDto> {
    return this.request('/admin/settings/tax', { method: 'PATCH', body: JSON.stringify(input) });
  }

  createDiningArea(input: CreateDiningAreaInput): Promise<DiningAreaDto> {
    return this.request('/admin/dining-areas', { method: 'POST', body: JSON.stringify(input) });
  }

  updateDiningArea(id: string, input: UpdateDiningAreaInput): Promise<DiningAreaDto> {
    return this.request(`/admin/dining-areas/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  createTable(input: CreateTableInput): Promise<RestaurantTableDto> {
    return this.request('/admin/tables', { method: 'POST', body: JSON.stringify(input) });
  }

  updateTable(id: string, input: UpdateTableInput): Promise<RestaurantTableDto> {
    return this.request(`/admin/tables/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  rotateTableQr(id: string, input: RotateTableQrInput): Promise<RestaurantTableDto> {
    return this.request(`/admin/tables/${encodeURIComponent(id)}/rotate-qr`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  createStation(input: CreateKitchenStationInput): Promise<AdminKitchenStationDto> {
    return this.request('/admin/stations', { method: 'POST', body: JSON.stringify(input) });
  }

  updateStation(id: string, input: UpdateKitchenStationInput): Promise<AdminKitchenStationDto> {
    return this.request(`/admin/stations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  updateStaffStations(userId: string, input: UpdateStaffStationsInput): Promise<AdminStaffMemberDto> {
    return this.request(`/admin/users/${encodeURIComponent(userId)}/stations`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }

  getAdminMenuCatalog(): Promise<AdminMenuCatalogDto> {
    return this.request('/admin/menu');
  }

  createMenuCategory(input: CreateMenuCategoryInput): Promise<MenuCategoryDto> {
    return this.request('/admin/menu/categories', { method: 'POST', body: JSON.stringify(input) });
  }

  updateMenuCategory(id: string, input: UpdateMenuCategoryInput): Promise<MenuCategoryDto> {
    return this.request(`/admin/menu/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  createMenuItem(input: CreateMenuItemInput): Promise<MenuItemDto> {
    return this.request('/admin/menu/items', { method: 'POST', body: JSON.stringify(input) });
  }

  updateMenuItem(id: string, input: UpdateMenuItemInput): Promise<MenuItemDto> {
    return this.request(`/admin/menu/items/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  addMenuVariant(itemId: string, input: CreateMenuVariantInput): Promise<MenuVariantDto> {
    return this.request(`/admin/menu/items/${encodeURIComponent(itemId)}/variants`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateMenuVariant(variantId: string, input: UpdateMenuVariantInput): Promise<MenuVariantDto> {
    return this.request(`/admin/menu/variants/${encodeURIComponent(variantId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  addModifierGroup(itemId: string, input: CreateModifierGroupInput): Promise<ModifierGroupDto> {
    return this.request(`/admin/menu/items/${encodeURIComponent(itemId)}/modifier-groups`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  adminToggleMenuAvailability(itemId: string, input: ToggleMenuAvailabilityInput): Promise<MenuItemDto> {
    return this.request(`/admin/menu/items/${encodeURIComponent(itemId)}/availability`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  // M2B Staff Floor & Dining Sessions
  getStaffFloor(): Promise<StaffFloorResponseDto> {
    return this.request('/staff/floor');
  }

  openDiningSession(input: OpenDiningSessionInput, idempotencyKey?: string): Promise<DiningSessionDetailDto> {
    return this.request('/staff/sessions', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(input),
    });
  }

  getStaffSessionDetail(sessionId: string): Promise<DiningSessionDetailDto> {
    return this.request(`/staff/sessions/${encodeURIComponent(sessionId)}`);
  }

  // M2B Public QR & Guest Access
  resolvePublicTable(qrId: string): Promise<PublicTableResolutionDto> {
    return this.request(`/guest/tables/${encodeURIComponent(qrId)}`);
  }

  getPublicMenu(qrId: string): Promise<PublicMenuResponseDto> {
    return this.request(`/guest/menu?qrId=${encodeURIComponent(qrId)}`);
  }

  bootstrapGuest(input: GuestBootstrapInput): Promise<{ observedSessionId: string; csrfToken: string }> {
    return this.request('/guest/sessions/bootstrap', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  claimGuest(input: GuestClaimInput, csrfToken: string): Promise<GuestClaimResponseDto> {
    return this.request('/guest/sessions/claim', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken },
      body: JSON.stringify(input),
    });
  }

  requestGuestReplacement(
    input: GuestReplacementRequestInput,
    csrfToken: string,
    idempotencyKey?: string,
  ): Promise<{ credentialId: string; correlationRef: string; expiresAt: string; observedSessionId: string; csrfToken: string }> {
    return this.request('/guest/sessions/replacement-request', {
      method: 'POST',
      headers: {
        'x-csrf-token': csrfToken,
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify(input),
    });
  }

  getGuestSession(): Promise<GuestSessionStatusDto> {
    return this.request('/guest/session');
  }

  promoteGuest(csrfToken: string): Promise<{ status: string; expiresAt: string; sessionStatus: string; observedSessionId: string; csrfToken: string }> {
    return this.request('/guest/session/promote', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken },
      body: JSON.stringify({}),
    });
  }

  recoverGuest(
    input: GuestRecoverInput,
    csrfToken: string,
  ): Promise<{ status: string; expiresAt: string; observedSessionId: string; csrfToken: string }> {
    return this.request('/guest/session/recover', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken },
      body: JSON.stringify(input),
    });
  }

  approveGuestCredential(
    sessionId: string,
    input: StaffGuestVerificationInput,
    idempotencyKey?: string,
  ): Promise<DiningSessionDetailDto> {
    return this.request(`/staff/sessions/${encodeURIComponent(sessionId)}/approve-guest`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(input),
    });
  }

  replaceGuestCredential(
    sessionId: string,
    input: StaffGuestVerificationInput,
    idempotencyKey?: string,
  ): Promise<DiningSessionDetailDto> {
    return this.request(`/staff/sessions/${encodeURIComponent(sessionId)}/replace-guest`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(input),
    });
  }

  revokeGuestCredential(sessionId: string, input: StaffRevokeGuestInput): Promise<DiningSessionDetailDto> {
    return this.request(`/staff/sessions/${encodeURIComponent(sessionId)}/revoke-guest`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  // M2C Guest Ordering & Quotation
  quoteGuestOrder(input: GuestQuoteRequestInput): Promise<OrderQuotationDto> {
    return this.request('/guest/orders/quote', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  submitInitialGuestOrder(
    input: GuestInitialOrderInput,
    csrfToken: string,
    idempotencyKey: string,
  ): Promise<GuestInitialOrderResponseDto> {
    return this.request('/guest/orders/initial', {
      method: 'POST',
      headers: {
        'x-csrf-token': csrfToken,
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(input),
    });
  }

  submitGuestOrder(
    input: GuestOrderCreateInput,
    csrfToken: string,
    idempotencyKey: string,
  ): Promise<OrderDto> {
    return this.request('/guest/orders', {
      method: 'POST',
      headers: {
        'x-csrf-token': csrfToken,
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(input),
    });
  }

  reconcileInitialGuestOrder(
    input: GuestOrderReconcileInput,
    csrfToken: string,
    idempotencyKey: string,
  ): Promise<OrderReconciliationDto> {
    return this.request('/guest/orders/initial/reconcile', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken, 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  reconcileGuestOrder(
    input: GuestOrderReconcileInput,
    csrfToken: string,
    idempotencyKey: string,
  ): Promise<OrderReconciliationDto> {
    return this.request('/guest/orders/reconcile', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken, 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  reconcileStaffPosOrder(sessionId: string, idempotencyKey: string): Promise<OrderReconciliationDto> {
    return this.request(`/staff/sessions/${encodeURIComponent(sessionId)}/pos-orders/reconcile`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: '{}',
    });
  }

  getGuestOrders(): Promise<GuestOrdersResponseDto> {
    return this.request('/guest/orders');
  }

  withdrawGuestOrder(
    orderId: string,
    input: GuestOrderWithdrawInput,
    csrfToken: string,
    idempotencyKey?: string,
  ): Promise<OrderDto> {
    return this.request(`/guest/orders/${encodeURIComponent(orderId)}/withdraw`, {
      method: 'POST',
      headers: {
        'x-csrf-token': csrfToken,
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify(input),
    });
  }

  // M2C Staff Order Inbox & Staff POS
  getStaffMenu(): Promise<StaffMenuResponseDto> {
    return this.request('/staff/menu');
  }

  quoteStaffPosOrder(sessionId: string, input: StaffPosQuoteRequestInput): Promise<OrderQuotationDto> {
    return this.request(`/staff/sessions/${encodeURIComponent(sessionId)}/pos-quote`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  getStaffOrders(params?: { status?: OrderDecisionStatusDto; sessionId?: string }): Promise<StaffOrdersResponseDto> {
    const search = new URLSearchParams();
    if (params?.status) search.set('status', params.status);
    if (params?.sessionId) search.set('sessionId', params.sessionId);
    const qs = search.toString();
    return this.request(`/staff/orders${qs ? `?${qs}` : ''}`);
  }

  getStaffOrderDetail(orderId: string): Promise<OrderDto> {
    return this.request(`/staff/orders/${encodeURIComponent(orderId)}`);
  }

  acceptStaffOrder(
    orderId: string,
    input: StaffOrderAcceptInput,
    idempotencyKey?: string,
  ): Promise<OrderDto> {
    return this.request(`/staff/orders/${encodeURIComponent(orderId)}/accept`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(input),
    });
  }

  rejectStaffOrder(
    orderId: string,
    input: StaffOrderRejectInput,
    idempotencyKey?: string,
  ): Promise<OrderDto> {
    return this.request(`/staff/orders/${encodeURIComponent(orderId)}/reject`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(input),
    });
  }

  createStaffPosOrder(
    sessionId: string,
    input: StaffPosOrderCreateInput,
    idempotencyKey?: string,
  ): Promise<OrderDto> {
    return this.request(`/staff/sessions/${encodeURIComponent(sessionId)}/pos-orders`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(input),
    });
  }

  // M2D Kitchen Preparation
  getKitchenStations(): Promise<KitchenStationsResponseDto> {
    return this.request('/kitchen/stations');
  }

  getKitchenStationTasks(stationId: string, status?: string): Promise<KitchenTasksResponseDto> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/kitchen/stations/${encodeURIComponent(stationId)}/tasks${qs}`);
  }

  startKitchenTask(taskId: string, input: KitchenTaskActionInput): Promise<KitchenTaskDto> {
    return this.request(`/kitchen/tasks/${encodeURIComponent(taskId)}/start`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  markKitchenTaskReady(taskId: string, input: KitchenTaskActionInput): Promise<KitchenTaskDto> {
    return this.request(`/kitchen/tasks/${encodeURIComponent(taskId)}/ready`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  // M2D Waiter Serving
  getReadyItems(): Promise<ReadyItemsResponseDto> {
    return this.request('/service/ready-items');
  }

  serveReadyItem(taskId: string, input: ServeReadyItemInput): Promise<{ id: string; servedAt: string; version: number }> {
    return this.request(`/service/ready-items/${encodeURIComponent(taskId)}/serve`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  // M2D Guest Service Requests
  getGuestServiceRequests(): Promise<ServiceRequestsResponseDto> {
    return this.request('/guest/service-requests');
  }

  createGuestServiceRequest(
    input: CreateServiceRequestInput,
    csrfToken: string,
    idempotencyKey?: string,
  ): Promise<ServiceRequestDto> {
    return this.request('/guest/service-requests', {
      method: 'POST',
      headers: {
        'x-csrf-token': csrfToken,
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify(input),
    });
  }

  // M2D Staff Service Requests
  getStaffServiceRequests(status?: ServiceRequestStatusDto): Promise<ServiceRequestsResponseDto> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/service/requests${qs}`);
  }

  acknowledgeServiceRequest(requestId: string, input: ServiceRequestActionInput): Promise<ServiceRequestDto> {
    return this.request(`/service/requests/${encodeURIComponent(requestId)}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  completeServiceRequest(requestId: string, input: ServiceRequestActionInput): Promise<ServiceRequestDto> {
    return this.request(`/service/requests/${encodeURIComponent(requestId)}/complete`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  dismissServiceRequest(requestId: string, input: DismissServiceRequestInput): Promise<ServiceRequestDto> {
    return this.request(`/service/requests/${encodeURIComponent(requestId)}/dismiss`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  // M2E Staff Billing & Settlement
  getBillingBills(status?: BillStatusDto): Promise<BillingBillsResponseDto> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/billing/bills${qs}`);
  }

  getBillingBillDetail(billId: string): Promise<BillingBillDetailDto> {
    return this.request(`/billing/bills/${encodeURIComponent(billId)}`);
  }

  beginCheckout(
    sessionId: string,
    input: BeginCheckoutInput,
    idempotencyKey: string,
  ): Promise<BillingBillDetailDto> {
    return this.request(`/billing/sessions/${encodeURIComponent(sessionId)}/begin-checkout`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  finalizeBill(
    billId: string,
    input: FinalizeBillInput,
    idempotencyKey: string,
  ): Promise<BillingBillDetailDto> {
    return this.request(`/billing/bills/${encodeURIComponent(billId)}/finalize`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  settleBill(
    billId: string,
    input: SettleBillInput,
    idempotencyKey: string,
  ): Promise<SettleBillResponseDto> {
    return this.request(`/billing/bills/${encodeURIComponent(billId)}/settle`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  getBillingReceipt(receiptId: string): Promise<ReceiptDto> {
    return this.request(`/billing/receipts/${encodeURIComponent(receiptId)}`);
  }

  // M2E Guest Bill & Receipt
  getGuestBill(): Promise<GuestBillResponseDto> {
    return this.request('/guest/bill');
  }

  getGuestReceipt(): Promise<GuestReceiptResponseDto> {
    return this.request('/guest/receipt');
  }

  // M2F Operational Exceptions, Financial Recovery & Lifecycle Closure
  cancelOrderItem(
    orderItemId: string,
    input: CancelOrderItemInput,
    idempotencyKey: string,
  ): Promise<CancelOrderItemResponseDto> {
    return this.request(`/staff/order-items/${encodeURIComponent(orderItemId)}/cancel`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  blockKitchenTask(
    taskId: string,
    input: BlockKitchenTaskInput,
    idempotencyKey?: string,
  ): Promise<KitchenTaskDto> {
    return this.request(`/kitchen/tasks/${encodeURIComponent(taskId)}/block`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(input),
    });
  }

  unblockKitchenTask(
    taskId: string,
    input: UnblockKitchenTaskInput,
    idempotencyKey?: string,
  ): Promise<KitchenTaskDto> {
    return this.request(`/kitchen/tasks/${encodeURIComponent(taskId)}/unblock`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(input),
    });
  }

  createBillAdjustment(
    billId: string,
    input: CreateBillAdjustmentInput,
    idempotencyKey: string,
  ): Promise<BillingBillDetailDto> {
    return this.request(`/billing/bills/${encodeURIComponent(billId)}/adjustments`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  reopenBill(
    billId: string,
    input: ReopenBillInput,
    idempotencyKey: string,
  ): Promise<BillingBillDetailDto> {
    return this.request(`/billing/bills/${encodeURIComponent(billId)}/reopen`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  resolvePaymentUncertainty(
    billId: string,
    input: ResolveUncertaintyInput,
    idempotencyKey: string,
  ): Promise<SettleBillResponseDto> {
    return this.request(`/billing/bills/${encodeURIComponent(billId)}/resolve-uncertainty`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  reverseSettlement(
    billId: string,
    input: ReverseSettlementInput,
    idempotencyKey: string,
  ): Promise<BillingBillDetailDto> {
    return this.request(`/billing/bills/${encodeURIComponent(billId)}/reverse-settlement`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  correctPaymentMethod(
    billId: string,
    input: CorrectPaymentMethodInput,
    idempotencyKey: string,
  ): Promise<BillingBillDetailDto> {
    return this.request(`/billing/bills/${encodeURIComponent(billId)}/correct-payment-method`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  closeSession(
    sessionId: string,
    input: CloseSessionInput,
    idempotencyKey: string,
  ): Promise<CloseSessionResponseDto> {
    return this.request(`/staff/sessions/${encodeURIComponent(sessionId)}/close`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    });
  }

  markTableClean(
    tableId: string,
    input: MarkTableCleanInput,
    idempotencyKey?: string,
  ): Promise<MarkTableCleanResponseDto> {
    return this.request(`/staff/tables/${encodeURIComponent(tableId)}/mark-clean`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(input),
    });
  }
}
