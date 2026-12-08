"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Dialog } from "@/src/components/molecules/Dialog/Dialog";

import { MerchantStockIcon } from "./MerchantStockIcons";

/** The Shape Detection API — not in TypeScript's DOM lib yet. */
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
type BarcodeDetectorConstructor = new (options: { formats: string[] }) => BarcodeDetectorLike;

function barcodeDetector(): BarcodeDetectorConstructor | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector ?? null;
}

const noSubscription = () => () => {};

/**
 * "Scanner" with the phone's camera — only where the browser can read
 * barcodes itself (Chrome/Edge on Android, among others); elsewhere the
 * button isn't shown and a USB/Bluetooth scanner or typing still works.
 */
export function BarcodeScanButton({ onDetected }: { onDetected: (code: string) => void }) {
  const supported = useSyncExternalStore(
    noSubscription,
    () => barcodeDetector() !== null && Boolean(navigator.mediaDevices?.getUserMedia),
    () => false
  );
  const [open, setOpen] = useState(false);
  if (!supported) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Scanner un code-barres avec la caméra"
        className="flex h-10 w-10 shrink-0 items-center justify-center border border-catalog-line-strong bg-surface text-foreground-strong hover:bg-catalog-chip"
      >
        <MerchantStockIcon name="camera" size={18} />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Scanner un code-barres" className="!rounded-none md:!max-w-md">
        {open && (
          <ScannerView
            onDetected={(code) => {
              setOpen(false);
              onDetected(code);
            }}
          />
        )}
      </Dialog>
    </>
  );
}

function ScannerView({ onDetected }: { onDetected: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const onDetectedRef = useRef(onDetected);
  useEffect(() => {
    onDetectedRef.current = onDetected;
  });

  useEffect(() => {
    const Detector = barcodeDetector();
    if (!Detector) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const detector = new Detector({
      formats: ["ean_13", "ean_8", "upc_a", "upc_e"],
    });

    async function tick() {
      const video = videoRef.current;
      if (stopped || !video) return;
      try {
        const [found] = video.readyState >= 2 ? await detector.detect(video) : [];
        if (found?.rawValue && !stopped) {
          stopped = true;
          onDetectedRef.current(found.rawValue);
          return;
        }
      } catch {
        // A frame that can't be read yet: try the next one.
      }
      timer = setTimeout(tick, 250);
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((media) => {
        stream = media;
        if (stopped || !videoRef.current) return;
        videoRef.current.srcObject = media;
        void videoRef.current.play();
        void tick();
      })
      .catch(() => setError("Caméra indisponible : autorisez son accès, ou tapez le code-barres."));

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p role="alert" className="text-sm text-catalog-danger">
          {error}
        </p>
      ) : (
        <>
          <video
            ref={videoRef}
            muted
            playsInline
            className="aspect-[4/3] w-full bg-foreground-strong object-cover"
            aria-label="Aperçu de la caméra"
          />
          <p className="text-[13px] text-catalog-text-secondary">
            Placez le code-barres dans le cadre : la recherche se lance toute seule.
          </p>
        </>
      )}
    </div>
  );
}
