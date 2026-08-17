'use client';

import { Label } from '~/components/ui/label';
import { Textarea } from '~/components/ui/textarea';

type DescriptionSuggestionPreviewProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function DescriptionSuggestionPreview({
  value,
  onChange,
  disabled = false,
}: DescriptionSuggestionPreviewProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="ai-description-preview">Descrição sugerida</Label>
      <Textarea
        id="ai-description-preview"
        data-testid="ai-description-preview"
        rows={4}
        maxLength={300}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="min-h-[88px]"
      />
      <p className="text-xs text-muted-foreground">{value.length}/300 caracteres</p>
    </div>
  );
}
