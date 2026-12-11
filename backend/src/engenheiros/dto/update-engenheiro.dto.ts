import { PartialType } from '@nestjs/mapped-types';
import { CreateEngenheiroDto } from './create-engenheiro.dto';

export class UpdateEngenheiroDto extends PartialType(
  CreateEngenheiroDto,
) {}