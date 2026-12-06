import React, { useMemo } from 'react';
import QRCode from 'qrcode';

interface PixQrSvgProps {
  payload: string;
  label: string;
  sizeClassName?: string;
}

export const PixQrSvg: React.FC<PixQrSvgProps> = ({
  payload,
  label,
  sizeClassName = 'w-40 h-40 sm:w-44 sm:h-44',
}) => {
  const qrData = useMemo(() => {
    try {
      const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
      const size = qr.modules.size;
      const paths: string[] = [];
      for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
          if (qr.modules.get(r, c)) {
            paths.push(`M${c},${r}h1v1h-1z`);
          }
        }
      }
      return { size, pathData: paths.join('') };
    } catch {
      return null;
    }
  }, [payload]);

  if (!qrData) return null;

  const margin = 2;
  const viewSize = qrData.size + margin * 2;

  return (
    <div className="bg-white p-3 rounded-2xl shadow-lg inline-flex items-center justify-center">
      <svg
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        className={sizeClassName}
        role="img"
        aria-label={`QR Code PIX de ${label}`}
      >
        <rect width={viewSize} height={viewSize} fill="#ffffff" />
        <g transform={`translate(${margin}, ${margin})`}>
          <path d={qrData.pathData} fill="#090d0b" />
        </g>
      </svg>
    </div>
  );
};
