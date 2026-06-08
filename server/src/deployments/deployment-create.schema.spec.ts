import { describe, it, expect } from 'vitest';
import { IssuanceStatus, DeploymentStatus } from '@prisma/client';
import { createDeploymentSchema } from './deployment-create.schema';

const base = {
  itemId: 'item-1',
  accountablePersonId: 'ap-1',
  quantity: 1,
  deploymentDate: new Date('2026-01-15'),
  deploymentLocation: 'Office',
  issuedBy: 'Issuer',
  issuedTo: 'Recipient',
  dateIssued: new Date('2026-01-15'),
  dateReceived: null,
  dateReturned: null,
  transferFrom: null,
  transferTo: null,
  remarks: 'Test remarks',
  status: DeploymentStatus.BORROWED,
};

describe('createDeploymentSchema', () => {
  it('accepts DONATED without expectedReturnAt', () => {
    const r = createDeploymentSchema.safeParse({
      ...base,
      issuanceStatus: IssuanceStatus.DONATED,
      status: DeploymentStatus.DONATED,
      expectedReturnAt: null,
    });
    expect(r.success).toBe(true);
  });

  it('rejects BORROWED without expectedReturnAt', () => {
    const r = createDeploymentSchema.safeParse({
      ...base,
      issuanceStatus: IssuanceStatus.BORROWED,
      status: DeploymentStatus.BORROWED,
      expectedReturnAt: null,
    });
    expect(r.success).toBe(false);
  });

  it('accepts BORROWED with expectedReturnAt', () => {
    const r = createDeploymentSchema.safeParse({
      ...base,
      issuanceStatus: IssuanceStatus.BORROWED,
      status: DeploymentStatus.BORROWED,
      expectedReturnAt: new Date('2026-02-01'),
    });
    expect(r.success).toBe(true);
  });

  it('accepts TRANSFERRED without expectedReturnAt', () => {
    const r = createDeploymentSchema.safeParse({
      ...base,
      issuanceStatus: IssuanceStatus.TRANSFERRED,
      status: DeploymentStatus.TRANSFERRED,
      expectedReturnAt: null,
    });
    expect(r.success).toBe(true);
  });

  it('accepts TRANSFERRED with expectedReturnAt', () => {
    const r = createDeploymentSchema.safeParse({
      ...base,
      issuanceStatus: IssuanceStatus.TRANSFERRED,
      status: DeploymentStatus.TRANSFERRED,
      expectedReturnAt: new Date('2026-03-01'),
    });
    expect(r.success).toBe(true);
  });
});
