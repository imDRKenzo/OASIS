/** Body for POST /deployments — aligned with server `createDeploymentSchema`. */
export type CreateDeploymentBody = {
  itemId: string
  accountablePersonId: string
  quantity: number
  deploymentDate: string
  deploymentLocation: string
  expectedReturnAt: string | null
  issuedBy: string
  issuedTo: string
  dateIssued: string
  dateReceived: null
  dateReturned: null
  transferFrom: null
  transferTo: null
  issuanceStatus: "BORROWED" | "DONATED" | "TRANSFERRED"
  remarks: string
  status: "BORROWED" | "DONATED" | "TRANSFERRED"
}
