export type ClassificationName = "Equipment" | "ICT Equipment" | "Furniture & Fixtures" | "Supplies"

export type Classification = {
  id: string
  name: ClassificationName
  description: string
  createdAt: Date
}

export type ItemStatus = "SERVICEABLE" | "UNSERVICEABLE" | "DEPLOYED" | "ON_HOLD"

export type Item = {
  id: string
  classificationId: string
  accountablePersonId: string
  article: string | null
  description: string
  serialNumber: string | null
  propertyNumber: string | null
  unitOfMeasure: string
  unitValue: number | null
  quantity: number
  availableQuantity: number
  deliveryDate: Date
  dateIssued: Date
  location: string
  status: ItemStatus
  addedById: string
  createdAt: Date
  updatedAt: Date
  /** When set, the item is discarded (hidden from active inventory) until restored. */
  discardedAt: Date | null
  discardedById: string | null
}

export type ItemAccountabilityHistory = {
  id: string
  itemId: string
  accountablePersonId: string
  assignedById: string
  assignedAt: Date
  note: string | null
}

export type PhotoType = "ITEM" | "DEPLOYMENT" | "RETURN" | "DOCUMENTATION"

export type ItemPhoto = {
  id: string
  itemId: string
  deploymentId: string | null
  filePath: string
  caption: string | null
  photoType: PhotoType
  takenAt: Date
  uploadedById: string
  createdAt: Date
}

export type IssuanceStatus = "BORROWED" | "DONATED" | "TRANSFERRED"
export type DeploymentStatus = "BORROWED" | "DONATED" | "TRANSFERRED" | "RETURNED" | "OVERDUE"

export type DeploymentHistory = {
  id: string
  itemId: string
  accountablePersonId: string
  quantity: number
  deploymentDate: Date
  deploymentLocation: string
  expectedReturnAt: Date | null
  issuedBy: string | null
  issuedTo: string
  dateIssued: Date
  dateReceived: Date | null
  dateReturned: Date | null
  transferFrom: string | null
  transferTo: string | null
  issuanceStatus: IssuanceStatus
  remarks: string | null
  status: DeploymentStatus
  createdById: string
  createdAt: Date
  updatedAt: Date
}

export type AccountablePerson = {
  id: string
  name: string
  position: string
  department: string | null
  contactInfo: string | null
  createdAt: Date
  updatedAt: Date
}

export type UserRole = "ADMIN" | "STAFF" | "VIEWER"

export type User = {
  id: string
  name: string
  username: string
  password: string
  avatarPath?: string | null
  role: UserRole
  office: string
  dateEmployed: Date
  dateResigned: Date | null
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

/** Logged-in user from API (no password). sessionId is optional for legacy compatibility. */
export type SessionUser = Omit<User, "password"> & { sessionId?: string }

export type ActiveSession = {
  id: string
  userAgent: string | null
  createdAt: Date
  lastHeartbeatAt: Date
  isCurrent: boolean
}
