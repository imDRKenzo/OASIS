import { DeploymentStatus, IssuanceStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';

/**
 * Keeps `Deployment.status` aligned with `expectedReturnAt` for borrowals only.
 * Transfers may be returned but do not use an expected return date; donations are not returned.
 *
 * - Marks OVERDUE when the deployment is still open, issuance is BORROWED, and
 *   `expectedReturnAt` is in the past.
 * - Clears OVERDUE back to the issuance-aligned status when `expectedReturnAt` is cleared
 *   or moved to today or the future (e.g. extension).
 */
export async function syncDeploymentOverdueFromExpectedReturn(
  prisma: PrismaService,
): Promise<void> {
  const now = new Date();

  const clearWhereBase: Prisma.DeploymentWhereInput = {
    dateReturned: null,
    status: DeploymentStatus.OVERDUE,
    OR: [{ expectedReturnAt: null }, { expectedReturnAt: { gte: now } }],
  };

  await prisma.deployment.updateMany({
    where: { ...clearWhereBase, issuanceStatus: IssuanceStatus.BORROWED },
    data: { status: DeploymentStatus.BORROWED },
  });
  await prisma.deployment.updateMany({
    where: { ...clearWhereBase, issuanceStatus: IssuanceStatus.TRANSFERRED },
    data: { status: DeploymentStatus.TRANSFERRED },
  });
  await prisma.deployment.updateMany({
    where: { ...clearWhereBase, issuanceStatus: IssuanceStatus.DONATED },
    data: { status: DeploymentStatus.DONATED },
  });

  /** Transfers are not overdue-by-date; normalize legacy rows from older rules. */
  await prisma.deployment.updateMany({
    where: {
      dateReturned: null,
      issuanceStatus: IssuanceStatus.TRANSFERRED,
      status: DeploymentStatus.OVERDUE,
    },
    data: { status: DeploymentStatus.TRANSFERRED },
  });

  await prisma.deployment.updateMany({
    where: {
      dateReturned: null,
      expectedReturnAt: { not: null, lt: now },
      issuanceStatus: IssuanceStatus.BORROWED,
      status: DeploymentStatus.BORROWED,
    },
    data: { status: DeploymentStatus.OVERDUE },
  });
}
