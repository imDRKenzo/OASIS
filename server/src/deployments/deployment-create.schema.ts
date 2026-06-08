import { z } from 'zod';
import {
  DeploymentStatus,
  IssuanceStatus,
} from '@prisma/client';

/** Raw fields for POST/PATCH /deployments (before refinements). */
export const deploymentBodyBaseSchema = z.object({
  itemId: z.string().min(1),
  accountablePersonId: z.string().min(1),
  quantity: z.number().int().min(1).default(1),
  /**
   * When the deployment was recorded / physically deployed (often same as request time).
   * Distinct from `dateIssued` (paper trail / issuance document date).
   */
  deploymentDate: z.coerce.date(),
  deploymentLocation: z.string().min(1),
  expectedReturnAt: z.coerce.date().nullable().optional(),
  issuedBy: z.string().min(1),
  issuedTo: z.string().min(1),
  dateIssued: z.coerce.date(),
  dateReceived: z.coerce.date().nullable().optional(),
  dateReturned: z.coerce.date().nullable().optional(),
  transferFrom: z.string().nullable().optional(),
  transferTo: z.string().nullable().optional(),
  issuanceStatus: z.nativeEnum(IssuanceStatus),
  remarks: z.string().min(1),
  status: z.nativeEnum(DeploymentStatus),
});

export const createDeploymentSchema = deploymentBodyBaseSchema.superRefine(
  (val, ctx) => {
    if (val.issuanceStatus === IssuanceStatus.BORROWED) {
      if (val.expectedReturnAt == null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            'expectedReturnAt is required when issuanceStatus is BORROWED',
          path: ['expectedReturnAt'],
        });
      }
    }
  },
);

export const updateDeploymentSchema = deploymentBodyBaseSchema.partial();
