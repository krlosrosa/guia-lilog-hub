import Link from 'next/link';

import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { AgendaStatusBadge } from '~/features/cinema-agenda/components/agenda-status-badge';
import { ExtractionLayerBadge } from '~/features/cinema-agenda/components/extraction-layer-badge';
import type { CinemaWeekOverviewItemDto } from '~/features/cinema-agenda/cinema-agenda.types';
import { buildCinemaAgendaQueryString } from '~/features/cinema-agenda/load-cinema-agenda-context';
import { formatCollectionTimestamp } from '~/features/cinema-agenda/cinema-week.util';

type CinemaListTableProps = {
  cinemas: CinemaWeekOverviewItemDto[];
  cityId: string;
  weekStart: string;
};

function LinkBadge({ linked }: { linked: boolean }) {
  if (linked) {
    return (
      <Badge className="rounded-full border-transparent bg-[var(--color-info-surface)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-info-foreground)] hover:bg-[var(--color-info-surface)]">
        Estabelecimento
      </Badge>
    );
  }

  return (
    <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase">
      Avulso
    </Badge>
  );
}

function renderPrimaryAction(cinema: CinemaWeekOverviewItemDto) {
  if (cinema.agendaStatus === 'DRAFT') {
    return (
      <Button asChild size="sm" className="min-h-[40px]">
        <Link href={`/agenda-cinema/${cinema.id}/revisao`}>Continuar revisão</Link>
      </Button>
    );
  }

  if (cinema.agendaStatus === 'FINALIZED') {
    return (
      <Button asChild variant="outline" size="sm" className="min-h-[40px]">
        <Link href={`/agenda-cinema/${cinema.id}`}>Ver agenda</Link>
      </Button>
    );
  }

  return (
    <Button asChild size="sm" className="min-h-[40px]">
      <Link href={`/agenda-cinema/${cinema.id}/coletar`}>Coletar programação</Link>
    </Button>
  );
}

export function CinemaListTable({
  cinemas,
  cityId,
  weekStart,
}: CinemaListTableProps) {
  const registrationHref = `/agenda-cinema/novo?${buildCinemaAgendaQueryString(cityId, weekStart)}`;

  if (cinemas.length === 0) {
    return (
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
          <p className="text-base font-semibold text-foreground">
            Nenhum cinema cadastrado
          </p>
          <p className="max-w-md text-sm text-muted-foreground">
            Cadastre o primeiro cinema da cidade para montar a programação semanal
            com coleta assistida por IA.
          </p>
          <Button asChild className="min-h-[44px]">
            <Link href={registrationHref}>Cadastrar cinema</Link>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <Table>
        <TableCaption className="sr-only">
          Cinemas e status da agenda semanal
        </TableCaption>
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            <TableHead className="px-5 py-3">Cinema</TableHead>
            <TableHead className="px-5 py-3">Vínculo</TableHead>
            <TableHead className="px-5 py-3">Filmes</TableHead>
            <TableHead className="px-5 py-3">Sessões</TableHead>
            <TableHead className="px-5 py-3">Status</TableHead>
            <TableHead className="px-5 py-3">Origem</TableHead>
            <TableHead className="px-5 py-3">Última coleta</TableHead>
            <TableHead className="px-5 py-3 text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cinemas.map((cinema) => (
            <TableRow key={cinema.id} className="hover:bg-muted/30">
              <TableCell className="px-5 py-4 align-top">
                <span className="block font-semibold">{cinema.name}</span>
                {cinema.addressLine ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {cinema.addressLine}
                  </p>
                ) : null}
              </TableCell>
              <TableCell className="px-5 py-4 align-top">
                <LinkBadge linked={Boolean(cinema.establishmentId)} />
              </TableCell>
              <TableCell className="px-5 py-4 align-top font-medium">
                {cinema.agendaStatus === 'NONE' ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  cinema.filmsCount
                )}
              </TableCell>
              <TableCell className="px-5 py-4 align-top font-medium">
                {cinema.agendaStatus === 'NONE' ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  cinema.sessionsCount
                )}
              </TableCell>
              <TableCell className="px-5 py-4 align-top">
                <AgendaStatusBadge status={cinema.agendaStatus} />
              </TableCell>
              <TableCell className="px-5 py-4 align-top">
                {cinema.lastCollection?.extractionLayer ? (
                  <ExtractionLayerBadge
                    layer={cinema.lastCollection.extractionLayer}
                    templateVersion={cinema.lastCollection.templateVersion}
                  />
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="px-5 py-4 align-top text-muted-foreground">
                {formatCollectionTimestamp(cinema.lastCollection?.finishedAt ?? null)}
              </TableCell>
              <TableCell className="px-5 py-4 align-top text-right">
                <div className="flex flex-col items-end gap-2">
                  {renderPrimaryAction(cinema)}
                  {cinema.agendaStatus !== 'NONE' ? (
                    <Link
                      href={`/agenda-cinema/${cinema.id}/coletar`}
                      className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      {cinema.agendaStatus === 'FINALIZED'
                        ? 'Recoletar'
                        : 'Nova coleta'}
                    </Link>
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
