import type { EstablishmentPublicDetail } from '~/modules/guide-assistant/application/gateways/establishment-detail.port';
import { AssistantPhrasingService } from '~/modules/guide-assistant/domain/assistant-phrasing.service';
import type { ItemReference, RankCriterion } from '~/modules/guide-assistant/domain/conversation-intent.service';
import { isGratitudeOrAcknowledgment } from '~/modules/guide-assistant/domain/conversation-intent.service';
import type { SuggestedCandidate } from '~/modules/guide-assistant/domain/conversation-state';

export type FollowUpReply = {
  text: string;
  suggestedEstablishmentIds: string[];
};

export class FollowUpResponderService {
  constructor(private readonly phrasing = new AssistantPhrasingService()) {}

  composeRankCompare(input: {
    criterion: RankCriterion;
    candidates: SuggestedCandidate[];
    cityName: string;
  }): FollowUpReply {
    if (input.candidates.length === 0) {
      return {
        text: this.phrasing.rankCompareEmpty(input.cityName),
        suggestedEstablishmentIds: [],
      };
    }

    if (input.criterion === 'proximity') {
      const hasProximity = input.candidates.some(
        (candidate) => candidate.signals.proximity > 0,
      );

      if (!hasProximity) {
        return {
          text: this.phrasing.rankProximityUnavailable(),
          suggestedEstablishmentIds: input.candidates.map(
            (candidate) => candidate.establishmentId,
          ),
        };
      }
    }

    const ranked = [...input.candidates].sort((left, right) => {
      const signalDiff =
        signalForCriterion(input.criterion, right) -
        signalForCriterion(input.criterion, left);

      if (signalDiff !== 0) {
        return signalDiff;
      }

      return (
        right.signals.completeness - left.signals.completeness ||
        left.name.localeCompare(right.name, 'pt-BR')
      );
    });

    const winner = ranked[0];
    const criterionLabel = criterionLabelPt(input.criterion);

    return {
      text: this.phrasing.rankWinner({
        winnerName: winner.name,
        neighborhood: winner.neighborhood,
        criterionLabel,
      }),
      suggestedEstablishmentIds: [winner.establishmentId],
    };
  }

  composeDetail(input: {
    reference: ItemReference;
    candidates: SuggestedCandidate[];
    detail: EstablishmentPublicDetail | null;
    cityName: string;
  }): FollowUpReply {
    const candidate = resolveCandidate(input.reference, input.candidates);

    if (!candidate) {
      return {
        text: this.phrasing.detailNotInList(input.cityName),
        suggestedEstablishmentIds: input.candidates.map(
          (item) => item.establishmentId,
        ),
      };
    }

    if (!input.detail) {
      return {
        text: this.phrasing.detailMissing(candidate.name),
        suggestedEstablishmentIds: [candidate.establishmentId],
      };
    }

    const contactParts = [
      input.detail.phone ? `Telefone: ${input.detail.phone}` : null,
      input.detail.whatsapp ? `WhatsApp: ${input.detail.whatsapp}` : null,
    ].filter(Boolean);

    const neighborhood = input.detail.neighborhood
      ? `Bairro: ${input.detail.neighborhood}`
      : null;
    const lines = [
      input.detail.name,
      neighborhood,
      `Horário: ${input.detail.hoursSummary}`,
      contactParts.length > 0 ? contactParts.join(' · ') : 'Contato não informado',
      `Perfil: ${input.detail.profileUrl}`,
    ].filter((line): line is string => Boolean(line));

    return {
      text: lines.join('\n'),
      suggestedEstablishmentIds: [candidate.establishmentId],
    };
  }

  composeOutOfScope(cityName: string): FollowUpReply {
    return {
      text: this.phrasing.outOfScope(cityName),
      suggestedEstablishmentIds: [],
    };
  }

  composeGreetingWelcome(cityName: string, message?: string): FollowUpReply {
    const normalized = message
      ? message
          .toLowerCase()
          .normalize('NFD')
          .replace(/\p{M}/gu, '')
          .replace(/[^\p{L}\p{N}\s]/gu, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      : undefined;

    return {
      text: isGratitudeOrAcknowledgment(message ?? '')
        ? this.phrasing.gratitudeAck(cityName)
        : this.phrasing.greetingWelcome(cityName, normalized),
      suggestedEstablishmentIds: [],
    };
  }

  composeUnresolvedFallback(input: {
    cityName: string;
    previousQuery: string | null;
    candidates: SuggestedCandidate[];
  }): FollowUpReply {
    if (input.candidates.length === 0) {
      return {
        text: this.phrasing.unresolvedEmpty(input.cityName),
        suggestedEstablishmentIds: [],
      };
    }

    return {
      text: this.phrasing.unresolvedRelist({
        previousQuery: input.previousQuery,
      }),
      suggestedEstablishmentIds: input.candidates.map(
        (candidate) => candidate.establishmentId,
      ),
    };
  }
}

function signalForCriterion(
  criterion: RankCriterion,
  candidate: SuggestedCandidate,
): number {
  switch (criterion) {
    case 'rating':
      return candidate.signals.rating;
    case 'proximity':
      return candidate.signals.proximity;
    case 'openNow':
      return candidate.signals.openNow;
  }
}

function criterionLabelPt(criterion: RankCriterion): string {
  switch (criterion) {
    case 'rating':
      return 'o melhor avaliado';
    case 'proximity':
      return 'o mais perto';
    case 'openNow':
      return 'o que está aberto agora';
  }
}

function resolveCandidate(
  reference: ItemReference,
  candidates: SuggestedCandidate[],
): SuggestedCandidate | null {
  if (reference.kind === 'position') {
    const index = reference.index - 1;
    return index >= 0 && index < candidates.length ? candidates[index] : null;
  }

  const normalizedTarget = normalizeForMatch(reference.value);
  return (
    candidates.find((candidate) =>
      normalizeForMatch(candidate.name).includes(normalizedTarget),
    ) ?? null
  );
}

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim();
}
