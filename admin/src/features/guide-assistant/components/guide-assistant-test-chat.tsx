'use client';

import { Loader2 } from 'lucide-react';
import { useMemo, useState, useTransition } from 'react';

import { sendTestMessage } from '~/actions/guide-assistant.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { Textarea } from '~/components/ui/textarea';
import type {
  GuideAssistantCityOption,
  GuideAssistantDebugDto,
  GuideAssistantReplyDto,
  GuideCategorySuggestionDto,
} from '~/features/guide-assistant/guide-assistant.types';
import { track } from '~/lib/analytics/track';

import { GuideAssistantDebugPanel } from './guide-assistant-debug-panel';
import { GuideAssistantFallbackMessage } from './guide-assistant-fallback-message';
import { GuideSuggestionList } from './guide-suggestion-list';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  reply?: GuideAssistantReplyDto;
  categorySuggestions?: GuideCategorySuggestionDto[];
};

type GuideAssistantTestChatProps = {
  cities: GuideAssistantCityOption[];
};

function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function GuideAssistantTestChat({ cities }: GuideAssistantTestChatProps) {
  const defaultCitySlug = cities[0]?.slug ?? '';
  const [citySlug, setCitySlug] = useState(defaultCitySlug);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [latestDebug, setLatestDebug] = useState<GuideAssistantDebugDto | null>(
    null,
  );
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeCity = useMemo(
    () => cities.find((city) => city.slug === citySlug),
    [cities, citySlug],
  );

  const resetConversation = () => {
    setConversationId(undefined);
    setMessages([]);
    setLatestDebug(null);
    setError(null);
  };

  const handleCityChange = (nextSlug: string) => {
    setCitySlug(nextSlug);
    resetConversation();
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = message.trim();
    if (!trimmed || !citySlug) {
      setError('Escreva uma pergunta e selecione uma cidade.');
      return;
    }

    setError(null);
    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: 'user',
      text: trimmed,
    };
    setMessages((current) => [...current, userMessage]);
    setMessage('');

    startTransition(async () => {
      const result = await sendTestMessage({
        citySlug,
        message: trimmed,
        conversationId,
      });

      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      track('admin_guide_assistant_test_message', { city_slug: citySlug });

      if (result.data.reply.isFallback) {
        track('guide_assistant_fallback_shown', { city_slug: citySlug });
      }

      setConversationId(result.data.conversationId);
      setLatestDebug(result.data.debug);
      setMessages((current) => [
        ...current,
        {
          id: createMessageId(),
          role: 'assistant',
          text: result.data.reply.text,
          reply: result.data.reply,
          categorySuggestions: result.data.debug.categorySuggestions,
        },
      ]);
    });
  };

  if (cities.length === 0) {
    return (
      <Alert>
        <AlertDescription>
          Nenhuma cidade ativa disponível. Cadastre uma cidade antes de testar o
          assistente.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div
      className="flex flex-col gap-6 lg:flex-row"
      data-component="GuideAssistantTestChat"
      data-testid="guide-assistant-test-chat"
    >
      <section
        aria-label="Conversa com o assistente"
        className="flex min-h-[520px] flex-1 flex-col"
      >
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <Label htmlFor="guide-assistant-city">Cidade</Label>
            <Select value={citySlug} onValueChange={handleCityChange}>
              <SelectTrigger
                id="guide-assistant-city"
                className="min-h-[44px] w-full sm:w-[280px]"
                aria-describedby="guide-assistant-city-hint"
              >
                <SelectValue placeholder="Selecione a cidade" />
              </SelectTrigger>
              <SelectContent>
                {cities.map((city) => (
                  <SelectItem key={city.id} value={city.slug}>
                    {city.name} — {city.stateCode}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p
              id="guide-assistant-city-hint"
              className="text-xs text-muted-foreground"
            >
              Trocar de cidade reinicia a conversa.
            </p>
          </div>
        </div>

        <div
          role="status"
          className="mb-4 rounded-lg border border-[var(--color-info-surface)] bg-[color-mix(in_srgb,var(--color-info-surface)_40%,transparent)] px-3 py-2 text-xs text-[var(--color-info-foreground)]"
        >
          Modo teste · Provedor: <strong>Local (teste)</strong> · Conversa expira
          após 30 min de inatividade
        </div>

        <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card">
          <div
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            aria-label="Histórico da conversa"
            className="max-h-[420px] flex-1 space-y-4 overflow-y-auto p-4"
          >
            {messages.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Envie uma pergunta em linguagem natural para simular o canal local.
              </p>
            ) : (
              messages.map((entry) => (
                <div
                  key={entry.id}
                  className={
                    entry.role === 'user'
                      ? 'flex justify-end'
                      : 'flex justify-start'
                  }
                >
                  <div
                    className={
                      entry.role === 'user'
                        ? 'max-w-[85%] rounded-xl rounded-tr-sm bg-primary px-4 py-3 text-sm text-primary-foreground'
                        : 'max-w-[90%] rounded-xl rounded-tl-sm bg-muted px-4 py-3 text-sm'
                    }
                  >
                    {entry.role === 'user' ? (
                      <p className="whitespace-pre-wrap">{entry.text}</p>
                    ) : entry.reply?.isFallback ? (
                      <GuideAssistantFallbackMessage
                        text={entry.text}
                        cityName={activeCity?.name ?? 'cidade'}
                        categories={entry.categorySuggestions}
                      />
                    ) : (
                      <>
                        <p className="mb-3 whitespace-pre-wrap">{entry.text}</p>
                        {entry.reply?.suggestions ? (
                          <GuideSuggestionList
                            suggestions={entry.reply.suggestions}
                          />
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-border bg-muted/30 p-4">
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="guide-assistant-message">Sua pergunta</Label>
                <Textarea
                  id="guide-assistant-message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder='Ex.: quero cortar o cabelo'
                  rows={2}
                  maxLength={500}
                  disabled={isPending}
                  className="min-h-[44px] resize-y"
                />
              </div>

              {error ? (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  disabled={isPending || !message.trim()}
                  className="min-h-[44px]"
                >
                  {isPending ? (
                    <>
                      <Loader2
                        className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                      Enviando…
                    </>
                  ) : (
                    'Enviar'
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px]"
                  disabled={isPending}
                  onClick={resetConversation}
                >
                  Nova conversa
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <GuideAssistantDebugPanel debug={latestDebug} />
    </div>
  );
}
