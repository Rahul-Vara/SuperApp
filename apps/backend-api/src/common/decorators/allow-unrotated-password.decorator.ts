import { SetMetadata } from '@nestjs/common';

export const ALLOW_UNROTATED_PASSWORD_KEY = 'allow_unrotated_password';
export const AllowUnrotatedPassword = () => SetMetadata(ALLOW_UNROTATED_PASSWORD_KEY, true);

