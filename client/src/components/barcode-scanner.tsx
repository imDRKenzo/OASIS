"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { ScanBarcode, Camera, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

interface BarcodeScannerProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  id?: string
}

export function BarcodeScanner({
  value,
  onChange,
  placeholder = "Serial number (scan or type)",
  className,
  id,
}: BarcodeScannerProps) {
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const scannerRef = useRef<{ stop: () => Promise<void>; getState?: () => number } | null>(null)

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current
    scannerRef.current = null
    setScanning(false)

    if (!scanner) return

    try {
      const state = scanner.getState?.()
      // 2 = SCANNING, 3 = PAUSED — only these states are safe to stop
      if (state === 2 || state === 3) {
        await scanner.stop()
      }
    } catch {
      // Swallow all errors — the scanner may already be stopped or not yet started
    }
  }, [])

  const startCamera = useCallback(async () => {
    setCameraError(null)
    setScanning(true)

    try {
      const { Html5Qrcode } = await import("html5-qrcode")
      const scannerId = "barcode-scanner-region"
      const scanner = new Html5Qrcode(scannerId)
      scannerRef.current = scanner

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 150 } },
        (decodedText: string) => {
          onChange(decodedText)
          setCameraOpen(false)
        },
        () => {}
      )
    } catch {
      setCameraError(
        "Could not access camera. Please ensure camera permissions are granted."
      )
      setScanning(false)
    }
  }, [onChange])

  useEffect(() => {
    if (cameraOpen) {
      const timer = setTimeout(() => startCamera(), 300)
      return () => clearTimeout(timer)
    } else {
      stopCamera()
    }
  }, [cameraOpen, startCamera, stopCamera])

  useEffect(() => {
    return () => {
      void stopCamera()
    }
  }, [stopCamera])

  return (
    <>
      <div className="relative flex items-center gap-1.5">
        <div className="relative flex-1">
          <ScanBarcode className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={cn("h-11 rounded-xl pl-9", className)}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 shrink-0 rounded-xl"
          onClick={() => setCameraOpen(true)}
          title="Scan with camera"
        >
          <Camera className="h-4 w-4" />
        </Button>
      </div>

      <Dialog
        open={cameraOpen}
        onOpenChange={(open) => {
          if (!open) {
            stopCamera()
            setCameraOpen(false)
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Scan Barcode</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div
              id="barcode-scanner-region"
              className="overflow-hidden rounded-xl bg-black"
              style={{ minHeight: 280 }}
            />

            {cameraError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {cameraError}
              </div>
            )}

            {scanning && !cameraError && (
              <p className="text-center text-sm text-muted-foreground">
                Point the camera at a barcode...
              </p>
            )}

            <Button
              variant="outline"
              className="w-full rounded-xl"
              onClick={() => {
                stopCamera()
                setCameraOpen(false)
              }}
            >
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
