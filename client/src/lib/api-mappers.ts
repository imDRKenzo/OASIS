import type {
  Classification,
  Item,
  ItemPhoto,
  DeploymentHistory,
  AccountablePerson,
  ItemAccountabilityHistory,
  User,
  UserRole,
  ItemStatus,
  IssuanceStatus,
  DeploymentStatus,
  PhotoType,
} from "@/types"

export function parseClassification(raw: unknown): Classification {
  const o = raw as Record<string, unknown>
  return {
    id: String(o.id),
    name: o.name as Classification["name"],
    description: String(o.description),
    createdAt: new Date(o.createdAt as string),
  }
}

export function parseItemPhoto(raw: unknown): ItemPhoto {
  const o = raw as Record<string, unknown>
  return {
    id: String(o.id),
    itemId: String(o.itemId),
    deploymentId: (o.deploymentId as string | null) ?? null,
    filePath: String(o.filePath),
    caption: (o.caption as string | null) ?? null,
    photoType: o.photoType as PhotoType,
    takenAt: new Date(o.takenAt as string),
    uploadedById: String(o.uploadedById),
    createdAt: new Date(o.createdAt as string),
  }
}

export function parseItem(raw: unknown): Item {
  const o = raw as Record<string, unknown>
  return {
    id: String(o.id),
    classificationId: String(o.classificationId),
    accountablePersonId: String(o.accountablePersonId),
    article: (o.article as string | null) ?? null,
    description: String(o.description),
    serialNumber: (o.serialNumber as string | null) ?? null,
    propertyNumber: (o.propertyNumber as string | null) ?? null,
    unitOfMeasure: String(o.unitOfMeasure),
    unitValue:
      o.unitValue === null || o.unitValue === undefined
        ? null
        : Number(o.unitValue),
    quantity: Number(o.quantity),
    availableQuantity:
      o.availableQuantity === null || o.availableQuantity === undefined
        ? Number(o.quantity)
        : Number(o.availableQuantity),
    deliveryDate: new Date(o.deliveryDate as string),
    dateIssued: new Date(o.dateIssued as string),
    location: String(o.location),
    status: o.status as ItemStatus,
    addedById: String(o.addedById),
    createdAt: new Date(o.createdAt as string),
    updatedAt: new Date(o.updatedAt as string),
    discardedAt: o.discardedAt ? new Date(o.discardedAt as string) : null,
    discardedById: (o.discardedById as string | null) ?? null,
  }
}

export function parseItemAccountabilityHistory(
  raw: unknown
): ItemAccountabilityHistory {
  const o = raw as Record<string, unknown>
  return {
    id: String(o.id),
    itemId: String(o.itemId),
    accountablePersonId: String(o.accountablePersonId),
    assignedById: String(o.assignedById),
    assignedAt: new Date(o.assignedAt as string),
    note: (o.note as string | null) ?? null,
  }
}

export type ItemAccountabilityWithRelations = ItemAccountabilityHistory & {
  accountablePerson?: AccountablePerson
  assignedBy?: Omit<User, "password">
}

export function parseItemAccountabilityWithRelations(
  raw: unknown
): ItemAccountabilityWithRelations {
  const o = raw as Record<string, unknown> & {
    accountablePerson?: unknown
    assignedBy?: unknown
  }
  const base = parseItemAccountabilityHistory(o)
  const accountablePerson = o.accountablePerson
    ? parseAccountablePerson(o.accountablePerson)
    : undefined
  const assignedBy = o.assignedBy ? parsePublicUser(o.assignedBy) : undefined
  return { ...base, accountablePerson, assignedBy }
}

export function parseAccountablePerson(raw: unknown): AccountablePerson {
  const o = raw as Record<string, unknown>
  return {
    id: String(o.id),
    name: String(o.name),
    position: String(o.position),
    department: (o.department as string | null) ?? null,
    contactInfo: (o.contactInfo as string | null) ?? null,
    createdAt: new Date(o.createdAt as string),
    updatedAt: new Date(o.updatedAt as string),
  }
}

export function parseDeployment(raw: unknown): DeploymentHistory {
  const o = raw as Record<string, unknown>
  return {
    id: String(o.id),
    itemId: String(o.itemId),
    accountablePersonId: String(o.accountablePersonId),
    quantity:
      o.quantity === null || o.quantity === undefined
        ? 1
        : Number(o.quantity),
    deploymentDate: new Date(o.deploymentDate as string),
    deploymentLocation: String(o.deploymentLocation),
    expectedReturnAt: o.expectedReturnAt ? new Date(o.expectedReturnAt as string) : null,
    issuedBy: (o.issuedBy as string | null) ?? null,
    issuedTo: String(o.issuedTo),
    dateIssued: new Date(o.dateIssued as string),
    dateReceived: o.dateReceived
      ? new Date(o.dateReceived as string)
      : null,
    dateReturned: o.dateReturned
      ? new Date(o.dateReturned as string)
      : null,
    transferFrom: (o.transferFrom as string | null) ?? null,
    transferTo: (o.transferTo as string | null) ?? null,
    issuanceStatus: o.issuanceStatus as IssuanceStatus,
    remarks: (o.remarks as string | null) ?? null,
    status: o.status as DeploymentStatus,
    createdById: String(o.createdById),
    createdAt: new Date(o.createdAt as string),
    updatedAt: new Date(o.updatedAt as string),
  }
}

/** API user without password (matches User minus password) */
export function parsePublicUser(raw: unknown): Omit<User, "password"> {
  const o = raw as Record<string, unknown>
  return {
    id: String(o.id),
    name: String(o.name),
    username: String(o.username),
    avatarPath:
      o.avatarPath === null || o.avatarPath === undefined
        ? null
        : String(o.avatarPath),
    role: o.role as UserRole,
    office: String(o.office),
    dateEmployed: new Date(o.dateEmployed as string),
    dateResigned: o.dateResigned
      ? new Date(o.dateResigned as string)
      : null,
    isActive: Boolean(o.isActive),
    createdAt: new Date(o.createdAt as string),
    updatedAt: new Date(o.updatedAt as string),
  }
}

export type ItemWithClassification = Item & {
  classification?: Classification
  accountablePerson?: AccountablePerson
}

export function parseItemWithClassification(raw: unknown): ItemWithClassification {
  const o = raw as Record<string, unknown> & {
    classification?: unknown
    accountablePerson?: unknown
  }
  const item = parseItem(o)
  const classification = o.classification
    ? parseClassification(o.classification)
    : undefined
  const accountablePerson = o.accountablePerson
    ? parseAccountablePerson(o.accountablePerson)
    : undefined
  return { ...item, classification, accountablePerson }
}

export type DeploymentWithItem = DeploymentHistory & {
  item?: ItemWithClassification
}

export function parseDeploymentWithItem(raw: unknown): DeploymentWithItem {
  const o = raw as Record<string, unknown> & { item?: unknown }
  const base = parseDeployment(o)
  const item = o.item ? parseItemWithClassification(o.item) : undefined
  return { ...base, item }
}

export type DeploymentWithRelations = DeploymentHistory & {
  item?: ItemWithClassification
  accountablePerson?: AccountablePerson
}

export function parseDeploymentFull(raw: unknown): DeploymentWithRelations {
  const o = raw as Record<string, unknown> & {
    item?: unknown
    accountablePerson?: unknown
  }
  const base = parseDeployment(o)
  const item = o.item ? parseItemWithClassification(o.item) : undefined
  const accountablePerson = o.accountablePerson
    ? parseAccountablePerson(o.accountablePerson)
    : undefined
  return { ...base, item, accountablePerson }
}
