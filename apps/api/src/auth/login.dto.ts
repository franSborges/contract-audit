import {
  IsByteLength,
  IsNotEmpty,
  IsString,
} from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  username!: string;

  @IsString()
  @IsByteLength(1, 72)
  password!: string;
}