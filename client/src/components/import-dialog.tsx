"use client"

import { useState, useRef, useCallback } from "react"
import {
  Upload,
  FileSpreadsheet,
  Download,
  AlertCircle,
  CheckCircle2,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

interface ImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type ParsedRow = Record<string, string>

const REQUIRED_FIELDS = ["description", "classification"] as const
const ALL_FIELDS = [
  { key: "description", label: "Description" },
  { key: "classification", label: "Classification" },
  { key: "article", label: "Article" },
  { key: "serialNumber", label: "Serial Number" },
  { key: "propertyNumber", label: "Property Number" },
  { key: "unitOfMeasure", label: "Unit of Measure" },
  { key: "unitValue", label: "Unit Value" },
  { key: "quantity", label: "Quantity" },
  { key: "location", label: "Location" },
] as const

const COLUMN_ALIASES: Record<string, string> = {
  description: "description",
  desc: "description",
  item: "description",
  "item description": "description",
  "item name": "description",
  classification: "classification",
  class: "classification",
  type: "classification",
  category: "classification",
  cat: "classification",
  article: "article",
  "serial number": "serialNumber",
  serial: "serialNumber",
  "serial no": "serialNumber",
  "serial no.": "serialNumber",
  sn: "serialNumber",
  "property number": "propertyNumber",
  "property no": "propertyNumber",
  "property no.": "propertyNumber",
  "prop no": "propertyNumber",
  "unit of measure": "unitOfMeasure",
  uom: "unitOfMeasure",
  unit: "unitOfMeasure",
  "unit value": "unitValue",
  price: "unitValue",
  value: "unitValue",
  cost: "unitValue",
  amount: "unitValue",
  quantity: "quantity",
  qty: "quantity",
  location: "location",
  loc: "location",
}

export function ImportDialog({ open, onOpenChange }: ImportDialogProps) {
  const [step, setStep] = useState<"upload" | "mapping" | "preview">("upload")
  const [fileName, setFileName] = useState("")
  const [rawHeaders, setRawHeaders] = useState<string[]>([])
  const [rawData, setRawData] = useState<string[][]>([])
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({})
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const resetState = () => {
    setStep("upload")
    setFileName("")
    setRawHeaders([])
    setRawData([])
    setColumnMapping({})
  }

  const autoMapColumns = useCallback((headers: string[]) => {
    const mapping: Record<string, string> = {}
    headers.forEach((header, idx) => {
      const normalized = header.toLowerCase().trim()
      const fieldKey = COLUMN_ALIASES[normalized]
      if (fieldKey) {
        mapping[String(idx)] = fieldKey
      }
    })
    return mapping
  }, [])

  const parseFile = useCallback(
    async (file: File) => {
      const ext = file.name.split(".").pop()?.toLowerCase()

      try {
        const XLSX = await import("xlsx")

        let workbook: ReturnType<typeof XLSX.read>

        if (ext === "csv") {
          const text = await file.text()
          workbook = XLSX.read(text, { type: "string" })
        } else {
          const buffer = await file.arrayBuffer()
          workbook = XLSX.read(buffer, { type: "array" })
        }

        const sheetName = workbook.SheetNames[0]
        const sheet = workbook.Sheets[sheetName]
        const jsonData = XLSX.utils.sheet_to_json<string[]>(sheet, {
          header: 1,
        }) as string[][]

        if (jsonData.length < 2) {
          toast.error("File must have at least a header row and one data row")
          return
        }

        const headers = jsonData[0].map((h) => String(h ?? "").trim())
        const data = jsonData.slice(1).filter((row) =>
          row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== "")
        )

        setRawHeaders(headers)
        setRawData(data)
        setFileName(file.name)
        setColumnMapping(autoMapColumns(headers))
        setStep("mapping")
      } catch {
        toast.error("Failed to parse file. Please check the format.")
      }
    },
    [autoMapColumns]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const file = e.dataTransfer.files[0]
      if (file) parseFile(file)
    },
    [parseFile]
  )

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) parseFile(file)
    },
    [parseFile]
  )

  const mappedRows = rawData.map((row) => {
    const mapped: ParsedRow = {}
    Object.entries(columnMapping).forEach(([colIdx, fieldKey]) => {
      mapped[fieldKey] = String(row[Number(colIdx)] ?? "").trim()
    })
    return mapped
  })

  const validRows = mappedRows.filter((row) =>
    REQUIRED_FIELDS.every((f) => row[f] && row[f].length > 0)
  )
  const invalidCount = mappedRows.length - validRows.length

  const mappedFieldKeys = new Set(Object.values(columnMapping))
  const unmappedRequired = REQUIRED_FIELDS.filter(
    (f) => !mappedFieldKeys.has(f)
  )

  const handleImport = () => {
    toast.success(`${validRows.length} item(s) imported successfully`)
    resetState()
    onOpenChange(false)
  }

  const downloadTemplate = () => {
    const headers = ALL_FIELDS.map((f) => f.label)
    const sampleRow = [
      "Sample Item Description",
      "ICT Equipment",
      "LAPTOPS",
      "SN-12345",
      "PROP-001",
      "pc",
      "25000",
      "1",
      "DICT NV",
      "DICT NV Office",
    ]
    const csv = [headers.join(","), sampleRow.join(",")].join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "inventory-import-template.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          resetState()
          onOpenChange(false)
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {step === "upload"
              ? "Import Items"
              : step === "mapping"
                ? "Map Columns"
                : "Preview & Import"}
          </DialogTitle>
          <DialogDescription>
            {step === "upload"
              ? "Upload a CSV or Excel file to bulk-import inventory items."
              : step === "mapping"
                ? `Map your file columns to inventory fields. File: ${fileName}`
                : `Review ${validRows.length} valid item(s) before importing.`}
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 transition-colors",
                isDragging
                  ? "border-[#005cb9] bg-[#eaf2ff]"
                  : "border-slate-200 bg-slate-50/50 hover:border-[#3b82c4] hover:bg-[#eaf2ff]"
              )}
            >
              <Upload
                className={cn(
                  "mb-3 h-10 w-10",
                  isDragging ? "text-blue-500" : "text-slate-400"
                )}
              />
              <p className="text-sm font-medium text-slate-700">
                Drag & drop your file here, or click to browse
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Supports .csv, .xlsx, .xls
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>

            <Button
              variant="outline"
              className="w-full rounded-xl"
              onClick={downloadTemplate}
            >
              <Download className="mr-2 h-4 w-4" />
              Download Template
            </Button>
          </div>
        )}

        {step === "mapping" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {rawHeaders.map((header, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-xl border bg-slate-50/50 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-700">
                      {header}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      e.g. {String(rawData[0]?.[idx] ?? "—")}
                    </p>
                  </div>
                  <Select
                    value={columnMapping[String(idx)] ?? "skip"}
                    onValueChange={(v) =>
                      setColumnMapping((prev) => {
                        const next = { ...prev }
                        if (v === "skip" || v == null) {
                          delete next[String(idx)]
                        } else {
                          next[String(idx)] = v
                        }
                        return next
                      })
                    }
                  >
                    <SelectTrigger className="h-9 w-[190px] rounded-lg">
                      <span className="shrink-0 text-xs font-semibold text-muted-foreground">Map</span>
                      <span className="shrink-0 text-muted-foreground/30">·</span>
                      <SelectValue placeholder="Skip" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="skip">— Skip —</SelectItem>
                      {ALL_FIELDS.map((field) => (
                        <SelectItem key={field.key} value={field.key}>
                          {field.label}
                          {REQUIRED_FIELDS.includes(
                            field.key as (typeof REQUIRED_FIELDS)[number]
                          )
                            ? " *"
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>

            {unmappedRequired.length > 0 && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Required fields not mapped:{" "}
                  {unmappedRequired
                    .map(
                      (f) =>
                        ALL_FIELDS.find((af) => af.key === f)?.label ?? f
                    )
                    .join(", ")}
                </span>
              </div>
            )}
          </div>
        )}

        {step === "preview" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Badge
                variant="secondary"
                className="gap-1 rounded-lg bg-green-50 text-green-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {validRows.length} valid
              </Badge>
              {invalidCount > 0 && (
                <Badge
                  variant="secondary"
                  className="gap-1 rounded-lg bg-red-50 text-red-700"
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                  {invalidCount} invalid (skipped)
                </Badge>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead className="text-xs">#</TableHead>
                    {ALL_FIELDS.filter((f) => mappedFieldKeys.has(f.key)).map(
                      (f) => (
                        <TableHead key={f.key} className="text-xs">
                          {f.label}
                        </TableHead>
                      )
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mappedRows.slice(0, 20).map((row, i) => {
                    const isValid = REQUIRED_FIELDS.every(
                      (f) => row[f] && row[f].length > 0
                    )
                    return (
                      <TableRow
                        key={i}
                        className={cn(!isValid && "bg-red-50/50")}
                      >
                        <TableCell className="text-xs text-slate-500">
                          {i + 1}
                        </TableCell>
                        {ALL_FIELDS.filter((f) =>
                          mappedFieldKeys.has(f.key)
                        ).map((f) => (
                          <TableCell
                            key={f.key}
                            className={cn(
                              "max-w-[200px] truncate text-xs",
                              !row[f.key] &&
                                REQUIRED_FIELDS.includes(
                                  f.key as (typeof REQUIRED_FIELDS)[number]
                                ) &&
                                "text-red-500"
                            )}
                          >
                            {row[f.key] || "—"}
                          </TableCell>
                        ))}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
              {mappedRows.length > 20 && (
                <p className="border-t px-4 py-2 text-xs text-slate-500">
                  Showing first 20 of {mappedRows.length} rows
                </p>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="flex-col gap-2 sm:flex-row">
          {step === "upload" && (
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="w-full rounded-xl sm:w-auto"
            >
              Cancel
            </Button>
          )}
          {step === "mapping" && (
            <>
              <Button
                variant="outline"
                onClick={() => setStep("upload")}
                className="w-full rounded-xl sm:w-auto"
              >
                Back
              </Button>
              <Button
                disabled={unmappedRequired.length > 0}
                onClick={() => setStep("preview")}
                className="w-full rounded-xl bg-[#005cb9] hover:bg-[#004a97] sm:w-auto"
              >
                Preview ({rawData.length} rows)
              </Button>
            </>
          )}
          {step === "preview" && (
            <>
              <Button
                variant="outline"
                onClick={() => setStep("mapping")}
                className="w-full rounded-xl sm:w-auto"
              >
                Back
              </Button>
              <Button
                disabled={validRows.length === 0}
                onClick={handleImport}
                className="w-full rounded-xl bg-[#005cb9] hover:bg-[#004a97] sm:w-auto"
              >
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Import {validRows.length} Item(s)
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
