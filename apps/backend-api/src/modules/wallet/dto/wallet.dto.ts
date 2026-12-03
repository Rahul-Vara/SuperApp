import { Matches } from 'class-validator';

export class ValidateUpiDto {
  @Matches(/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/, {
    message: 'Enter a valid UPI handle such as name@okaxis or user@upi',
  })
  upiHandle!: string;
}

