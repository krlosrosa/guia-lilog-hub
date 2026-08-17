import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class RunTestMessageBodyDto {
  @ApiProperty({ example: 'huga' })
  @IsString()
  citySlug!: string;

  @ApiProperty({ example: 'quero cortar o cabelo' })
  @IsString()
  @MaxLength(500)
  message!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}
