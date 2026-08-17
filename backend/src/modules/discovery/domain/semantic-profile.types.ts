export type SemanticProfileConfidence = 'LOW' | 'MEDIUM' | 'HIGH';

export type SemanticProfileSource = 'AI' | 'OWNER';

export type IndexStatus = 'PENDING' | 'INDEXED' | 'STALE' | 'FAILED';

export type SemanticProfileData = {
  establishmentId: string;
  sourceHash: string;
  services: string[];
  specialties: string[];
  keywords: string[];
  suggestedCategoryId: string | null;
  confidence: SemanticProfileConfidence;
  source: SemanticProfileSource;
  model: string | null;
  generatedAt: Date;
};

export type UpsertEmbeddingInput = {
  establishmentId: string;
  contentHash: string;
  embedding: number[];
  model: string;
  dimensions: number;
};

export type IndexState = {
  establishmentId: string;
  sourceHash: string | null;
  contentHash: string | null;
  status: IndexStatus;
  failureReason: string | null;
};

export type CandidateQuery = {
  cityId: string;
  queryVector: number[];
  candidateLimit: number;
  applyBillingVitrineGate: boolean;
  filters: {
    openNow?: boolean;
    minRating?: number;
    attributeSlugs?: string[];
    origin?: { lat: number; lng: number; radiusMeters: number };
  };
};

export type CityCategoryAvailabilityRow = {
  categoryId: string;
  name: string;
  slug: string;
  establishmentCount: number;
};

export type CandidateRow = {
  establishmentId: string;
  name: string;
  slug: string;
  neighborhood: string | null;
  similarity: number;
  lat: number | null;
  lng: number | null;
  averageRating: number | null;
  businessHours: Record<string, unknown> | null;
  isComplete: boolean;
  billingEligible: boolean;
  billingEligibleUntil: Date | null;
};
