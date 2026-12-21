import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AuthUserPayload } from '../common/decorators/current-user.decorator';

export interface JwtTokenPayload {
  sub: string;
  email: string | null;
  phone: string | null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'projectx_dev_jwt_secret_change_in_prod',
    });
  }

  validate(payload: JwtTokenPayload): AuthUserPayload {
    return {
      userId: payload.sub,
      email: payload.email,
      phone: payload.phone,
    };
  }
}
