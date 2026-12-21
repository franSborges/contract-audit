import { Transform } from 'class-transformer';
import { IsIn, IsString, Length, ValidateIf } from 'class-validator';

const reasons = [
  'EVIDENCIA_INSUFICIENTE',
  'COBRANCA_CORRETA',
  'DADOS_INCONSISTENTES',
  'OUTRO',
];

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class DecisionDto {
  @IsIn(['CONFIRM', 'REJECT'])
  action!: 'CONFIRM' | 'REJECT';

  @ValidateIf((dto: DecisionDto) => dto.action === 'REJECT')
  @IsIn(reasons)
  reasonCode?: string;

  @ValidateIf((dto: DecisionDto) => dto.action === 'REJECT')
  @Transform(trim)
  @IsString()
  @Length(1, 1500)
  comment?: string;
}

export class AskDto {
  @Transform(trim)
  @IsString()
  @Length(1, 128)
  measurementId!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 1200)
  question!: string;
}
