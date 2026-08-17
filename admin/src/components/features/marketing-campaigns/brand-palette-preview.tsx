'use client';

type BrandPalettePreviewProps = {
  colors: string[];
  brandName?: string | null;
  className?: string;
};

export function BrandPalettePreview({
  colors,
  brandName,
  className,
}: BrandPalettePreviewProps) {
  const label = brandName?.trim() || 'Paleta da marca';

  return (
    <div
      className={className}
      role="img"
      aria-label={`${label}: ${colors.join(', ')}`}
      data-component="BrandPalettePreview"
    >
      <div className="flex flex-wrap gap-2">
        {colors.map((color, index) => (
          <div key={`${color}-${index}`} className="flex flex-col items-center gap-1">
            <span
              className="h-12 w-12 rounded-lg border border-border shadow-sm"
              style={{ backgroundColor: color }}
            />
            <span className="font-mono text-[10px] uppercase text-muted-foreground">
              {color}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
