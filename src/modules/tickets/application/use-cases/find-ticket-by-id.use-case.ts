import { Inject, Injectable } from '@nestjs/common';

import type { UseCase } from '../../../../shared/application/use-case';
import { NotFoundError } from '../../../../shared/domain/errors/domain.error';
import {
  DRAW_RESULTS_REPOSITORY,
  type DrawResultsRepository,
} from '../../../games/domain/repositories/draw-results.repository';
import {
  SALE_POINTS_REPOSITORY,
  type SalePointsRepository,
} from '../../../sale-points/domain/repositories/sale-points.repository';
import {
  USERS_REPOSITORY,
  type UsersRepository,
} from '../../../users/domain/repositories/users.repository';
import { UserRole } from '../../../users/domain/value-objects/user-role';
import {
  TICKETS_REPOSITORY,
  type TicketsRepository,
} from '../../domain/repositories/tickets.repository';
import { TicketStatus } from '../../domain/value-objects/ticket-status';
import { toTicketOutput, type TicketOutput } from '../dtos/ticket.output';
import { TicketEvaluator } from '../services/ticket-evaluator.service';

export interface FindTicketByIdInput {
  id: string;
  requesterId: string;
  requesterRole: UserRole;
}

@Injectable()
export class FindTicketById implements UseCase<FindTicketByIdInput, TicketOutput> {
  constructor(
    @Inject(TICKETS_REPOSITORY) private readonly tickets: TicketsRepository,
    @Inject(DRAW_RESULTS_REPOSITORY)
    private readonly drawResults: DrawResultsRepository,
    @Inject(SALE_POINTS_REPOSITORY)
    private readonly salePoints: SalePointsRepository,
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    private readonly evaluator: TicketEvaluator,
  ) {}

  async execute(input: FindTicketByIdInput): Promise<TicketOutput> {
    const ticket = await this.tickets.findById(input.id);
    if (!ticket) throw new NotFoundError('Ticket', input.id);

    if (
      input.requesterRole === UserRole.SELLER &&
      !ticket.isOwnedBy(input.requesterId)
    ) {
      throw new NotFoundError('Ticket', input.id);
    }

    const [executed, salePoint, seller, evaluation] = await Promise.all([
      this.drawResults.findByGameAndDraw(ticket.gameId, ticket.drawAt),
      this.salePoints.findById(ticket.salePointId),
      this.users.findById(ticket.sellerId),
      // `wonPrize` venía fijo en 0, así que el detalle nunca reflejaba si el
      // boleto había pagado. Lo evaluamos con el mismo servicio que usan los
      // listados y reportes para que los tres coincidan siempre.
      this.evaluator.evaluate(ticket),
    ]);
    // Un boleto anulado no paga aunque su número haya salido — misma regla
    // que aplica `ListTickets` al acumular totales.
    const isValid = ticket.status === TicketStatus.VALID;
    const wonPrize = isValid ? evaluation.totalPrize : 0;
    // En un boleto anulado no marcamos líneas ganadoras: no paga aunque su
    // número haya salido, y mostrarlas como ganadoras sería engañoso.
    const lineEvaluations = isValid ? evaluation.lines : null;

    return toTicketOutput(
      ticket,
      executed !== null,
      wonPrize,
      salePoint?.name ?? null,
      seller?.name ?? null,
      executed?.winningNumber ?? null,
      lineEvaluations,
    );
  }
}
