import { IsIn, IsString, MinLength } from 'class-validator';

export class SubscribeMembershipDto {
  @IsString()
  @MinLength(2)
  planCode!: string;

  @IsIn(['MONTHLY', 'ANNUAL'])
  billingCycle!: 'MONTHLY' | 'ANNUAL';
}

