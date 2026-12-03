import type { Ticket } from '../../domain/entities/ticket.entity';
import type { TicketStatus } from '../../domain/value-objects/ticket-status';

export interface TicketLineOutput {
  label: string;
  amount: number;
  prize: number;
  /**
   * Si esta jugada acertó el sorteo. Lo resuelve `TicketEvaluator` en el
   * backend — las reglas de match (exacto / fácil / fecha / combo / premio
   * par) viven ahí y no deben reimplementarse en ningún cliente.
   * `false` cuando el sorteo aún no se ejecutó o el boleto fue anulado.
   */
  isWinner: boolean;
  /** Lo que pagó ESTA línea. 0 si no ganó. `prize` es el premio potencial. */
  wonPrize: number;
  subGameId: string | null;
  subGameName: string | null;
  orderIndex: number;
}

export interface TicketOutput {
  id: string;
  folio: string;
  gameId: string;
  salePointId: string;
  salePointName: string | null;
  sellerId: string;
  sellerName: string | null;
  client: string | null;
  status: TicketStatus;
  voidedAt: Date | null;
  voidedReason: string | null;
  total: number;
  totalPrize: number;
  count: number;
  drawAt: Date;
  cutoffMinutes: number;
  drawExecuted: boolean;
  /**
   * Premio efectivamente ganado por el ticket, evaluado contra el
   * `draw_result` correspondiente. 0 si el sorteo aún no se ejecutó o
   * si el ticket no salió ganador. Reemplaza el concepto de "pagado".
   */
  wonPrize: number;
  /**
   * Número ganador del sorteo del boleto. `null` mientras el sorteo no
   * se haya ejecutado. Se expone para que el detalle pueda mostrar contra
   * qué número se evaluó el boleto sin reimplementar el cruce en el cliente.
   */
  winningNumber: string | null;
  isPaid: boolean;
  paidAt: Date | null;
  lines: TicketLineOutput[];
  createdAt: Date;
  updatedAt: Date;
}

export const toTicketOutput = (
  ticket: Ticket,
  drawExecuted = false,
  wonPrize = 0,
  salePointName: string | null = null,
  sellerName: string | null = null,
  winningNumber: string | null = null,
  /**
   * Evaluación por línea, en el MISMO orden que `ticket.lines` — el evaluador
   * las produce con un `.map` 1:1 sobre ese array, tanto en la rama evaluada
   * como en la pendiente. Omitirla (endpoints que no evalúan, como la
   * creación) deja las líneas en isWinner=false / wonPrize=0.
   */
  lineEvaluations: ReadonlyArray<{
    isWinner: boolean;
    wonPrize: number;
  }> | null = null,
): TicketOutput => ({
  id: ticket.id,
  folio: ticket.folio,
  gameId: ticket.gameId,
  salePointId: ticket.salePointId,
  salePointName,
  sellerId: ticket.sellerId,
  sellerName,
  client: ticket.client,
  status: ticket.status,
  voidedAt: ticket.voidedAt,
  voidedReason: ticket.voidedReason,
  total: ticket.total,
  totalPrize: ticket.totalPrize,
  count: ticket.count,
  drawAt: ticket.drawAt,
  cutoffMinutes: ticket.cutoffMinutes,
  drawExecuted,
  wonPrize,
  winningNumber,
  isPaid: ticket.isPaid,
  paidAt: ticket.paidAt,
  lines: ticket.lines.map((line, index) => ({
    label: line.label,
    amount: line.amount,
    prize: line.prize,
    isWinner: lineEvaluations?.[index]?.isWinner ?? false,
    wonPrize: lineEvaluations?.[index]?.wonPrize ?? 0,
    subGameId: line.subGameId,
    subGameName: line.subGameName,
    orderIndex: line.orderIndex,
  })),
  createdAt: ticket.createdAt,
  updatedAt: ticket.updatedAt,
});
