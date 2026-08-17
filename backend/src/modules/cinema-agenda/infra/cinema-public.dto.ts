import { IsDateString, IsOptional } from 'class-validator';

export class GetPublicCinemaWeekQueryDto {
  @IsOptional()
  @IsDateString()
  weekStart?: string;
}

export type PublicSessionDto = {
  sessionDate: string;
  startTime: string;
  room: string | null;
  format: string | null;
  priceFullCents: number | null;
  priceHalfCents: number | null;
};

export type PublicFilmDto = {
  id: string;
  title: string;
  synopsis: string | null;
  durationMinutes: number | null;
  ageRating: string | null;
  ticketUrl: string | null;
  posterUrl: string | null;
  sessions: PublicSessionDto[];
};

export type PublicCinemaDto = {
  id: string;
  name: string;
  addressLine: string | null;
  establishmentSlug: string | null;
  films: PublicFilmDto[];
};

export type PublicCinemaWeekSnapshotDto = {
  city: { slug: string; name: string };
  weekStart: string;
  weekEnd: string;
  navigableWeeks: string[];
  cinemas: PublicCinemaDto[];
};
