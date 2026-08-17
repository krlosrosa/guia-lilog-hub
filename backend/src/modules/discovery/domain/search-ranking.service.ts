import type { CandidateRow } from '~/modules/discovery/domain/semantic-profile.types';
import {
  BusinessHoursValue,
  type BusinessHours,
} from '~/modules/establishments/domain/business-hours.vo';

export type SearchRankingWeights = {
  similarity: number;
  rating: number;
  proximity: number;
  openNow: number;
};

export type RankCandidatesInput = {
  candidates: CandidateRow[];
  minSimilarity: number;
  weights: SearchRankingWeights;
  referenceDate: Date;
  origin?: { lat: number; lng: number };
  openNowFilter?: boolean;
};

export type RankedSearchItem = {
  establishmentId: string;
  name: string;
  slug: string;
  neighborhood: string | null;
  similarity: number;
  score: number;
  signals: {
    similarity: number;
    rating: number;
    proximity: number;
    openNow: number;
    completeness: number;
  };
};

function haversineMeters(
  origin: { lat: number; lng: number },
  target: { lat: number; lng: number },
): number {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadius = 6_371_000;
  const dLat = toRadians(target.lat - origin.lat);
  const dLng = toRadians(target.lng - origin.lng);
  const lat1 = toRadians(origin.lat);
  const lat2 = toRadians(target.lat);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadius * Math.asin(Math.sqrt(a));
}

function proximityScore(
  origin: { lat: number; lng: number } | undefined,
  candidate: CandidateRow,
): number {
  if (!origin || candidate.lat == null || candidate.lng == null) {
    return 0;
  }

  const distance = haversineMeters(origin, {
    lat: candidate.lat,
    lng: candidate.lng,
  });
  const maxDistance = 10_000;
  return Math.max(0, 1 - distance / maxDistance);
}

function openNowScore(
  businessHours: BusinessHours | null,
  referenceDate: Date,
): number {
  if (!businessHours) {
    return 0;
  }

  return BusinessHoursValue.create(businessHours).isOpenAt(referenceDate)
    ? 1
    : 0;
}

export class SearchRankingService {
  rankCandidates(input: RankCandidatesInput): RankedSearchItem[] {
    const eligible = input.candidates.filter(
      (candidate) => candidate.similarity >= input.minSimilarity,
    );

    const filtered = input.openNowFilter
      ? eligible.filter(
          (candidate) =>
            openNowScore(
              candidate.businessHours as BusinessHours | null,
              input.referenceDate,
            ) === 1,
        )
      : eligible;

    const ranked = filtered.map((candidate) => {
      const similaritySignal = candidate.similarity;
      const ratingSignal = (candidate.averageRating ?? 0) / 5;
      const proximitySignal = proximityScore(input.origin, candidate);
      const openNowSignal = openNowScore(
        candidate.businessHours as BusinessHours | null,
        input.referenceDate,
      );
      const completenessSignal = candidate.isComplete ? 1 : 0;

      const score =
        similaritySignal * input.weights.similarity +
        ratingSignal * input.weights.rating +
        proximitySignal * input.weights.proximity +
        openNowSignal * input.weights.openNow;

      return {
        establishmentId: candidate.establishmentId,
        name: candidate.name,
        slug: candidate.slug,
        neighborhood: candidate.neighborhood,
        similarity: candidate.similarity,
        score,
        signals: {
          similarity: similaritySignal,
          rating: ratingSignal,
          proximity: proximitySignal,
          openNow: openNowSignal,
          completeness: completenessSignal,
        },
      };
    });

    ranked.sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      if (right.signals.rating !== left.signals.rating) {
        return right.signals.rating - left.signals.rating;
      }

      if (right.signals.proximity !== left.signals.proximity) {
        return right.signals.proximity - left.signals.proximity;
      }

      if (right.signals.completeness !== left.signals.completeness) {
        return right.signals.completeness - left.signals.completeness;
      }

      return left.establishmentId.localeCompare(right.establishmentId);
    });

    return ranked;
  }
}
