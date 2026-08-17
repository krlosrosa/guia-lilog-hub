export type ReplyPolishKind = 'NO_RESULTS' | 'UNRESOLVED';

export abstract class AssistantReplyPolishPort {
  abstract polish(input: {
    kind: ReplyPolishKind;
    baseText: string;
    city: { name: string };
    query: string | null;
    candidateNames: string[];
  }): Promise<string | null>;
}
